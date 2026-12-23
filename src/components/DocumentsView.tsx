import React, { useEffect, useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Bell,
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  CalendarClock,
  Car,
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
  FileText,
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
  Paperclip,
  Pencil,
  Plus,
  Receipt,
  RefreshCw,
  Scissors,
  Search,
  Share2,
  Shield,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Square,
  Star,
  Sun,
  Trash2,
  Unlock,
  Upload,
  UserCheck,
  Wifi,
  X,
  Zap,
  Droplets,
} from 'lucide-react';
import {
  ArticleAttachmentType,
  BillRecord,
  CarProfile,
  GsePaymentRecord,
  HomeDocumentCategory,
  HomeDocumentRecord,
  HomeReminderRecord,
  ParsedCarStructuredData,
  ProductResearchRecord,
  TariBillRecord,
  WaterBillRecord,
} from '../types/home';
import {
  auth,
  isFirestoreQuotaExceededActive,
  subscribeFirestoreQuotaExceeded,
} from '../firebase';
import { resolveApiUrl } from '../utils/apiBase';
import {
  DEFAULT_DOCS_COLLAPSED_SECTIONS,
  getAppSettings,
  subscribeAppSettings,
  updateAppSettings,
  useAppSettings,
} from '../utils/appSettings';
import {
  buildDocumentSharePayload,
  buildElectricityBillSharePayload,
  buildTariBillSharePayload,
  buildWaterBillSharePayload,
  DedicatedVaultStorageStatus,
  deleteVaultFile,
  DOCUMENT_CATEGORIES,
  downloadShareableItem,
  encryptExistingVaultFile,
  formatFileSize,
  getDedicatedVaultStorageStatus,
  getElectricityBillFileKey,
  getTariBillFileKey,
  getVaultFile,
  getWaterBillFileKey,
  inferArticleAttachmentType,
  isGenuineInsuranceDocument,
  isOctopusContractRecord,
  isProductUserManualAttachment,
  listLocalCachedVaultKeys,
  listVaultFileMetadata,
  matchResearchProductForDocument,
  MAX_CLOUD_FILE_BYTES,
  migrateFirestoreVaultToDedicatedStorage,
  normalizeDocumentCategory,
  openVaultFileInNewTab,
  precacheAllCloudVaultFiles,
  resolveDefaultCategoryForResearchDoc,
  resolveDocumentDisplayFileName,
  saveVaultFile,
  ShareableItemPayload,
  suggestCleanCategoryForDocument,
  triggerFileDownload,
  VAULT_UPDATED_EVENT,
  VaultFileMeta,
  isMaskedEncryptedFileName,
} from '../utils/documentVault';
import { useVaultCryptoState } from '../hooks/useVaultCryptoState';
import {
  canEncryptVaultFilesNow,
  classifySensitiveDocumentLocally,
  createGoogleAccountVaultSetup,
  getVaultCryptoState,
  isSensitiveDocumentCandidate,
  needsVaultAccountAutoUpgrade,
  upgradeUnlockedVaultToAccountAuto,
  VaultE2eeConfig,
  waitForPendingAccountAutoUnlock,
} from '../utils/vaultCrypto';
import {
  BillImportIdentityCandidate,
  DuplicateBillError,
  extractPdfTextAndMetadataFromBytes,
  extractPdfTextFromBytes,
  fingerprintBillFile,
  getBillImportIdentityKeys,
  ImportedBillDraft,
  isValidBillIdentifierToken,
  parseBillText,
} from '../utils/billImporter';
import {
  buildResearchDocumentRef,
  isCarLinkedDocument,
  parseArticleDocumentRef,
  parseCarDocumentRef,
  parseResearchDocumentRef,
} from '../utils/carGroceryStore';
import {
  inferCarDocumentSlot,
  parseCarDocumentText,
} from '../utils/carInsuranceParser';
import { ShareSheetModal } from './ShareSheetModal';
import { AccessUnlockBanner } from './AccessUnlockBanner';
import { DocumentPreviewModal, DocumentPreviewTarget } from './DocumentPreviewModal';
import { PdfItalianTrimModal, PdfItalianTrimTarget } from './PdfItalianTrimModal';
import {
  DEDICATED_SECTION_RECURRING_IDS,
  RecurringDocumentsSection,
} from './RecurringDocumentsSection';
import { SwipeableSheet } from './SwipeableSheet';
import { DocumentsMobileView } from './DocumentsMobileView';
import {
  applyCedolinoHolderToTitle,
  buildRecurringDocumentRef,
  buildRecurringStatusSummaries,
  buildUploadPrefillForRecurringTemplate,
  CedolinoHolder,
  DEFAULT_RECURRING_DOCS_CONFIG,
  detectPayslipHolderFromText,
  extractMonthAndYearFromDoc,
  formatCedolinoHolderLabel,
  formatCedolinoTitle,
  formatDisplayCedolinoTitle,
  formatDisplayCuTitle,
  formatShortProviderLabel,
  getCedolinoHolder,
  getOfficialCareerDocKind,
  isCedolinoDocument,
  isCorruptedPayslipCompanyLabel,
  isOfficialCareerDocument,
  ITALIAN_MONTHS,
  parseCedolinoHolderFromRef,
  ParsedPayslipMetadata,
  parsePayslipDocumentText,
  parseRecurringDocumentRef,
  RecurringDocumentsConfig,
  resolveCedolinoHolderConfigs,
  resolveLavoroHolder,
  resolveRecurringTemplates,
  ResolvedRecurringTemplate,
} from '../utils/recurringDocuments';
import {
  MultilingualPdfCandidate,
  useMultilingualPdfMap,
} from '../hooks/useMultilingualPdfMap';
import {
  autoTrimMultilingualManualPdf,
  buildPdfMultilangCacheKey,
  detectPdfMultilingual,
  isAlreadySingleItalianPdfMetadata,
  PdfExtractResult,
  renderPdfPagesToJpegDataUrl,
  setCachedPdfMultilingual,
} from '../utils/pdfItalianExtractor';
import { getResearchRoomLabel } from '../utils/researchHelpers';
import {
  computeReminderLifecycle,
  formatIsoToItDate,
  REMINDER_CATEGORY_META,
} from '../utils/remindersStore';
import {
  formatElectricityBillDisplay,
  formatGsePaymentDisplay,
  formatTariBillDisplay,
  formatWaterBillDisplay,
  normalizeCleanPeriodLabel,
  parseItalianDateMs,
  parseItalianDateParts,
} from '../utils/billNaming';
import { repairWaterBillsFromVault } from '../utils/waterBillRepair';
import { SplitSortControl, SplitSortDirection, SplitSortOption } from './SplitSortControl';

interface DocumentsViewProps {
  documents: HomeDocumentRecord[];
  reminders?: HomeReminderRecord[];
  carProfile?: CarProfile;
  recurringConfig?: RecurringDocumentsConfig;
  electricityBills: BillRecord[];
  waterBills: WaterBillRecord[];
  tariBills: TariBillRecord[];
  gsePayments?: GsePaymentRecord[];
  researches?: ProductResearchRecord[];
  carPlate?: string;
  readOnly?: boolean;
  isGmailConnected?: boolean;
  onSignIn?: () => void;
  onConnectGmail?: () => void;
  onOpenCar?: () => void;
  onOpenResearches?: () => void;
  onOpenBills?: () => void;
  onOpenReminders?: (reminderId?: string) => void;
  onAddDocument: (
    doc: Omit<HomeDocumentRecord, 'id'>,
    options?: {
      isOlderVersion?: boolean;
      extractedText?: string;
      denseText?: string;
      carData?: ParsedCarStructuredData;
    }
  ) => Promise<string | void>;
  onUpdateDocument: (
    id: string,
    doc: Omit<HomeDocumentRecord, 'id'>,
    options?: {
      extractedText?: string;
      denseText?: string;
      carData?: ParsedCarStructuredData;
      explicitReminderLinkChange?: boolean;
    }
  ) => Promise<void>;
  onDeleteDocument: (id: string) => Promise<void>;
  onSaveRecurringConfig?: (next: RecurringDocumentsConfig) => Promise<void>;
  onUploadLinkedDocument?: (
    doc: Omit<HomeDocumentRecord, 'id'>,
    file: File,
    options?: {
      isOlderVersion?: boolean;
      replacesDocId?: string;
      extractedText?: string;
      denseText?: string;
      carData?: ParsedCarStructuredData;
    }
  ) => Promise<void>;
  onAddElectricityBill?: (bill: BillRecord, pdfFile?: File) => Promise<void>;
  onAddWaterBill?: (bill: Omit<WaterBillRecord, 'id'>, pdfFile?: File) => Promise<void>;
  onUpdateWaterBill?: (id: string, bill: Omit<WaterBillRecord, 'id'>) => Promise<void>;
  onAddTariBill?: (bill: Omit<TariBillRecord, 'id'>, pdfFile?: File) => Promise<void>;
  onDeleteElectricityBill?: (bill: BillRecord) => Promise<void>;
  onDeleteWaterBill?: (bill: WaterBillRecord) => Promise<void>;
  onDeleteTariBill?: (id: string) => Promise<void>;
  onDeleteGsePayment?: (id: string) => Promise<void>;
  ownerUid?: string | null;
  ownerEmail?: string | null;
  onSaveVaultE2eeConfig?: (config: VaultE2eeConfig) => Promise<void>;
}

export type OriginKey = 'documenti' | 'lavoro' | 'identita' | 'ricerche' | 'macchina' | 'bollette';
export type OriginFilter = 'all' | OriginKey | 'non_bollette' | 'periodici';
type ManualDocumentSection = 'auto' | 'documenti' | 'identita' | 'lavoro' | 'macchina';

const MANUAL_SECTION_OPTIONS: Array<{ value: ManualDocumentSection; label: string }> = [
  { value: 'auto', label: 'Automatica (in base al contenuto)' },
  { value: 'documenti', label: 'Casa & Mutuo' },
  { value: 'identita', label: 'Identità & Anagrafe' },
  { value: 'lavoro', label: 'Cedolini & CU' },
  { value: 'macchina', label: 'Auto' },
];

function parseManualSectionRef(
  ref?: string | null
): Exclude<ManualDocumentSection, 'auto'> | null {
  if (!ref) return null;
  const m = /^SEC:(documenti|identita|lavoro|macchina)$/i.exec(ref.trim());
  return m ? (m[1].toLowerCase() as Exclude<ManualDocumentSection, 'auto'>) : null;
}

function buildManualSectionRef(section: Exclude<ManualDocumentSection, 'auto'>): string {
  return `SEC:${section}`;
}
type ViewMode = 'list' | 'grid';
export type DocumentSortBy = 'pinned_name' | 'name_asc' | 'product_origin' | 'date_desc';
export type SortDirection = 'asc' | 'desc';
type DomainSectionId =
  | 'periodici'
  | 'casa'
  | 'lavoro'
  | 'identita'
  | 'prodotti'
  | 'auto'
  | 'bollette';
export type BillKindFilter = 'all' | 'luce' | 'acqua' | 'tari' | 'gse';
export type BillSortOption =
  | 'date_desc'
  | 'date_asc'
  | 'amount_desc'
  | 'amount_asc'
  | 'name_asc'
  | 'name_desc';
export type DocBillSortField = 'date' | 'amount' | 'name';

export function billSortOptionToParts(sort: BillSortOption): {
  key: DocBillSortField;
  dir: SplitSortDirection;
} {
  if (sort === 'date_asc') return { key: 'date', dir: 'asc' };
  if (sort === 'amount_desc') return { key: 'amount', dir: 'desc' };
  if (sort === 'amount_asc') return { key: 'amount', dir: 'asc' };
  if (sort === 'name_asc') return { key: 'name', dir: 'asc' };
  if (sort === 'name_desc') return { key: 'name', dir: 'desc' };
  return { key: 'date', dir: 'desc' };
}

export function partsToBillSortOption(
  key: DocBillSortField,
  dir: SplitSortDirection
): BillSortOption {
  if (key === 'amount') return dir === 'asc' ? 'amount_asc' : 'amount_desc';
  if (key === 'name') return dir === 'asc' ? 'name_asc' : 'name_desc';
  return dir === 'asc' ? 'date_asc' : 'date_desc';
}

const SECTION_ORDER_STORAGE_KEY = 'myhome_documents_section_order_v1';
const DEFAULT_SECTION_ORDER: DomainSectionId[] = [
  'periodici',
  'casa',
  'lavoro',
  'identita',
  'prodotti',
  'auto',
  'bollette',
];
const EXPIRY_SOON_DAYS = 60;

function parseDocExpiryMs(raw?: string): number | null {
  const s = (raw || '').trim();
  if (!s) return null;
  let year: number;
  let month: number;
  let day: number;
  const iso = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (iso) {
    year = Number(iso[1]);
    month = Number(iso[2]);
    day = Number(iso[3]);
  } else {
    const it = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    if (!it) return null;
    day = Number(it[1]);
    month = Number(it[2]);
    year = Number(it[3]);
  }
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return null;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const d = new Date(year, month - 1, day);
  if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) return null;
  return d.getTime();
}

function italianDateToIsoInput(raw?: string): string {
  const s = (raw || '').trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const parts = parseItalianDateParts(s);
  if (!parts) return '';
  return `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`;
}

function isoInputToItalianDate(iso?: string): string {
  const s = (iso || '').trim();
  const match = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return '';
  return `${match[3]}/${match[2]}/${match[1]}`;
}

function parseFlexibleDateMs(raw?: string): number | null {
  const exact = parseDocExpiryMs(raw);
  if (exact !== null) return exact;
  const s = (raw || '').trim();
  if (!s) return null;
  const ym = s.match(/^(\d{4})[-/](\d{1,2})$/);
  if (ym) {
    const y = Number(ym[1]);
    const m = Number(ym[2]);
    if (m >= 1 && m <= 12) return new Date(y, m - 1, 1).getTime();
  }
  const my = s.match(/^(\d{1,2})[-/](\d{4})$/);
  if (my) {
    const m = Number(my[1]);
    const y = Number(my[2]);
    if (m >= 1 && m <= 12) return new Date(y, m - 1, 1).getTime();
  }
  const parsed = Date.parse(s);
  return Number.isFinite(parsed) ? parsed : null;
}

function extractYearFromDateOrText(raw?: string): string | null {
  const s = (raw || '').trim();
  if (!s) return null;
  const parsed = parseItalianDateParts(s);
  if (parsed && parsed.year >= 2010 && parsed.year <= 2099) {
    return String(parsed.year);
  }
  const match = s.match(/\b(20\d{2})\b/);
  if (match) {
    const y = Number(match[1]);
    if (y >= 2010 && y <= 2099) return String(y);
  }
  const ms = parseFlexibleDateMs(s);
  if (ms !== null) {
    const y = new Date(ms).getFullYear();
    if (y >= 2010 && y <= 2099) return String(y);
  }
  return null;
}

function getDocumentRowYear(doc: HomeDocumentRecord): string | null {
  return (
    extractYearFromDateOrText(doc.issueDate) ||
    extractYearFromDateOrText(doc.title) ||
    extractYearFromDateOrText(doc.fileName) ||
    extractYearFromDateOrText(doc.referenceCode) ||
    extractYearFromDateOrText(doc.expiryDate)
  );
}

function getBillRecordYear(item: {
  date?: string;
  electricityBill?: BillRecord;
  waterBill?: WaterBillRecord;
  tariBill?: TariBillRecord;
  gsePayment?: GsePaymentRecord;
}): string | null {
  const explicitYear =
    item.electricityBill?.year ||
    item.waterBill?.year ||
    item.tariBill?.year ||
    item.gsePayment?.year;
  if (explicitYear && explicitYear >= 2010 && explicitYear <= 2099) {
    return String(explicitYear);
  }
  return extractYearFromDateOrText(item.date);
}

interface OriginMeta {
  key: Exclude<OriginKey, 'bollette'>;
  label: string;
  detail: string;
  groupKey: string;
  groupTitle: string;
  groupSubtitle?: string;
  attachmentTypeLabel?: string;
  imageUrl?: string;
  isApplianceOrArticle?: boolean;
}

export interface UnifiedDocumentRow {
  rowKey: string;
  doc: HomeDocumentRecord;
  origin: OriginMeta;
  editable: boolean;
  deletable: boolean;
  fileKey?: string;
  sharePayload: ShareableItemPayload;
}

export interface UnifiedBillShareItem {
  id: string;
  kind: 'luce' | 'acqua' | 'tari' | 'gse';
  label: string;
  displayTitle: string;
  period: string;
  supplier: string;
  subtitleParts: string[];
  number: string;
  date: string;
  dateMs: number | null;
  amount: number;
  fileKey: string;
  payload: ShareableItemPayload;
  electricityBill?: BillRecord;
  waterBill?: WaterBillRecord;
  tariBill?: TariBillRecord;
  gsePayment?: GsePaymentRecord;
}

type PendingDeleteTarget =
  | { type: 'document'; doc: HomeDocumentRecord }
  | { type: 'bill'; item: UnifiedBillShareItem };

interface ClassifyApiResponse {
  target: 'bill_luce' | 'bill_acqua' | 'bill_tari' | 'document';
  confidence: 'alta' | 'media' | 'bassa';
  documentCategory: HomeDocumentCategory;
  title: string;
  provider: string;
  referenceCode?: string;
  issueDate?: string;
  expiryDate?: string;
  notes?: string;
  matchedProductId?: string;
  attachmentType?: ArticleAttachmentType;
  bill?: {
    supplier?: string;
    offerName?: string;
    invoiceOrNoticeNumber?: string;
    issueDate?: string;
    dueDate?: string;
    period?: string;
    year?: number;
    totalPaid?: number;
    kwh?: number;
    canoneTv?: number;
    cubicMeters?: number;
    fixedCostEur?: number;
  };
  carData?: ParsedCarStructuredData;
  usedAi?: boolean;
}

const PRODUCT_LINK_TYPE_OPTIONS: { value: ArticleAttachmentType; label: string }[] = [
  { value: 'manuale', label: 'Manuale / Scheda tecnica' },
  { value: 'scontrino_fattura', label: 'Scontrino / Fattura' },
  { value: 'garanzia_extra_family', label: 'Garanzia / Polizza' },
  { value: 'targhetta_pnc', label: 'Targhetta / Seriale' },
  { value: 'altro', label: 'Altro allegato prodotto' },
];

export interface SmartImportSummaryItem {
  fileName: string;
  destination: string;
  detail: string;
  status: 'ok' | 'duplicate' | 'error';
  /** Opzionale: sezione reale di destinazione e testo ricerca per il pulsante "Vedi". */
  originFilter?: OriginFilter;
  searchHint?: string;
}

export const CATEGORY_ICON_STYLE: Record<
  HomeDocumentCategory,
  { icon: typeof FileText; iconColor: string; surfaceBg: string }
> = {
  'Casa & Mutuo': {
    icon: Building2,
    iconColor: 'text-amber-600 dark:text-amber-400',
    surfaceBg: 'bg-amber-500/10 dark:bg-amber-400/10',
  },
  'Utenze & Connettività': {
    icon: Wifi,
    iconColor: 'text-sky-600 dark:text-sky-400',
    surfaceBg: 'bg-sky-500/10 dark:bg-sky-400/10',
  },
  'Manuali & Istruzioni': {
    icon: BookOpen,
    iconColor: 'text-violet-600 dark:text-violet-400',
    surfaceBg: 'bg-violet-500/10 dark:bg-violet-400/10',
  },
  'Acquisti & Garanzie': {
    icon: ShoppingBag,
    iconColor: 'text-emerald-600 dark:text-emerald-400',
    surfaceBg: 'bg-emerald-500/10 dark:bg-emerald-400/10',
  },
  Assicurazioni: {
    icon: Shield,
    iconColor: 'text-teal-600 dark:text-teal-400',
    surfaceBg: 'bg-teal-500/10 dark:bg-teal-400/10',
  },
  'Auto & Veicoli': {
    icon: Car,
    iconColor: 'text-cyan-600 dark:text-cyan-400',
    surfaceBg: 'bg-cyan-500/10 dark:bg-cyan-400/10',
  },
  'Identità & Fisco': {
    icon: FileCheck2,
    iconColor: 'text-indigo-600 dark:text-indigo-400',
    surfaceBg: 'bg-indigo-500/10 dark:bg-indigo-400/10',
  },
  Altro: {
    icon: FolderOpen,
    iconColor: 'text-slate-600 dark:text-slate-300',
    surfaceBg: 'bg-slate-200/70 dark:bg-slate-800',
  },
};

function getDefaultSortDirection(sort: DocumentSortBy): SortDirection {
  return sort === 'date_desc' ? 'desc' : 'asc';
}

function sanitizeDomainSectionOrder(raw?: unknown): DomainSectionId[] {
  if (!Array.isArray(raw)) return [...DEFAULT_SECTION_ORDER];
  const validSet = new Set<DomainSectionId>(DEFAULT_SECTION_ORDER);
  const ordered: DomainSectionId[] = [];
  for (const item of raw) {
    if (
      typeof item === 'string' &&
      validSet.has(item as DomainSectionId) &&
      !ordered.includes(item as DomainSectionId)
    ) {
      ordered.push(item as DomainSectionId);
    }
  }
  for (const def of DEFAULT_SECTION_ORDER) {
    if (!ordered.includes(def)) {
      if (def === 'periodici') {
        ordered.unshift(def);
      } else {
        ordered.push(def);
      }
    }
  }
  return ordered;
}

function areDomainOrdersEqual(a: DomainSectionId[], b: DomainSectionId[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function swapVisibleSectionsInOrder(
  order: DomainSectionId[],
  visibleIds: DomainSectionId[],
  fromVisibleIdx: number,
  toVisibleIdx: number
): { nextOrder: DomainSectionId[]; nextVisible: DomainSectionId[] } {
  const nextVisible = [...visibleIds];
  const [moved] = nextVisible.splice(fromVisibleIdx, 1);
  nextVisible.splice(toVisibleIdx, 0, moved);
  const visibleSet = new Set(visibleIds);
  let visCursor = 0;
  const nextOrder = order.map((id) => (visibleSet.has(id) ? nextVisible[visCursor++] : id));
  return { nextOrder, nextVisible };
}

function isPdfFile(file: File): boolean {
  return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('Impossibile leggere immagine.'));
    reader.readAsDataURL(file);
  });
}

function buildGseSharePayload(payment: GsePaymentRecord): ShareableItemPayload {
  const display = formatGsePaymentDisplay(payment);
  const amountText = payment.amountEur.toFixed(2).replace('.', ',');
  const lines = [
    `${display.title}`,
    `Data accredito: ${payment.paymentDate} (Anno ${payment.year})`,
    `Importo accreditato: +${amountText} €`,
    payment.kwhInjected ? `Energia immessa: ${payment.kwhInjected} kWh` : '',
    payment.reference ? `Riferimento: ${payment.reference}` : '',
    payment.note ? `Note: ${payment.note}` : '',
  ].filter(Boolean);

  const html = `<!doctype html>
<html lang="it">
<head><meta charset="utf-8" /><title>${display.title}</title></head>
<body style="font-family:system-ui,sans-serif;margin:32px;color:#0f172a">
  <h1>${display.title}</h1>
  <p>Data accredito: <strong>${payment.paymentDate}</strong> · Importo: <strong>+${amountText} €</strong></p>
  ${payment.reference ? `<p>Riferimento: ${payment.reference}</p>` : ''}
  ${payment.note ? `<p>Note: ${payment.note}</p>` : ''}
</body>
</html>`;

  const slug = `${payment.year}-${payment.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24)}`;
  return {
    title: display.title,
    subtitle: `${payment.paymentDate} · +${amountText} €`,
    shareText: lines.join('\n'),
    htmlDocument: html,
    fallbackFileName: `gse-${slug}.html`,
    attachmentKey: payment.attachmentFileKey,
  };
}

function formatAttachmentTypeLabel(docType?: string): string {
  switch (docType) {
    case 'manuale':
      return 'Manuale';
    case 'scontrino_fattura':
      return 'Scontrino / Fattura';
    case 'garanzia_extra_family':
      return 'Garanzia Extra';
    case 'targhetta_pnc':
      return 'Targhetta / Seriale';
    case 'certificato_assicurazione':
      return 'Certificato Assicurazione';
    case 'attestato_rischio':
      return 'Attestato di Rischio';
    case 'polizza_contratto':
      return 'Polizza / Contratto';
    case 'carta_verde':
      return 'Carta Verde';
    case 'quietanza':
      return 'Quietanza';
    case 'libretto_circolazione':
      return 'Libretto Circolazione';
    default:
      return '';
  }
}

export function formatScopedDocumentTitle(rawTitle: string, groupTitle?: string): string {
  const title = rawTitle.trim();
  if (!title || !groupTitle) return title;
  const cleanGroup = groupTitle.trim().toLowerCase();
  if (!cleanGroup) return title;

  for (const sep of [' · ', ' — ', ' - ']) {
    const idx = title.indexOf(sep);
    if (idx <= 0) continue;
    const prefix = title.slice(0, idx).trim();
    const suffix = title.slice(idx + sep.length).trim().toLowerCase();
    if (!prefix || suffix.length < 6) continue;
    if (
      cleanGroup.startsWith(suffix) ||
      suffix.startsWith(cleanGroup) ||
      cleanGroup.includes(suffix)
    ) {
      return prefix;
    }
  }
  return title;
}

export function formatDisplayDocumentNotes(rawNotes?: string): string | null {
  if (!rawNotes) return null;
  const parts = rawNotes
    .split(/[·\n]+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .filter(
      (p) =>
        !/^file\s+allegato\s+a\s+prodotto\b/i.test(p) &&
        !/^documento\s+ufficiale\s+collegato\b/i.test(p) &&
        !/^documenti\s+ufficiali\b/i.test(p) &&
        !/^allegato\s+(?:auto|prodotto)\b/i.test(p)
    );
  return parts.length > 0 ? parts.join(' · ') : null;
}

export function DocumentsView({
  documents,
  reminders = [],
  carProfile,
  recurringConfig,
  electricityBills,
  waterBills,
  tariBills,
  gsePayments = [],
  researches = [],
  carPlate: carPlateProp,
  readOnly = false,
  isGmailConnected = false,
  onSignIn,
  onConnectGmail,
  onOpenCar,
  onOpenResearches,
  onOpenBills,
  onOpenReminders,
  onAddDocument,
  onUpdateDocument,
  onDeleteDocument,
  onSaveRecurringConfig,
  onUploadLinkedDocument,
  onAddElectricityBill,
  onAddWaterBill,
  onUpdateWaterBill,
  onAddTariBill,
  onDeleteElectricityBill,
  onDeleteWaterBill,
  onDeleteTariBill,
  onDeleteGsePayment,
  ownerUid = null,
  onSaveVaultE2eeConfig,
}: DocumentsViewProps) {
  const carPlate = carPlateProp || carProfile?.plate || 'EA218ES';
  const linkedReminderByDocId = useMemo(() => {
    const map = new Map<string, HomeReminderRecord>();
    for (const rem of reminders) {
      if (rem.sourceDocId && !map.has(rem.sourceDocId)) {
        map.set(rem.sourceDocId, rem);
      }
      if (rem.quietanzaDocId && !map.has(rem.quietanzaDocId)) {
        map.set(rem.quietanzaDocId, rem);
      }
    }
    for (const doc of documents) {
      if (doc.linkedReminderId && !map.has(doc.id)) {
        const match = reminders.find((r) => r.id === doc.linkedReminderId);
        if (match) map.set(doc.id, match);
      }
    }
    return map;
  }, [documents, reminders]);

  const { settings: appSettings } = useAppSettings();
  const [localRecurringConfig, setLocalRecurringConfig] = useState<RecurringDocumentsConfig>(
    DEFAULT_RECURRING_DOCS_CONFIG
  );
  const effectiveRecurringConfig = recurringConfig || localRecurringConfig;
  async function handleSaveRecurringConfig(next: RecurringDocumentsConfig) {
    if (onSaveRecurringConfig) {
      await onSaveRecurringConfig(next);
    } else {
      setLocalRecurringConfig(next);
    }
  }
  const recurringTemplates = useMemo(
    () =>
      resolveRecurringTemplates(effectiveRecurringConfig, false).filter(
        (t) => !DEDICATED_SECTION_RECURRING_IDS.has(t.id)
      ),
    [effectiveRecurringConfig]
  );
  const cedolinoHolderConfigs = useMemo(
    () => resolveCedolinoHolderConfigs(effectiveRecurringConfig),
    [effectiveRecurringConfig]
  );
  const recurringSummaries = useMemo(
    () => buildRecurringStatusSummaries(recurringTemplates, documents),
    [recurringTemplates, documents]
  );
  const recurringDueCount = useMemo(
    () =>
      recurringSummaries.filter(
        (s) => s.state === 'da_produrre' || s.state === 'mancante'
      ).length,
    [recurringSummaries]
  );
  const [activeTab, setActiveTab] = useState<'all' | 'bollette' | 'ricerche' | HomeDocumentCategory>('all');
  const [originFilter, setOriginFilter] = useState<OriginFilter>('all');
  const [houseCategoryFilter, setHouseCategoryFilter] = useState<'all' | HomeDocumentCategory>('all');
  const [productCategoryFilter, setProductCategoryFilter] = useState<'all' | HomeDocumentCategory>('all');
  const [productFilter, setProductFilter] = useState<string>('all');
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [expiryOnlyFilter, setExpiryOnlyFilter] = useState<boolean>(false);
  const [selectionMode, setSelectionMode] = useState<boolean>(false);
  const [selectedItemKeys, setSelectedItemKeys] = useState<Set<string>>(() => new Set());
  const [batchDownloading, setBatchDownloading] = useState<boolean>(false);
  const [repairingWaterPeriods, setRepairingWaterPeriods] = useState<boolean>(false);
  const [groupByProduct, setGroupByProduct] = useState<boolean>(
    () => getAppSettings().docsGroupByProduct
  );
  const groupByProductRef = useRef(groupByProduct);
  groupByProductRef.current = groupByProduct;

  const [billKindFilter, setBillKindFilter] = useState<BillKindFilter>('all');
  const [groupBillsByType, setGroupBillsByType] = useState<boolean>(
    () => getAppSettings().docsGroupBillsByType
  );
  const groupBillsByTypeRef = useRef(groupBillsByType);
  groupBillsByTypeRef.current = groupBillsByType;

  const [billSortBy, setBillSortBy] = useState<BillSortOption>(
    () => getAppSettings().docsBillSortBy
  );
  const billSortByRef = useRef(billSortBy);
  billSortByRef.current = billSortBy;

  const [viewMode, setViewMode] = useState<ViewMode>(
    () => getAppSettings().docsViewMode
  );
  const viewModeRef = useRef(viewMode);
  viewModeRef.current = viewMode;

  const [sortBy, setSortBy] = useState<DocumentSortBy>(
    () => getAppSettings().docsSortBy
  );
  const sortByRef = useRef(sortBy);
  sortByRef.current = sortBy;

  const [sortDirection, setSortDirection] = useState<SortDirection>(
    () => getAppSettings().docsSortDir
  );
  const sortDirectionRef = useRef(sortDirection);
  sortDirectionRef.current = sortDirection;

  // Cedolini & CU ha un ordinamento predefinito cronologico decrescente (più recenti in alto),
  // indipendente dall'ordinamento alfabetico usato per Casa & Mutuo / Identità / Prodotti.
  const [lavoroSortBy, setLavoroSortBy] = useState<DocumentSortBy>('date_desc');
  const [lavoroSortDirection, setLavoroSortDirection] = useState<SortDirection>('desc');
  const [lavoroHolderFilter, setLavoroHolderFilter] = useState<
    'all' | CedolinoHolder | 'unassigned'
  >('all');
  const [lavoroKindFilter, setLavoroKindFilter] = useState<'all' | 'cedolini' | 'cu'>('all');

  const [collapsedSections, setCollapsedSections] = useState<Record<DomainSectionId, boolean>>(
    () => ({ ...DEFAULT_DOCS_COLLAPSED_SECTIONS })
  );
  const collapsedSectionsRef = useRef(collapsedSections);
  collapsedSectionsRef.current = collapsedSections;

  const [sectionOrder, setSectionOrder] = useState<DomainSectionId[]>(() =>
    sanitizeDomainSectionOrder(getAppSettings().sectionOrders[SECTION_ORDER_STORAGE_KEY])
  );
  const [sectionDragState, setSectionDragState] = useState<{
    sectionId: DomainSectionId;
    startY: number;
    currentY: number;
  } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [vaultMeta, setVaultMeta] = useState<Record<string, VaultFileMeta>>({});
  const [localCachedKeys, setLocalCachedKeys] = useState<Set<string>>(() => new Set());
  const [quotaExceeded, setQuotaExceeded] = useState(() => isFirestoreQuotaExceededActive());
  const [vaultStorageStatus, setVaultStorageStatus] = useState<DedicatedVaultStorageStatus | null>(null);
  const [migratingStorage, setMigratingStorage] = useState(false);
  const [migrationProgress, setMigrationProgress] = useState<{ done: number; total: number } | null>(null);
  const [precachingAll, setPrecachingAll] = useState(false);
  const [precacheProgress, setPrecacheProgress] = useState<{
    completed: number;
    total: number;
    currentFileName: string;
  } | null>(null);
  const [openingAttachmentKey, setOpeningAttachmentKey] = useState<string | null>(null);

  // Mobile sheets (< 768px)
  const [mobileStorageSheetOpen, setMobileStorageSheetOpen] = useState(false);
  const [mobileActionTarget, setMobileActionTarget] = useState<
    | { kind: 'doc'; row: UnifiedDocumentRow }
    | { kind: 'bill'; bill: UnifiedBillShareItem }
    | null
  >(null);

  // Add/Edit modal states
  const [showForm, setShowForm] = useState(false);
  const [editingDoc, setEditingDoc] = useState<HomeDocumentRecord | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<HomeDocumentCategory>('Casa & Mutuo');
  const [provider, setProvider] = useState('');
  const [referenceCode, setReferenceCode] = useState('');
  const [preservedInternalRef, setPreservedInternalRef] = useState('');
  const [sectionOverride, setSectionOverride] = useState<ManualDocumentSection>('auto');
  const [linkedResearchId, setLinkedResearchId] = useState('');
  const [linkedDocType, setLinkedDocType] = useState<ArticleAttachmentType>('manuale');
  const [productPickerOpen, setProductPickerOpen] = useState(false);
  const [productPickerQuery, setProductPickerQuery] = useState('');
  const [linkedReminderId, setLinkedReminderId] = useState('');
  const [reminderPickerOpen, setReminderPickerOpen] = useState(false);
  const [reminderPickerQuery, setReminderPickerQuery] = useState('');
  const [linkSectionOpen, setLinkSectionOpen] = useState(false);
  const [removeCurrentAttachment, setRemoveCurrentAttachment] = useState(false);
  const [issueDate, setIssueDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [cloudUrl, setCloudUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [pinned, setPinned] = useState(false);
  const [localOnlySave, setLocalOnlySave] = useState(false);
  const [docEncrypted, setDocEncrypted] = useState(false);
  const [docEncryptedManual, setDocEncryptedManual] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [batchEncrypting, setBatchEncrypting] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const vaultCryptoState = useVaultCryptoState();

  // Smart Auto-Import states (Files + Link)
  const [autoImporting, setAutoImporting] = useState(false);
  const [importProgressLabel, setImportProgressLabel] = useState<string | null>(null);
  const [smartImportResults, setSmartImportResults] = useState<SmartImportSummaryItem[]>([]);
  const [linkImportOpen, setLinkImportOpen] = useState(false);
  const [importLinkUrl, setImportLinkUrl] = useState('');
  const [importLinkProductChoice, setImportLinkProductChoice] = useState<string>('auto');
  const [importLinkPickerOpen, setImportLinkPickerOpen] = useState(false);
  const [importLinkProductQuery, setImportLinkProductQuery] = useState('');

  const [shareItem, setShareItem] = useState<ShareableItemPayload | null>(null);
  const [previewTarget, setPreviewTarget] = useState<DocumentPreviewTarget | null>(null);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [trimPdfModal, setTrimPdfModal] = useState<{
    target: PdfItalianTrimTarget;
    existingDoc?: HomeDocumentRecord;
    isPendingFormFile?: boolean;
  } | null>(null);
  const [pendingFileMultilang, setPendingFileMultilang] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<PendingDeleteTarget | null>(null);
  const [deleting, setDeleting] = useState(false);

  const formFileInputRef = useRef<HTMLInputElement | null>(null);
  const smartImportInputRef = useRef<HTMLInputElement | null>(null);
  const billAttachInputRef = useRef<HTMLInputElement | null>(null);
  const manuallyTrimmedFileRef = useRef<File | null>(null);
  const formPdfExtractionCacheRef = useRef(
    new WeakMap<
      File,
      { text: string; denseText: string; metadataText: string; pdfDate: Date | null }
    >()
  );
  const reminderPickerSectionRef = useRef<HTMLDivElement | null>(null);
  const prewarmedDownloadRef = useRef<{
    key: string;
    blob: Blob;
    fileName: string;
    encrypted: boolean;
  } | null>(null);
  const [attachingBillKey, setAttachingBillKey] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!pendingFile) {
      setPendingFileMultilang(false);
      return;
    }
    const isPdf =
      pendingFile.type === 'application/pdf' || /\.pdf$/i.test(pendingFile.name || '');
    if (!isPdf || isAlreadySingleItalianPdfMetadata({ fileName: pendingFile.name })) {
      setPendingFileMultilang(false);
      return;
    }
    void detectPdfMultilingual(pendingFile)
      .then((res) => {
        if (!cancelled) setPendingFileMultilang(res);
      })
      .catch(() => {
        if (!cancelled) setPendingFileMultilang(false);
      });
    return () => {
      cancelled = true;
    };
  }, [pendingFile]);

  useEffect(() => {
    if (readOnly) {
      prewarmedDownloadRef.current = null;
      return;
    }
    const activeKey =
      mobileActionTarget?.kind === 'doc'
        ? mobileActionTarget.row.fileKey
        : mobileActionTarget?.kind === 'bill'
          ? mobileActionTarget.bill.fileKey
          : showForm && editingDoc && !removeCurrentAttachment
            ? editingDoc.attachmentKey
            : undefined;
    if (!activeKey) {
      prewarmedDownloadRef.current = null;
      return;
    }
    const meta = vaultMeta[activeKey];
    if (prewarmedDownloadRef.current?.key === activeKey) return;
    let cancelled = false;
    void getVaultFile(activeKey)
      .then((stored) => {
        if (cancelled || !stored) return;
        prewarmedDownloadRef.current = {
          key: activeKey,
          blob: stored.blob,
          fileName: stored.fileName || meta?.fileName || 'documento.pdf',
          encrypted: Boolean(stored.encrypted),
        };
      })
      .catch(() => {
        // Silent prewarm fallback: interactive download flow will fetch/unlock on tap
      });
    return () => {
      cancelled = true;
    };
  }, [
    readOnly,
    mobileActionTarget,
    showForm,
    editingDoc,
    removeCurrentAttachment,
    vaultMeta,
  ]);

  const sectionOrderRef = useRef<DomainSectionId[]>(sectionOrder);
  sectionOrderRef.current = sectionOrder;
  const visibleSectionIdsRef = useRef<DomainSectionId[]>([]);
  const domainSectionRefs = useRef<Partial<Record<DomainSectionId, HTMLElement | null>>>({});
  const dragSlotRefs = useRef<Partial<Record<DomainSectionId, HTMLDivElement | null>>>({});
  const longPressTimerRef = useRef<number | null>(null);
  const pressStartRef = useRef<{
    sectionId: DomainSectionId;
    clientX: number;
    clientY: number;
  } | null>(null);
  const suppressSectionClickRef = useRef<boolean>(false);
  const dragInitialIndexRef = useRef<number>(0);
  const dragSlotPitchRef = useRef<number>(72);

  useEffect(() => {
    return subscribeFirestoreQuotaExceeded(setQuotaExceeded);
  }, []);

  useEffect(() => {
    if (readOnly) {
      setVaultStorageStatus(null);
      return;
    }
    let active = true;
    void getDedicatedVaultStorageStatus(true)
      .then((status) => {
        if (active) setVaultStorageStatus(status);
      })
      .catch(() => {
        // fallback cleanly
      });
    return () => {
      active = false;
    };
  }, [readOnly, appSettings.backendApiUrl]);

  const attemptedSealUpgradeRef = useRef<string | null>(null);

  useEffect(() => {
    if (readOnly || !onSaveVaultE2eeConfig) return;
    if (!vaultCryptoState.configured || !vaultCryptoState.unlocked) return;
    if (!needsVaultAccountAutoUpgrade()) return;
    const activeVaultUid = ownerUid || auth.currentUser?.uid || vaultCryptoState.uid || null;
    if (!activeVaultUid) return;
    if (attemptedSealUpgradeRef.current === activeVaultUid) return;
    attemptedSealUpgradeRef.current = activeVaultUid;
    let active = true;
    void upgradeUnlockedVaultToAccountAuto(activeVaultUid)
      .then((upgraded) => {
        if (!active || !upgraded) return;
        return onSaveVaultE2eeConfig(upgraded);
      })
      .catch(() => {
        if (active) {
          attemptedSealUpgradeRef.current = null;
        }
      });
    return () => {
      active = false;
    };
  }, [
    readOnly,
    onSaveVaultE2eeConfig,
    ownerUid,
    vaultCryptoState.configured,
    vaultCryptoState.unlocked,
    vaultCryptoState.uid,
  ]);

  useEffect(() => {
    void reloadVaultMeta();
    const onVaultChange = () => {
      void reloadVaultMeta();
    };
    window.addEventListener(VAULT_UPDATED_EVENT, onVaultChange);
    return () => window.removeEventListener(VAULT_UPDATED_EVENT, onVaultChange);
  }, [documents.length, electricityBills.length, waterBills.length, tariBills.length, gsePayments.length]);

  useEffect(() => {
    return subscribeAppSettings((nextSettings) => {
      if (nextSettings.docsViewMode !== viewModeRef.current) {
        setViewMode(nextSettings.docsViewMode);
      }
      if (nextSettings.docsGroupByProduct !== groupByProductRef.current) {
        setGroupByProduct(nextSettings.docsGroupByProduct);
      }
      if (nextSettings.docsSortBy !== sortByRef.current) {
        setSortBy(nextSettings.docsSortBy);
      }
      if (nextSettings.docsSortDir !== sortDirectionRef.current) {
        setSortDirection(nextSettings.docsSortDir);
      }
      if (nextSettings.docsGroupBillsByType !== groupBillsByTypeRef.current) {
        setGroupBillsByType(nextSettings.docsGroupBillsByType);
      }
      if (nextSettings.docsBillSortBy !== billSortByRef.current) {
        setBillSortBy(nextSettings.docsBillSortBy);
      }
      const nextOrder = sanitizeDomainSectionOrder(
        nextSettings.sectionOrders[SECTION_ORDER_STORAGE_KEY]
      );
      if (!areDomainOrdersEqual(nextOrder, sectionOrderRef.current)) {
        sectionOrderRef.current = nextOrder;
        setSectionOrder(nextOrder);
      }
    });
  }, []);

  function handleChangeViewMode(nextMode: ViewMode) {
    setViewMode(nextMode);
    if (getAppSettings().docsViewMode !== nextMode) {
      updateAppSettings({ docsViewMode: nextMode });
    }
  }

  function handleToggleGroupByProduct() {
    const next = !groupByProductRef.current;
    setGroupByProduct(next);
    if (getAppSettings().docsGroupByProduct !== next) {
      updateAppSettings({ docsGroupByProduct: next });
    }
  }

  function handleToggleGroupBillsByType() {
    const next = !groupBillsByTypeRef.current;
    setGroupBillsByType(next);
    if (getAppSettings().docsGroupBillsByType !== next) {
      updateAppSettings({ docsGroupBillsByType: next });
    }
  }

  function handleChangeBillSortBy(nextSort: BillSortOption) {
    setBillSortBy(nextSort);
    if (getAppSettings().docsBillSortBy !== nextSort) {
      updateAppSettings({ docsBillSortBy: nextSort });
    }
  }

  function handleChangeSortBy(nextSort: DocumentSortBy, explicitDir?: SortDirection) {
    const nextDir = explicitDir ?? getDefaultSortDirection(nextSort);
    setSortBy(nextSort);
    setSortDirection(nextDir);
    const cur = getAppSettings();
    if (cur.docsSortBy !== nextSort || cur.docsSortDir !== nextDir) {
      updateAppSettings({ docsSortBy: nextSort, docsSortDir: nextDir });
    }
  }

  function handleToggleSortDirection() {
    const next: SortDirection = sortDirectionRef.current === 'asc' ? 'desc' : 'asc';
    setSortDirection(next);
    if (getAppSettings().docsSortDir !== next) {
      updateAppSettings({ docsSortDir: next });
    }
  }

  function toggleDomainSection(sectionId: DomainSectionId) {
    const prev = collapsedSectionsRef.current;
    const next = { ...prev, [sectionId]: !prev[sectionId] };
    setCollapsedSections(next);
  }

  function setDomainSectionCollapsed(sectionId: DomainSectionId, collapsed: boolean) {
    const prev = collapsedSectionsRef.current;
    if (prev[sectionId] === collapsed) return;
    const next = { ...prev, [sectionId]: collapsed };
    setCollapsedSections(next);
  }

  function clearPendingLongPress() {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pressStartRef.current = null;
  }

  function handleSectionHeaderPointerDown(
    sectionId: DomainSectionId,
    e: React.PointerEvent<HTMLElement>
  ) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if ((e.target as HTMLElement | null)?.closest('[data-no-section-drag="true"]')) return;
    if (visibleSectionIdsRef.current.length < 2) return;

    clearPendingLongPress();
    const startX = e.clientX;
    const startY = e.clientY;
    pressStartRef.current = { sectionId, clientX: startX, clientY: startY };

    longPressTimerRef.current = window.setTimeout(() => {
      const pending = pressStartRef.current;
      if (!pending || pending.sectionId !== sectionId) return;
      longPressTimerRef.current = null;
      pressStartRef.current = null;
      suppressSectionClickRef.current = true;
      dragInitialIndexRef.current = Math.max(0, visibleSectionIdsRef.current.indexOf(sectionId));
      dragSlotPitchRef.current = 72;
      try {
        navigator.vibrate?.(25);
      } catch {
        // ignore vibration unavailability
      }
      setSectionDragState({
        sectionId,
        startY: pending.clientY,
        currentY: pending.clientY,
      });
    }, 360);
  }

  useEffect(() => {
    const cancelIfMovedOrEnded = (clientX?: number, clientY?: number) => {
      const pending = pressStartRef.current;
      if (!pending) return;
      if (typeof clientX === 'number' && typeof clientY === 'number') {
        if (Math.hypot(clientX - pending.clientX, clientY - pending.clientY) > 10) {
          clearPendingLongPress();
        }
        return;
      }
      clearPendingLongPress();
    };

    const onPointerMove = (e: PointerEvent) => cancelIfMovedOrEnded(e.clientX, e.clientY);
    const onTouchMove = (e: TouchEvent) => {
      const t = e.touches[0];
      if (t) cancelIfMovedOrEnded(t.clientX, t.clientY);
    };
    const onEnd = () => cancelIfMovedOrEnded();

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('pointerup', onEnd, { passive: true });
    window.addEventListener('pointercancel', onEnd, { passive: true });
    window.addEventListener('touchend', onEnd, { passive: true });
    window.addEventListener('touchcancel', onEnd, { passive: true });

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
      window.removeEventListener('touchend', onEnd);
      window.removeEventListener('touchcancel', onEnd);
    };
  }, []);

  useEffect(() => {
    const activeDragId = sectionDragState?.sectionId;
    if (!activeDragId) return;

    const vis = visibleSectionIdsRef.current;
    if (vis.length >= 2) {
      const firstEl = dragSlotRefs.current[vis[0]];
      const lastEl = dragSlotRefs.current[vis[vis.length - 1]];
      if (firstEl && lastEl) {
        const firstRect = firstEl.getBoundingClientRect();
        const lastRect = lastEl.getBoundingClientRect();
        const measuredPitch =
          (lastRect.top + lastRect.height / 2 - (firstRect.top + firstRect.height / 2)) /
          (vis.length - 1);
        if (Number.isFinite(measuredPitch) && measuredPitch > 40) {
          dragSlotPitchRef.current = measuredPitch;
        }
      }
    }

    const startY = sectionDragState.startY;

    const handleMoveY = (clientY: number) => {
      setSectionDragState((prev) => (prev ? { ...prev, currentY: clientY } : null));
      const pitch = dragSlotPitchRef.current || 72;

      for (let step = 0; step < 3; step++) {
        const visNow = visibleSectionIdsRef.current;
        const curIdx = visNow.indexOf(activeDragId);
        if (curIdx === -1) break;
        const offset = clientY - startY - (curIdx - dragInitialIndexRef.current) * pitch;

        if (offset < -pitch * 0.56 && curIdx > 0) {
          const { nextOrder, nextVisible } = swapVisibleSectionsInOrder(
            sectionOrderRef.current,
            visNow,
            curIdx,
            curIdx - 1
          );
          sectionOrderRef.current = nextOrder;
          visibleSectionIdsRef.current = nextVisible;
          setSectionOrder(nextOrder);
          try {
            localStorage.setItem(SECTION_ORDER_STORAGE_KEY, JSON.stringify(nextOrder));
            navigator.vibrate?.(12);
          } catch {
            // ignore storage/vibrate errors
          }
        } else if (offset > pitch * 0.56 && curIdx < visNow.length - 1) {
          const { nextOrder, nextVisible } = swapVisibleSectionsInOrder(
            sectionOrderRef.current,
            visNow,
            curIdx,
            curIdx + 1
          );
          sectionOrderRef.current = nextOrder;
          visibleSectionIdsRef.current = nextVisible;
          setSectionOrder(nextOrder);
          try {
            localStorage.setItem(SECTION_ORDER_STORAGE_KEY, JSON.stringify(nextOrder));
            navigator.vibrate?.(12);
          } catch {
            // ignore storage/vibrate errors
          }
        } else {
          break;
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      handleMoveY(e.clientY);
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.cancelable) e.preventDefault();
      const t = e.touches[0];
      if (t) handleMoveY(t.clientY);
    };

    const finishDrag = () => {
      const nextOrder = [...sectionOrderRef.current];
      const curApp = getAppSettings();
      updateAppSettings({
        sectionOrders: {
          ...curApp.sectionOrders,
          [SECTION_ORDER_STORAGE_KEY]: nextOrder,
        },
      });
      setSectionDragState(null);
      window.setTimeout(() => {
        suppressSectionClickRef.current = false;
      }, 140);
      window.requestAnimationFrame(() => {
        const target = domainSectionRefs.current[activeDragId];
        if (!target) return;
        const rect = target.getBoundingClientRect();
        if (rect.top < 56 || rect.top > window.innerHeight - 80) {
          target.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      });
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);
    window.addEventListener('touchend', finishDrag);
    window.addEventListener('touchcancel', finishDrag);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('pointerup', finishDrag);
      window.removeEventListener('pointercancel', finishDrag);
      window.removeEventListener('touchend', finishDrag);
      window.removeEventListener('touchcancel', finishDrag);
    };
  }, [sectionDragState?.sectionId, sectionDragState?.startY]);

  async function reloadVaultMeta() {
    const [meta, cached] = await Promise.all([
      listVaultFileMetadata(),
      listLocalCachedVaultKeys(),
    ]);
    setVaultMeta(meta);
    setLocalCachedKeys(cached);
  }

  async function handleMigrateLegacyStorage() {
    if (migratingStorage || readOnly) return;
    setMigratingStorage(true);
    setStatusNotice(null);
    setMigrationProgress({ done: 0, total: 0 });
    try {
      const res = await migrateFirestoreVaultToDedicatedStorage((done, total) => {
        setMigrationProgress({ done, total });
      });
      await reloadVaultMeta();
      if (res.migrated === 0 && res.failed > 0) {
        const stopHint = res.stoppedEarly ? ' (migrazione interrotta subito per evitare errori ripetuti)' : '';
        const errHint = res.firstError ? ` Motivo rilevato: ${res.firstError}` : '';
        setStatusNotice(
          `Migrazione verso ${res.providerLabel} non riuscita: 0 file trasferiti su ${res.remaining} da spostare${stopHint}.${errHint}`
        );
      } else if (res.failed > 0 || res.stoppedEarly || res.remaining > 0) {
        const errHint = res.firstError ? ` Motivo: ${res.firstError}` : '';
        setStatusNotice(
          `Migrazione parziale verso ${res.providerLabel}: ${res.migrated} file trasferiti, ${res.remaining} ancora su Firestore.${errHint}`
        );
      } else {
        setStatusNotice(
          `Migrazione verso ${res.providerLabel} completata: ${res.migrated} file trasferiti da Firestore (0 errori). Ora puoi risparmiare spazio e quota su Firebase!`
        );
      }
    } catch (err) {
      setStatusNotice(
        err instanceof Error ? err.message : 'Errore durante la migrazione verso storage esterno.'
      );
    } finally {
      setMigratingStorage(false);
      setMigrationProgress(null);
    }
  }

  async function handlePrecacheAllOffline() {
    if (precachingAll) return;
    if (isFirestoreQuotaExceededActive()) {
      setStatusNotice(
        'Quota lettura/scrittura Firebase attualmente esaurita: impossibile scaricare ora i file mancanti dal cloud. I file già in cache locale restano subito apribili; riprova dopo il reset alle 09:00 IT.'
      );
      return;
    }
    setPrecachingAll(true);
    setStatusNotice(null);
    setPrecacheProgress({ completed: 0, total: 0, currentFileName: 'Verifica archivio...' });
    try {
      const res = await precacheAllCloudVaultFiles(undefined, setPrecacheProgress);
      await reloadVaultMeta();
      if (res.quotaHit) {
        setStatusNotice(
          `Download offline interrotto per esaurimento quota Firebase (${res.cached} nuovi salvati in cache; totale locale ${res.alreadyCached + res.cached}/${res.totalCloud}). I rimanenti potranno essere scaricati al ripristino alle 09:00 IT.`
        );
      } else if (res.cached === 0 && res.errors === 0) {
        setStatusNotice(
          `Tutti i ${res.totalCloud} file presenti su cloud sono già salvati offline su questo dispositivo.`
        );
      } else {
        setStatusNotice(
          `Cache offline aggiornata: scaricati ${res.cached} nuovi file (disponibili offline ${res.alreadyCached + res.cached}/${res.totalCloud}${res.errors > 0 ? `, ${res.errors} non disponibili` : ''}).`
        );
      }
    } catch (err) {
      setStatusNotice(
        err instanceof Error ? err.message : 'Errore durante il download offline dei documenti.'
      );
    } finally {
      setPrecachingAll(false);
      setPrecacheProgress(null);
    }
  }

  async function ensureCanEncryptVaultFile(_reasonMessage?: string): Promise<boolean> {
    const activeVaultUid = ownerUid || auth.currentUser?.uid || getVaultCryptoState().uid || null;
    await waitForPendingAccountAutoUnlock(activeVaultUid);
    if (canEncryptVaultFilesNow(activeVaultUid)) return true;

    const snap = getVaultCryptoState();
    if (!snap.configured && activeVaultUid && onSaveVaultE2eeConfig) {
      try {
        const { config } = await createGoogleAccountVaultSetup({ uid: activeVaultUid });
        await onSaveVaultE2eeConfig(config);
        return true;
      } catch {
        return false;
      }
    }

    return false;
  }

  const autoSensitiveDetected = useMemo(
    () =>
      isSensitiveDocumentCandidate({
        category,
        referenceCode: preservedInternalRef || referenceCode,
        title,
        fileName: pendingFile?.name || editingDoc?.fileName,
        notes,
        provider,
      }),
    [
      category,
      preservedInternalRef,
      referenceCode,
      title,
      pendingFile?.name,
      editingDoc?.fileName,
      notes,
      provider,
    ]
  );

  useEffect(() => {
    if (!showForm || docEncryptedManual) return;
    setDocEncrypted(autoSensitiveDetected);
  }, [showForm, docEncryptedManual, autoSensitiveDetected]);

  function resetForm() {
    setEditingDoc(null);
    setTitle('');
    setCategory('Casa & Mutuo');
    setProvider('');
    setReferenceCode('');
    setPreservedInternalRef('');
    setSectionOverride('auto');
    setLinkedResearchId('');
    setLinkedDocType('manuale');
    setProductPickerOpen(false);
    setProductPickerQuery('');
    setLinkedReminderId('');
    setReminderPickerOpen(false);
    setReminderPickerQuery('');
    setLinkSectionOpen(false);
    setRemoveCurrentAttachment(false);
    setIssueDate('');
    setExpiryDate('');
    setCloudUrl('');
    setNotes('');
    setPinned(false);
    setLocalOnlySave(false);
    setDocEncrypted(false);
    setDocEncryptedManual(false);
    setPendingFile(null);
    manuallyTrimmedFileRef.current = null;
  }

  function openNewForm() {
    resetForm();
    if (activeTab !== 'all' && activeTab !== 'bollette' && activeTab !== 'ricerche') {
      setCategory(activeTab);
      if (activeTab === 'Identità & Fisco') {
        setDocEncrypted(true);
      }
    }
    setShowForm(true);
  }

  function openCedolinoDraftInForm(
    file: File | null,
    templateProvider: string | undefined,
    parsed: ParsedPayslipMetadata,
    preferredHolder?: CedolinoHolder | null
  ) {
    resetForm();
    if (file) {
      setPendingFile(file);
    }
    const resolvedHolder = parsed.holder ?? preferredHolder ?? null;
    const resolvedTitle =
      parsed.month && parsed.year
        ? formatCedolinoTitle({
            month: parsed.month,
            year: parsed.year,
            specialTag: parsed.specialTag,
            holder: resolvedHolder,
          })
        : applyCedolinoHolderToTitle(parsed.title, resolvedHolder);
    const holderLabel = formatCedolinoHolderLabel(resolvedHolder);
    const holderConfiguredProvider = resolvedHolder
      ? cedolinoHolderConfigs[resolvedHolder].provider
      : undefined;
    setTitle(resolvedTitle);
    setCategory('Identità & Fisco');
    const cleanParsedProvider =
      parsed.provider &&
      parsed.provider !== 'Datore di Lavoro' &&
      !isCorruptedPayslipCompanyLabel(parsed.provider)
        ? parsed.provider
        : undefined;
    const cleanConfiguredProvider =
      holderConfiguredProvider &&
      holderConfiguredProvider !== 'Datore di Lavoro' &&
      !isCorruptedPayslipCompanyLabel(holderConfiguredProvider)
        ? holderConfiguredProvider
        : undefined;
    setProvider(
      (cleanConfiguredProvider &&
      (!cleanParsedProvider ||
        cleanParsedProvider.toLowerCase().includes(cleanConfiguredProvider.toLowerCase()))
        ? cleanConfiguredProvider
        : cleanParsedProvider || cleanConfiguredProvider || templateProvider) || 'Datore di Lavoro'
    );
    setIssueDate(parsed.issueDate || '');
    setExpiryDate('');
    setPreservedInternalRef(buildRecurringDocumentRef('cedolino', resolvedHolder));
    setPinned(false);
    setDocEncrypted(true);
    setShowForm(true);
    setStatusNotice(
      parsed.month && parsed.year
        ? `Cedolino${holderLabel ? ` di ${holderLabel}` : ''} riconosciuto (${resolvedTitle}) e protetto con cifratura E2EE.`
        : `Cedolino${holderLabel ? ` di ${holderLabel}` : ''} rilevato: imposta Mese e Anno della busta paga (cifratura E2EE già attiva).`
    );
  }

  async function openUploadForRecurringTemplate(
    template: ResolvedRecurringTemplate,
    file: File | null,
    preferredHolder: CedolinoHolder | null = null
  ) {
    if (template.id === 'cedolino' && file && !readOnly) {
      setStatusNotice('Analisi e cifratura cedolino in corso...');
      try {
        let extractedText = '';
        let denseText = '';
        let metadataText = '';
        let pdfDate: Date | null = null;
        const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
        if (isPdf) {
          try {
            const bytes = new Uint8Array(await file.arrayBuffer());
            const inspected = await extractPdfTextAndMetadataFromBytes(bytes, 6);
            extractedText = inspected.text;
            denseText = inspected.denseText;
            metadataText = inspected.metadataText;
            pdfDate = inspected.pdfDate;
          } catch {
            extractedText = '';
          }
        }
        const fileFallbackDate = file.lastModified ? new Date(file.lastModified) : new Date();
        const parsed = parsePayslipDocumentText(extractedText, file.name, {
          denseText,
          metadataText,
          pdfDate,
          fallbackDate: fileFallbackDate,
        });
        const effectiveParsed: ParsedPayslipMetadata = parsed.isPayslip
          ? parsed
          : {
              ...parsed,
              isPayslip: true,
            };
        const resolvedDate = pdfDate || fileFallbackDate;
        const finalMonth = effectiveParsed.month ?? resolvedDate.getMonth() + 1;
        const finalYear = effectiveParsed.year ?? resolvedDate.getFullYear();
        const resolvedHolder = effectiveParsed.holder ?? preferredHolder ?? null;
        const resolvedTitle = formatCedolinoTitle({
          month: finalMonth,
          year: finalYear,
          specialTag: effectiveParsed.specialTag,
          holder: resolvedHolder,
        });
        const holderLabel = formatCedolinoHolderLabel(resolvedHolder);

        const canEncryptNow = await ensureCanEncryptVaultFile(
          `Conferma una sola volta la tua chiave Vault precedente per cifrare "${resolvedTitle}" e collegarla al tuo Account Google.`
        );
        if (!canEncryptNow) {
          setStatusNotice('Caricamento annullato.');
          return;
        }

        const attachmentKey = `doc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const stored = await saveVaultFile(
          attachmentKey,
          file,
          file.name,
          file.type || (isPdf ? 'application/pdf' : 'application/octet-stream'),
          ownerUid || undefined,
          { encrypt: true }
        );
        if (!stored.cloudSynced && !stored.savedLocallyOnly) {
          throw new Error('Impossibile salvare il cedolino cifrato.');
        }
        const holderConfiguredProvider = resolvedHolder
          ? cedolinoHolderConfigs[resolvedHolder].provider
          : undefined;
        const cleanParsedProvider =
          effectiveParsed.provider &&
          effectiveParsed.provider !== 'Datore di Lavoro' &&
          !isCorruptedPayslipCompanyLabel(effectiveParsed.provider)
            ? effectiveParsed.provider
            : undefined;
        const cleanConfiguredProvider =
          holderConfiguredProvider &&
          holderConfiguredProvider !== 'Datore di Lavoro' &&
          !isCorruptedPayslipCompanyLabel(holderConfiguredProvider)
            ? holderConfiguredProvider
            : undefined;
        const finalProvider =
          (cleanConfiguredProvider &&
          (!cleanParsedProvider ||
            cleanParsedProvider.toLowerCase().includes(cleanConfiguredProvider.toLowerCase()))
            ? cleanConfiguredProvider
            : cleanParsedProvider || cleanConfiguredProvider || template.provider) ||
          'Datore di Lavoro';
        await onAddDocument(
          {
            title: resolvedTitle,
            category: 'Identità & Fisco',
            provider: finalProvider.slice(0, 80),
            referenceCode: buildRecurringDocumentRef('cedolino', resolvedHolder),
            issueDate:
              effectiveParsed.issueDate ||
              `01/${String(finalMonth).padStart(2, '0')}/${finalYear}`,
            expiryDate: undefined,
            fileName: stored.fileName,
            fileMime: stored.mimeType || (isPdf ? 'application/pdf' : 'application/octet-stream'),
            fileSize: stored.size,
            attachmentKey,
            pinned: false,
            encrypted: true,
          },
          extractedText || denseText
            ? {
                ...(extractedText ? { extractedText } : {}),
                ...(denseText ? { denseText } : {}),
              }
            : undefined
        );
        await reloadVaultMeta();
        const monthLabel = ITALIAN_MONTHS[finalMonth - 1];
        setStatusNotice(
          `${resolvedTitle} cifrato (E2EE) e salvato in Periodici → Cedolini${holderLabel ? ` · ${holderLabel}` : ''} (${finalYear} · ${monthLabel}) con aggiornamento automatico di Lavoro.`
        );
        return;
      } catch (err) {
        setStatusNotice(
          err instanceof Error
            ? err.message
            : 'Errore durante l’analisi o cifratura automatica del cedolino.'
        );
        return;
      }
    }

    resetForm();
    const prefill = buildUploadPrefillForRecurringTemplate(template, new Date(), preferredHolder);
    const holderPrefillProvider =
      template.id === 'cedolino' && preferredHolder
        ? cedolinoHolderConfigs[preferredHolder].provider
        : undefined;
    setTitle(prefill.title);
    setCategory(prefill.category);
    setProvider(
      holderPrefillProvider && holderPrefillProvider !== 'Datore di Lavoro'
        ? holderPrefillProvider
        : prefill.provider
    );
    setIssueDate(prefill.issueDate);
    setExpiryDate(template.id === 'cedolino' ? '' : prefill.expiryDate);
    setPreservedInternalRef(prefill.referenceCode);
    setPinned(prefill.pinned);
    setDocEncrypted(true);
    if (file) {
      void handleFormFileSelected(file, {
        forcedCedolino: template.id === 'cedolino',
        preferredHolder,
      });
    }
    setShowForm(true);
  }

  function openEditForm(
    doc: HomeDocumentRecord,
    opts?: { openReminderPicker?: boolean }
  ) {
    setEditingDoc(doc);
    setTitle(doc.title);
    const normCat = normalizeDocumentCategory(doc.category);
    setCategory(normCat);
    setProvider(doc.provider === 'Casa' ? '' : doc.provider);
    const parsedResearch = parseResearchDocumentRef(doc.referenceCode);
    const parsedCar = parseCarDocumentRef(doc.referenceCode);
    const parsedArt = parseArticleDocumentRef(doc.referenceCode);
    const parsedManualSection = parseManualSectionRef(doc.referenceCode);
    if (parsedResearch) {
      setLinkedResearchId(parsedResearch.researchId);
      setLinkedDocType(parsedResearch.docType || 'manuale');
      setPreservedInternalRef('');
      setSectionOverride('auto');
      setReferenceCode('');
    } else if (parsedManualSection) {
      setLinkedResearchId('');
      setLinkedDocType('manuale');
      setPreservedInternalRef('');
      setSectionOverride(parsedManualSection);
      setReferenceCode('');
    } else if (parsedCar || parsedArt || /^(RES|AUTO|ART|REC|SEC):/i.test(doc.referenceCode || '')) {
      setLinkedResearchId('');
      setLinkedDocType('manuale');
      setPreservedInternalRef(doc.referenceCode || '');
      setSectionOverride('auto');
      setReferenceCode('');
    } else {
      setLinkedResearchId('');
      setLinkedDocType('manuale');
      setPreservedInternalRef('');
      setSectionOverride('auto');
      setReferenceCode(doc.referenceCode || '');
    }
    setProductPickerOpen(false);
    setProductPickerQuery('');
    const existingLinkedRem = linkedReminderByDocId.get(doc.id);
    setLinkedReminderId(doc.linkedReminderId || existingLinkedRem?.id || '');
    setReminderPickerOpen(Boolean(opts?.openReminderPicker));
    setReminderPickerQuery('');
    setLinkSectionOpen(Boolean((doc.cloudUrl || '').trim()));
    setRemoveCurrentAttachment(false);
    setIssueDate(doc.issueDate || '');
    setExpiryDate(isCedolinoDocument(doc) ? '' : doc.expiryDate || '');
    setCloudUrl(doc.cloudUrl || '');
    setNotes(doc.notes || '');
    setPinned(Boolean(doc.pinned));
    setLocalOnlySave(false);
    const localMeta = doc.attachmentKey ? vaultMeta[doc.attachmentKey] : undefined;
    const alreadyEnc = Boolean(doc.encrypted || localMeta?.encrypted);
    const sensitiveCand =
      alreadyEnc ||
      isSensitiveDocumentCandidate({
        category: normCat,
        referenceCode: doc.referenceCode,
        title: doc.title,
        fileName: doc.fileName || localMeta?.fileName,
        notes: doc.notes,
        provider: doc.provider,
      });
    setDocEncrypted(sensitiveCand);
    setDocEncryptedManual(alreadyEnc);
    setPendingFile(null);
    manuallyTrimmedFileRef.current = null;
    setShowForm(true);
    if (opts?.openReminderPicker) {
      setTimeout(() => {
        reminderPickerSectionRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      }, 120);
    }
  }

  async function handleFormFileSelected(
    file: File | null,
    opts?: { forcedCedolino?: boolean; preferredHolder?: CedolinoHolder | null }
  ) {
    manuallyTrimmedFileRef.current = null;
    if (!file) {
      setPendingFile(null);
      return;
    }
    setPendingFile(file);
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    const currentlyCedolino =
      Boolean(opts?.forcedCedolino) ||
      parseRecurringDocumentRef(preservedInternalRef) === 'cedolino';

    if (isPdf) {
      let extractedText = '';
      let denseText = '';
      let metadataText = '';
      let pdfDate: Date | null = null;
      const cached = formPdfExtractionCacheRef.current.get(file);
      if (cached) {
        extractedText = cached.text;
        denseText = cached.denseText;
        metadataText = cached.metadataText;
        pdfDate = cached.pdfDate;
      } else {
        try {
          const bytes = new Uint8Array(await file.arrayBuffer());
          const inspected = await extractPdfTextAndMetadataFromBytes(bytes, 12);
          extractedText = inspected.text;
          denseText = inspected.denseText;
          metadataText = inspected.metadataText;
          pdfDate = inspected.pdfDate;
          formPdfExtractionCacheRef.current.set(file, {
            text: extractedText,
            denseText,
            metadataText,
            pdfDate,
          });
        } catch {
          extractedText = '';
        }
      }
      const parsedPayslip = parsePayslipDocumentText(extractedText, file.name, {
        denseText,
        metadataText,
        pdfDate,
        fallbackDate: file.lastModified ? new Date(file.lastModified) : null,
      });
      if (parsedPayslip.isPayslip || currentlyCedolino) {
        const resolvedHolder =
          parsedPayslip.holder ??
          parseCedolinoHolderFromRef(preservedInternalRef) ??
          opts?.preferredHolder ??
          null;
        const resolvedTitle =
          parsedPayslip.month && parsedPayslip.year
            ? formatCedolinoTitle({
                month: parsedPayslip.month,
                year: parsedPayslip.year,
                specialTag: parsedPayslip.specialTag,
                holder: resolvedHolder,
              })
            : applyCedolinoHolderToTitle(parsedPayslip.title, resolvedHolder);
        const holderLabel = formatCedolinoHolderLabel(resolvedHolder);
        setPreservedInternalRef(buildRecurringDocumentRef('cedolino', resolvedHolder));
        setCategory('Identità & Fisco');
        if (parsedPayslip.isPayslip || !title.trim() || /^cedolino\b/i.test(title.trim())) {
          setTitle(resolvedTitle);
        }
        const holderConfiguredProvider = resolvedHolder
          ? cedolinoHolderConfigs[resolvedHolder].provider
          : undefined;
        if (parsedPayslip.provider && parsedPayslip.provider !== 'Datore di Lavoro') {
          setProvider(parsedPayslip.provider);
        } else if (
          holderConfiguredProvider &&
          holderConfiguredProvider !== 'Datore di Lavoro'
        ) {
          setProvider(holderConfiguredProvider);
        } else if (!provider.trim() || provider.trim() === 'Casa') {
          setProvider('Datore di Lavoro');
        }
        if (parsedPayslip.issueDate) {
          setIssueDate(parsedPayslip.issueDate);
        }
        setExpiryDate('');
        setReferenceCode('');
        setLinkedResearchId('');
        setProductPickerOpen(false);
        setProductPickerQuery('');
        setLinkSectionOpen(false);
        setDocEncrypted(true);
        setDocEncryptedManual(false);
        setStatusNotice(
          parsedPayslip.month && parsedPayslip.year
            ? `Cedolino${holderLabel ? ` di ${holderLabel}` : ''} riconosciuto (${resolvedTitle}): cifratura E2EE attiva e posizionamento automatico in Periodici → Cedolini (${parsedPayslip.year} · ${ITALIAN_MONTHS[parsedPayslip.month - 1]}).`
            : `Cedolino${holderLabel ? ` di ${holderLabel}` : ''} riconosciuto: cifratura E2EE attivata automaticamente.`
        );
        return;
      }

      if (!linkedResearchId) {
        const localSensitiveCls = classifySensitiveDocumentLocally({
          fileName: file.name,
          textContent: extractedText,
          denseText,
          metadataText,
          pdfDate,
          fallbackDate: file.lastModified ? new Date(file.lastModified) : null,
        });
        if (
          localSensitiveCls?.referenceCode &&
          isOfficialCareerDocument({
            referenceCode: localSensitiveCls.referenceCode,
            title: localSensitiveCls.title,
            fileName: file.name,
            provider: localSensitiveCls.provider,
          })
        ) {
          setPreservedInternalRef(localSensitiveCls.referenceCode);
          setCategory('Identità & Fisco');
          const looksDefaultTitle =
            !title.trim() ||
            /^(?:documento|pdf|file|doc|scan|certificazione\s*unica\s*\(cu\)(?:\s*20\d{2})?|estratto\s*conto(?:\s*contributivo)?\s*inps|simulazione\s*pensione|prospetto\s*fondo\s*pensione|modello\s*730(?:\s*20\d{2})?)$/i.test(
              title.trim()
            );
          if (looksDefaultTitle) {
            setTitle(localSensitiveCls.title);
          }
          const looksDefaultProvider =
            !provider.trim() ||
            /^(?:casa|archivio\s*casa|datore\s*di\s*lavoro(?:\s*\/\s*ad?e)?|agenzia(?:\s*delle)?\s*entrate|inps|fondo\s*pensione)$/i.test(
              provider.trim()
            );
          if (looksDefaultProvider) {
            setProvider(localSensitiveCls.provider);
          }
          const todayItDefault = new Date().toLocaleDateString('it-IT');
          if (
            localSensitiveCls.issueDate &&
            (!issueDate.trim() || issueDate.trim() === todayItDefault)
          ) {
            setIssueDate(localSensitiveCls.issueDate);
          }
          setExpiryDate('');
          setReferenceCode('');
          setProductPickerOpen(false);
          setProductPickerQuery('');
          setLinkSectionOpen(false);
          setDocEncrypted(true);
          setDocEncryptedManual(false);
          setStatusNotice(
            `${localSensitiveCls.title} riconosciuto automaticamente: cifratura E2EE attiva e sincronizzazione verso Lavoro.`
          );
          return;
        }
      }
    } else if (currentlyCedolino) {
      const resolvedHolder =
        parseCedolinoHolderFromRef(preservedInternalRef) ?? opts?.preferredHolder ?? null;
      setPreservedInternalRef(buildRecurringDocumentRef('cedolino', resolvedHolder));
      if (resolvedHolder) {
        setTitle((prev) => applyCedolinoHolderToTitle(prev || 'Cedolino', resolvedHolder));
      }
      setExpiryDate('');
      setLinkedResearchId('');
      setProductPickerOpen(false);
      setDocEncrypted(true);
      setDocEncryptedManual(false);
      return;
    }

    const shouldAutoTrim =
      isPdf &&
      !currentlyCedolino &&
      (Boolean(linkedResearchId && (linkedDocType === 'manuale' || linkedDocType === 'altro')) ||
        category === 'Manuali & Istruzioni' ||
        /(?:manual|istruzion|guida|libretto|uso|manutenzione|montagg|user\s*guide)/i.test(
          `${title} ${file.name}`
        ));
    if (!shouldAutoTrim) {
      return;
    }

    const preTrim = await autoTrimMultilingualManualPdf(file);
    if (preTrim.trimmed && preTrim.extract) {
      setPendingFile(preTrim.file);
      const trimNote = `Solo IT (pag. ${preTrim.extract.rangeText})`;
      setNotes((prev) => (prev.trim() ? prev : trimNote));
      setStatusNotice(
        `Manuale multilingua impostato automaticamente in versione italiana (pag. ${preTrim.extract.rangeText}: ${formatFileSize(
          preTrim.extract.originalSize
        )} → ${formatFileSize(preTrim.extract.newSize)}).`
      );
    }
  }

  async function handleTogglePinned(doc: HomeDocumentRecord) {
    if (readOnly) return;
    const nextPinned = !doc.pinned;
    const { id: _ignoredId, ...rest } = doc;
    try {
      await onUpdateDocument(doc.id, {
        ...rest,
        pinned: nextPinned,
      });
    } catch (err) {
      setStatusNotice(err instanceof Error ? err.message : 'Errore nell’aggiornamento dei preferiti.');
    }
  }

  function isPdfDocumentCandidate(doc: HomeDocumentRecord, localFile?: VaultFileMeta): boolean {
    if (doc.fileMime === 'application/pdf' || localFile?.mimeType === 'application/pdf') return true;
    const names = [doc.fileName, localFile?.fileName, doc.cloudUrl].filter(Boolean).join(' ').toLowerCase();
    return /\.pdf(?:[?#]|$)/.test(names);
  }

  function openPdfTrimForDocument(doc: HomeDocumentRecord, fileKey?: string) {
    const localFile = fileKey ? vaultMeta[fileKey] : undefined;
    setTrimPdfModal({
      target: {
        title: doc.title,
        fileName: resolveDocumentDisplayFileName(
          localFile?.fileName,
          resolveDocumentDisplayFileName(doc.fileName, doc.title, `${doc.title}.pdf`),
          `${doc.title}.pdf`
        ),
        fileKey: fileKey || doc.attachmentKey,
        cloudUrl: doc.cloudUrl,
      },
      existingDoc: doc,
    });
  }

  async function handleSaveTrimmedDocument(result: PdfExtractResult) {
    if (!trimPdfModal) return;
    if (trimPdfModal.isPendingFormFile) {
      manuallyTrimmedFileRef.current = result.file;
      setPendingFile(result.file);
      setPendingFileMultilang(false);
      setStatusNotice(
        `File ridotto (pag. ${result.rangeText}: ${formatFileSize(
          result.originalSize
        )} → ${formatFileSize(result.newSize)}). Ora puoi salvare il documento.`
      );
      return;
    }

    const existingDoc = trimPdfModal.existingDoc;
    if (!existingDoc) return;

    const targetKey =
      existingDoc.attachmentKey ||
      `doc_${existingDoc.id}_${Date.now().toString(36).slice(-4)}`;
    const existingMeta = existingDoc.attachmentKey ? vaultMeta[existingDoc.attachmentKey] : undefined;
    const shouldEncryptTrimmed = Boolean(
      existingDoc.encrypted ||
        existingMeta?.encrypted ||
        isSensitiveDocumentCandidate({
          category: existingDoc.category,
          referenceCode: existingDoc.referenceCode,
          title: existingDoc.title,
          fileName: existingDoc.fileName,
          notes: existingDoc.notes,
          provider: existingDoc.provider,
        })
    );
    if (shouldEncryptTrimmed) {
      const ok = await ensureCanEncryptVaultFile(
        'Conferma una sola volta la tua chiave Vault precedente per cifrare il PDF ridotto e collegarla al tuo Account Google.'
      );
      if (!ok) {
        throw new Error('Operazione annullata: chiave Vault necessaria per salvare documenti protetti.');
      }
    }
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
        ...(shouldEncryptTrimmed ? { encrypt: true } : {}),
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
    await onUpdateDocument(existingDoc.id, {
      ...rest,
      attachmentKey: stored.key,
      fileName: stored.fileName,
      fileMime: stored.mimeType || 'application/pdf',
      fileSize: stored.size,
      encrypted: shouldEncryptTrimmed || Boolean(stored.encrypted) || undefined,
      notes: nextNotes.slice(0, 180),
    });
    await reloadVaultMeta();
    setStatusNotice(
      `PDF "${existingDoc.title}" ridotto a solo Italiano (pag. ${result.rangeText}): ${formatFileSize(
        result.originalSize
      )} → ${formatFileSize(result.newSize)}.`
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    setStatusNotice(null);
    try {
      let attachmentKey: string | undefined =
        editingDoc?.attachmentKey ||
        `doc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      let fileName = editingDoc?.fileName;
      let fileMime = editingDoc?.fileMime;
      let fileSize = editingDoc?.fileSize;

      let cloudInfo = '';
      let extractedCarPdfText = '';
      let extractedDensePdfText = '';
      let extractedMetadataPdfText = '';
      let extractedPdfDate: Date | null = null;
      let pendingPdfBytes: Uint8Array | null = null;
      let extractedCarAiData: ParsedCarStructuredData | undefined;
      const isPendingPdf = Boolean(
        pendingFile &&
          (pendingFile.type === 'application/pdf' || /\.pdf$/i.test(pendingFile.name))
      );

      if (pendingFile && isPendingPdf) {
        const cached = formPdfExtractionCacheRef.current.get(pendingFile);
        if (cached) {
          extractedCarPdfText = cached.text.trim();
          extractedDensePdfText = cached.denseText.trim();
          extractedMetadataPdfText = cached.metadataText.trim();
          extractedPdfDate = cached.pdfDate;
        } else {
          try {
            pendingPdfBytes = new Uint8Array(await pendingFile.arrayBuffer());
            const inspected = await extractPdfTextAndMetadataFromBytes(pendingPdfBytes, 12);
            extractedCarPdfText = inspected.text.trim();
            extractedDensePdfText = inspected.denseText.trim();
            extractedMetadataPdfText = inspected.metadataText.trim();
            extractedPdfDate = inspected.pdfDate;
            formPdfExtractionCacheRef.current.set(pendingFile, {
              text: inspected.text,
              denseText: inspected.denseText,
              metadataText: inspected.metadataText,
              pdfDate: inspected.pdfDate,
            });
          } catch {
            extractedCarPdfText = '';
            extractedDensePdfText = '';
          }
        }
      }

      const isCarCandidateForUpload =
        category === 'Auto & Veicoli' ||
        category === 'Assicurazioni' ||
        isCarLinkedDocument({ title, category, provider, referenceCode, notes }, carPlate) ||
        /(?:libretto|circolazione|documento\s*unico|revisione|collaudo|bollo|targa|assicuraz|polizza|gpl)/i.test(
          `${title} ${pendingFile?.name || ''} ${notes}`
        );

      const parsedPendingPayslip =
        !linkedResearchId && pendingFile && isPendingPdf && (extractedCarPdfText || extractedDensePdfText)
          ? parsePayslipDocumentText(extractedCarPdfText, pendingFile.name, {
              denseText: extractedDensePdfText,
              metadataText: extractedMetadataPdfText,
              pdfDate: extractedPdfDate,
              fallbackDate: pendingFile.lastModified ? new Date(pendingFile.lastModified) : null,
            })
          : null;

      const detectedSensitiveCls =
        !linkedResearchId &&
        !isCarCandidateForUpload &&
        pendingFile &&
        isPendingPdf &&
        !parsedPendingPayslip?.isPayslip &&
        (extractedCarPdfText || extractedDensePdfText)
          ? classifySensitiveDocumentLocally({
              fileName: pendingFile.name,
              textContent: extractedCarPdfText,
              denseText: extractedDensePdfText,
              metadataText: extractedMetadataPdfText,
              pdfDate: extractedPdfDate,
              fallbackDate: pendingFile.lastModified ? new Date(pendingFile.lastModified) : null,
            })
          : null;

      const isCedolinoSubmit =
        parseRecurringDocumentRef(preservedInternalRef) === 'cedolino' ||
        isCedolinoDocument({
          referenceCode: preservedInternalRef || referenceCode,
          title,
          fileName: pendingFile?.name || editingDoc?.fileName,
          notes,
          provider,
        }) ||
        Boolean(!linkedResearchId && parsedPendingPayslip?.isPayslip);

      const detectedOfficialCareerRef =
        detectedSensitiveCls?.referenceCode &&
        isOfficialCareerDocument({
          referenceCode: detectedSensitiveCls.referenceCode,
          title: detectedSensitiveCls.title,
          fileName: pendingFile?.name,
          provider: detectedSensitiveCls.provider,
        })
          ? detectedSensitiveCls.referenceCode
          : undefined;

      const isOfficialCareerSubmit =
        !isCedolinoSubmit &&
        (category === 'Identità & Fisco' ||
          Boolean(detectedOfficialCareerRef) ||
          isOfficialCareerDocument({
            referenceCode: preservedInternalRef || referenceCode,
            title,
            fileName: pendingFile?.name || editingDoc?.fileName,
            notes,
            provider,
          }));

      const isSensitiveUpload =
        isCedolinoSubmit ||
        isOfficialCareerSubmit ||
        docEncrypted ||
        Boolean(detectedSensitiveCls) ||
        isSensitiveDocumentCandidate({
          category,
          referenceCode: preservedInternalRef || referenceCode,
          title,
          fileName: pendingFile?.name || editingDoc?.fileName,
          notes,
          provider,
          textContent: extractedCarPdfText,
        });
      const shouldEncryptAttachment = Boolean(
        pendingFile && (docEncrypted || isCedolinoSubmit || isOfficialCareerSubmit)
      );

      if (pendingFile) {
        if (shouldEncryptAttachment) {
          const unlockedOk = await ensureCanEncryptVaultFile(
            'Conferma una sola volta la tua chiave Vault precedente per cifrare questo documento e collegarla al tuo Account Google.'
          );
          if (!unlockedOk) {
            setStatusNotice('Salvataggio annullato.');
            return;
          }
        }

        let effectivePendingFile = pendingFile;
        const isPdf = isPendingPdf;
        const isImage = pendingFile.type.startsWith('image/');
        let scannedCarImageBase64 = '';
        if (isPdf && isCarCandidateForUpload && !isCedolinoSubmit && extractedCarPdfText.length < 60 && !isSensitiveUpload) {
          try {
            const bytes = pendingPdfBytes || new Uint8Array(await pendingFile.arrayBuffer());
            scannedCarImageBase64 = (await renderPdfPagesToJpegDataUrl(bytes, 2)) || '';
          } catch {
            scannedCarImageBase64 = '';
          }
        } else if (isImage && isCarCandidateForUpload && !isSensitiveUpload) {
          try {
            scannedCarImageBase64 = await readFileAsDataUrl(pendingFile);
          } catch {
            scannedCarImageBase64 = '';
          }
        }

        if (isCarCandidateForUpload && scannedCarImageBase64 && !isSensitiveUpload) {
          const classifyApiUrl = resolveApiUrl('/api/documents/classify');
          const idToken = await auth.currentUser?.getIdToken().catch(() => '');
          if (classifyApiUrl && idToken) {
            try {
              const clsResp = await fetch(classifyApiUrl, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${idToken}`,
                },
                body: JSON.stringify({
                  fileName: pendingFile.name,
                  mimeType: pendingFile.type || (isPdf ? 'application/pdf' : 'image/jpeg'),
                  textContent: extractedCarPdfText.slice(0, 18_000),
                  imageBase64: scannedCarImageBase64,
                }),
              });
              if (clsResp.ok) {
                const clsJson = (await clsResp.json()) as ClassifyApiResponse;
                extractedCarAiData = clsJson.carData;
              }
            } catch {
              // Fallback to local parser below
            }
          }
        }

        const isManuallyCustomized = manuallyTrimmedFileRef.current === pendingFile;
        if (
          isPdf &&
          !isCedolinoSubmit &&
          !isManuallyCustomized &&
          (Boolean(linkedResearchId && (linkedDocType === 'manuale' || linkedDocType === 'altro')) ||
            category === 'Manuali & Istruzioni' ||
            /(?:manual|istruzion|guida|libretto\s+(?:di\s+)?uso|uso\s+e\s+manutenzione|montagg|user\s*guide)/i.test(
              `${title} ${pendingFile.name}`
            ))
        ) {
          const trimmed = await autoTrimMultilingualManualPdf(pendingFile);
          if (trimmed.trimmed && trimmed.extract) {
            effectivePendingFile = trimmed.file;
          }
        }
        const stored = await saveVaultFile(
          attachmentKey,
          effectivePendingFile,
          effectivePendingFile.name,
          effectivePendingFile.type,
          undefined,
          localOnlySave || shouldEncryptAttachment
            ? {
                ...(localOnlySave ? { storageMode: 'local' as const } : {}),
                ...(shouldEncryptAttachment ? { encrypt: true } : {}),
              }
            : undefined
        );
        if (!localOnlySave && !stored.cloudSynced) {
          throw new Error(
            'Il file allegato non è stato salvato sul cloud. Nessuna modifica salvata.'
          );
        }
        fileName = stored.fileName;
        fileMime = stored.mimeType || 'application/octet-stream';
        fileSize = stored.size;
        const encBadgeText = shouldEncryptAttachment ? ' protetto con cifratura E2EE AES-256' : '';
        if (localOnlySave) {
          cloudInfo = ` File${encBadgeText} salvato SOLO in locale su questo dispositivo (0 operazioni Firestore).`;
        } else if (stored.storageBackend === 's3') {
          cloudInfo = ` File${encBadgeText} salvato su ${vaultStorageStatus?.providerLabel || 'Backblaze B2'} (0 MB su Firestore).`;
        } else {
          cloudInfo = isFirestoreQuotaExceededActive()
            ? ` File${encBadgeText} salvato in locale per quota Firestore esaurita (invio automatico al ripristino).`
            : ` File${encBadgeText} salvato e compresso sul cloud (scaricabile da ogni dispositivo).`;
        }
      } else if (removeCurrentAttachment && editingDoc) {
        if (editingDoc.attachmentKey) {
          await deleteVaultFile(editingDoc.attachmentKey);
        }
        attachmentKey = undefined;
        fileName = undefined;
        fileMime = undefined;
        fileSize = undefined;
      }

      const linkedProductObj =
        !isCedolinoSubmit && linkedResearchId
          ? researchesMap.get(linkedResearchId)
          : undefined;
      const cleanManualRef = /^(RES|AUTO|ART|REC|SEC):/i.test(referenceCode.trim())
        ? ''
        : referenceCode.trim().slice(0, 80);
      const cedolinoHolderForSubmit = isCedolinoSubmit
        ? parseCedolinoHolderFromRef(preservedInternalRef) ??
          parsedPendingPayslip?.holder ??
          getCedolinoHolder({
            referenceCode: preservedInternalRef || referenceCode,
            title,
            fileName: pendingFile?.name || editingDoc?.fileName,
            notes,
            provider,
          })
        : null;
      const effectiveReferenceCode = isCedolinoSubmit
        ? buildRecurringDocumentRef('cedolino', cedolinoHolderForSubmit)
        : linkedResearchId
          ? buildResearchDocumentRef(linkedResearchId, linkedDocType)
          : sectionOverride !== 'auto'
            ? buildManualSectionRef(sectionOverride)
            : cleanManualRef || preservedInternalRef || detectedOfficialCareerRef || undefined;
      let effectiveProviderInput = provider.trim();
      let effectiveIssueDate = issueDate.trim().slice(0, 20) || undefined;
      let effectiveExpiryDate = isCedolinoSubmit
        ? undefined
        : expiryDate.trim().slice(0, 20) || undefined;
      let parsedCarDataForSync: ParsedCarStructuredData | undefined = extractedCarAiData;
      let extractedCarSummaryList: string[] = [];

      if (
        !isCedolinoSubmit &&
        (category === 'Auto & Veicoli' ||
          category === 'Assicurazioni' ||
          extractedCarAiData ||
          isCarLinkedDocument(
            { title, category, provider: effectiveProviderInput, referenceCode: effectiveReferenceCode, notes },
            carPlate
          ))
      ) {
        const hintText = [extractedCarPdfText, title, notes].filter(Boolean).join('\n');
        const inferredSlot = inferCarDocumentSlot(fileName || title, hintText, 'altro');
        const parsedCar = parseCarDocumentText(
          hintText,
          fileName || title,
          inferredSlot,
          extractedCarAiData
        );
        parsedCarDataForSync = parsedCar.carData;
        extractedCarSummaryList = parsedCar.extractedSummary;
        if (!effectiveIssueDate && parsedCar.issueDate) {
          effectiveIssueDate = parsedCar.issueDate.slice(0, 20);
        }
        if (!effectiveExpiryDate && parsedCar.expiryDate) {
          effectiveExpiryDate = parsedCar.expiryDate.slice(0, 20);
        }
        if (!effectiveProviderInput && parsedCar.provider) {
          effectiveProviderInput = parsedCar.provider;
        }
      }

      const effectiveProvider = (
        effectiveProviderInput ||
        linkedProductObj?.brand ||
        (isCedolinoSubmit
          ? parsedPendingPayslip?.provider || 'Datore di Lavoro'
          : detectedOfficialCareerRef
            ? detectedSensitiveCls?.provider || 'Archivio Casa'
            : linkedResearchId
              ? 'Prodotti'
              : 'Casa')
      ).slice(0, 80);

      const effectiveCategory: HomeDocumentCategory =
        isCedolinoSubmit || Boolean(detectedOfficialCareerRef) ? 'Identità & Fisco' : category;

      const payload: Omit<HomeDocumentRecord, 'id'> = {
        title: title.trim().slice(0, 80),
        category: effectiveCategory,
        provider: effectiveProvider,
        referenceCode: effectiveReferenceCode,
        issueDate: effectiveIssueDate,
        expiryDate: effectiveExpiryDate,
        cloudUrl: isCedolinoSubmit ? undefined : cloudUrl.trim() || undefined,
        fileName,
        fileMime,
        fileSize,
        attachmentKey,
        pinned,
        notes: notes.trim() || undefined,
        linkedReminderId: isCedolinoSubmit ? undefined : linkedReminderId.trim() || undefined,
        encrypted:
          Boolean(
            attachmentKey &&
              (isCedolinoSubmit ||
                shouldEncryptAttachment ||
                (!pendingFile && !removeCurrentAttachment && (docEncrypted || editingDoc?.encrypted)))
          ) || undefined,
      };

      const isCarSynced = Boolean(parsedCarDataForSync) || isCarLinkedDocument(payload, carPlate);
      const carDetailPreview =
        extractedCarSummaryList.length > 0
          ? ` Dati estratti: ${extractedCarSummaryList.slice(0, 4).join(', ')}.`
          : '';
      const explicitRemTitle = payload.linkedReminderId
        ? reminders.find((r) => r.id === payload.linkedReminderId)?.title
        : undefined;
      const syncSuffix =
        isCarSynced && (payload.expiryDate || parsedCarDataForSync?.revisioneExpiry || parsedCarDataForSync?.lpgTankExpiry)
          ? ` Sincronizzato automaticamente con Macchina e Promemoria.${carDetailPreview}`
          : isCarSynced
            ? ` Sincronizzato automaticamente con Macchina.${carDetailPreview}`
            : explicitRemTitle
              ? ` Collegato al promemoria "${explicitRemTitle}".`
              : payload.expiryDate
                ? ' Scadenza sincronizzata con Promemoria.'
                : '';

      const docActionOptions =
        extractedCarPdfText || extractedDensePdfText || parsedCarDataForSync || editingDoc
          ? {
              ...(extractedCarPdfText ? { extractedText: extractedCarPdfText } : {}),
              ...(extractedDensePdfText ? { denseText: extractedDensePdfText } : {}),
              ...(parsedCarDataForSync ? { carData: parsedCarDataForSync } : {}),
              ...(editingDoc ? { explicitReminderLinkChange: true } : {}),
            }
          : undefined;

      if (editingDoc) {
        if (
          removeCurrentAttachment &&
          !pendingFile &&
          !(payload.cloudUrl?.trim()) &&
          parseResearchDocumentRef(payload.referenceCode)
        ) {
          await onDeleteDocument(editingDoc.id);
          setStatusNotice(
            isFirestoreQuotaExceededActive()
              ? `Quota Firestore esaurita: allegato "${payload.title}" rimosso in locale dal prodotto (sincronizzazione al ripristino).`
              : `Allegato "${payload.title}" rimosso definitivamente dal prodotto.`
          );
        } else {
          await onUpdateDocument(editingDoc.id, payload, docActionOptions);
          const updatedOrigin = resolveDocumentOrigin({ id: editingDoc.id, ...payload });
          setStatusNotice(
            isFirestoreQuotaExceededActive() && !cloudInfo
              ? `Quota Firestore esaurita: "${payload.title}" aggiornato in locale (invio automatico al ripristino).`
              : `Documento "${payload.title}" aggiornato in ${updatedOrigin.label}.${cloudInfo}${syncSuffix}`
          );
          setSmartImportResults([
            {
              fileName: payload.fileName || payload.title,
              destination: `${updatedOrigin.label} · ${payload.category}`,
              detail: `${payload.title}${cloudInfo ? ' · Cloud ok' : ''}`,
              status: 'ok',
              originFilter: updatedOrigin.key,
              searchHint: payload.title,
            },
          ]);
        }
      } else {
        await onAddDocument(payload, docActionOptions);
        const savedOrigin = resolveDocumentOrigin({ id: 'tmp', ...payload });
        setStatusNotice(
          isFirestoreQuotaExceededActive() && !cloudInfo
            ? `Quota Firestore esaurita: "${payload.title}" salvato in locale (invio automatico al ripristino).`
            : `Documento "${payload.title}" salvato in ${savedOrigin.label}.${cloudInfo}${syncSuffix}`
        );
        setSmartImportResults([
          {
            fileName: payload.fileName || payload.title,
            destination: `${savedOrigin.label} · ${payload.category}`,
            detail: `${payload.title}${cloudInfo ? ' · Cloud ok' : ''}`,
            status: 'ok',
            originFilter: savedOrigin.key,
            searchHint: payload.title,
          },
        ]);
      }

      await reloadVaultMeta();
      setShowForm(false);
      resetForm();
    } catch (err) {
      setStatusNotice(err instanceof Error ? err.message : 'Errore nel salvataggio del documento.');
    } finally {
      setSaving(false);
    }
  }

  async function handleOpenAttachment(
    attachmentKey?: string,
    cloudUrlValue?: string,
    fallbackName?: string
  ) {
    const busyId = attachmentKey || cloudUrlValue || fallbackName || 'opening';
    setOpeningAttachmentKey(busyId);
    setStatusNotice(null);
    try {
      const opened = await openVaultFileInNewTab(attachmentKey, cloudUrlValue, fallbackName);
      if (!opened) {
        setStatusNotice(
          attachmentKey && isFirestoreQuotaExceededActive()
            ? 'Allegato non ancora presente nella cache locale di questo dispositivo e quota lettura Firebase esaurita: usa "Scarica offline" quando la quota si resetta.'
            : 'Allegato originale non disponibile in archivio: usa Scarica per generare il riepilogo HTML.'
        );
      }
    } catch (err) {
      setStatusNotice(
        err instanceof Error ? err.message : 'Impossibile aprire il file in una nuova scheda.'
      );
    } finally {
      setOpeningAttachmentKey(null);
    }
  }

  function openDocumentPreview(row: UnifiedDocumentRow) {
    const { doc, fileKey, sharePayload } = row;
    setPreviewTarget({
      title: doc.title,
      subtitle: `${doc.provider} · ${doc.category}`,
      attachmentKey: readOnly ? undefined : fileKey,
      cloudUrl: doc.cloudUrl,
      fileName: resolveDocumentDisplayFileName(doc.fileName, doc.title),
      mimeType: doc.fileMime,
      sharePayload,
      readOnly,
      isPayslip: isCedolinoDocument({
        title: doc.title,
        provider: doc.provider,
        referenceCode: doc.referenceCode,
        fileName: doc.fileName,
        notes: doc.notes,
      }),
      documentKind:
        getOfficialCareerDocKind({
          title: doc.title,
          provider: doc.provider,
          referenceCode: doc.referenceCode,
          fileName: doc.fileName,
          notes: doc.notes,
        }) === 'cu_cud'
          ? 'cu_cud'
          : undefined,
    });
  }

  function openBillPreview(bill: UnifiedBillShareItem) {
    const localFile = bill.fileKey ? vaultMeta[bill.fileKey] : undefined;
    setPreviewTarget({
      title: bill.displayTitle,
      subtitle: bill.subtitleParts.join(' · ') || `${bill.supplier} · #${bill.number}`,
      attachmentKey: readOnly ? undefined : bill.fileKey,
      fileName: localFile?.fileName || `${bill.label}-${bill.number}.pdf`,
      mimeType: localFile?.mimeType || 'application/pdf',
      sharePayload: bill.payload,
      readOnly,
    });
  }

  async function handleDownloadItem(payload: ShareableItemPayload, busyKey?: string) {
    const key = busyKey || payload.attachmentKey || payload.fallbackFileName;
    const prewarmed =
      !readOnly &&
      payload.attachmentKey &&
      prewarmedDownloadRef.current?.key === payload.attachmentKey
        ? prewarmedDownloadRef.current
        : null;
    if (prewarmed) {
      setDownloadingKey(key);
      setStatusNotice(null);
      try {
        await triggerFileDownload(
          prewarmed.blob,
          prewarmed.fileName || payload.fallbackFileName,
          { isEncrypted: prewarmed.encrypted }
        );
      } catch (err) {
        setStatusNotice(
          err instanceof Error ? err.message : 'Impossibile scaricare il file.'
        );
      } finally {
        setDownloadingKey((prev) => (prev === key ? null : prev));
      }
      return;
    }

    setDownloadingKey(key);
    setStatusNotice(null);
    const effectivePayload = readOnly ? { ...payload, attachmentKey: undefined } : payload;
    try {
      await downloadShareableItem(effectivePayload);
    } catch (err) {
      setStatusNotice(
        err instanceof Error ? err.message : 'Impossibile scaricare il file.'
      );
    } finally {
      setDownloadingKey((prev) => (prev === key ? null : prev));
    }
  }

  function toggleSelectedItemKey(key: string) {
    setSelectedItemKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  }

  async function handleRepairWaterPeriodsFromDocs() {
    if (readOnly || !onUpdateWaterBill) {
      if (readOnly && onSignIn) {
        onSignIn();
      } else {
        setStatusNotice('Accedi con il tuo account per analizzare i PDF e aggiornare i periodi.');
      }
      return;
    }
    if (repairingWaterPeriods || waterBills.length === 0) return;
    setRepairingWaterPeriods(true);
    setStatusNotice(null);
    try {
      const summary = await repairWaterBillsFromVault({
        bills: waterBills,
        onUpdateWaterBill,
        forceAll: true,
        ownerUid: ownerUid || auth.currentUser?.uid,
      });
      await reloadVaultMeta();
      if (summary.updatedCount > 0) {
        setStatusNotice(
          `Analisi completata su ${summary.inspectedCount} PDF: aggiornati ${summary.updatedCount} periodi acqua.`
        );
      } else if (summary.inspectedCount > 0) {
        setStatusNotice(
          `Controllati ${summary.inspectedCount} PDF acqua: tutti i periodi sono già aggiornati.`
        );
      } else {
        setStatusNotice('Nessun PDF acqua trovato nell’archivio da analizzare.');
      }
    } catch (err) {
      setStatusNotice(err instanceof Error ? err.message : 'Errore durante l’analisi dei PDF acqua.');
    } finally {
      setRepairingWaterPeriods(false);
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    setStatusNotice(null);
    try {
      if (pendingDelete.type === 'document') {
        const target = pendingDelete.doc;
        await onDeleteDocument(target.id);
        setStatusNotice(
          isFirestoreQuotaExceededActive()
            ? `Quota Firestore esaurita: "${target.title}" rimosso in locale (sincronizzazione eliminazione al ripristino).`
            : `Documento "${target.title}" eliminato definitivamente.`
        );
      } else {
        const item = pendingDelete.item;
        if (item.kind === 'luce' && item.electricityBill && onDeleteElectricityBill) {
          await onDeleteElectricityBill(item.electricityBill);
          setStatusNotice(
            `Bolletta Luce #${item.number} (${item.period}) rimossa da Bollette e Documenti.`
          );
        } else if (item.kind === 'acqua' && item.waterBill && onDeleteWaterBill) {
          await onDeleteWaterBill(item.waterBill);
          setStatusNotice(
            `Bolletta Acqua #${item.number} (${item.period}) rimossa da Bollette e Documenti.`
          );
        } else if (item.kind === 'tari' && item.tariBill && onDeleteTariBill) {
          if (item.fileKey) await deleteVaultFile(item.fileKey);
          await onDeleteTariBill(item.tariBill.id);
          setStatusNotice(
            `Avviso TARI #${item.number} (${item.period}) rimosso da Bollette e Documenti.`
          );
        } else if (item.kind === 'gse' && item.gsePayment && onDeleteGsePayment) {
          if (item.fileKey) await deleteVaultFile(item.fileKey);
          await onDeleteGsePayment(item.gsePayment.id);
          setStatusNotice(`Bonifico GSE "${item.period}" rimosso da Bollette e Documenti.`);
        } else if (item.fileKey) {
          await deleteVaultFile(item.fileKey);
          setStatusNotice(`Allegato "${item.period}" rimosso dall'archivio.`);
        }
      }
      setPendingDelete(null);
      await reloadVaultMeta();
    } catch (err) {
      setStatusNotice(err instanceof Error ? err.message : 'Errore durante l’eliminazione.');
    } finally {
      setDeleting(false);
    }
  }

  async function handleAttachFileToBill(files: FileList | null) {
    if (!files || files.length === 0 || !attachingBillKey) return;
    const file = files[0];
    try {
      const stored = await saveVaultFile(attachingBillKey, file, file.name, file.type);
      if (!stored.cloudSynced) {
        throw new Error(`Il file "${file.name}" non è stato salvato su cloud.`);
      }
      setStatusNotice(
        isFirestoreQuotaExceededActive()
          ? `Quota Firestore esaurita: file "${file.name}" salvato in locale (invio automatico al ripristino).`
          : `File "${file.name}" salvato (${stored.storageBackend === 's3' ? vaultStorageStatus?.providerLabel || 'Backblaze B2' : 'Cloud'}): disponibile in Bollette e Documenti.`
      );
      await reloadVaultMeta();
    } catch (err) {
      setStatusNotice(err instanceof Error ? err.message : 'Errore durante il caricamento del file.');
    } finally {
      setAttachingBillKey(null);
      if (billAttachInputRef.current) billAttachInputRef.current.value = '';
    }
  }

  function isStrongLocalBillMatch(draft: ImportedBillDraft, rawText: string, fileName: string): boolean {
    if (draft.confidence !== 'alta') return false;
    const lowerText = rawText.toLowerCase();
    const lowerName = fileName.toLowerCase();
    if (draft.kind === 'luce') {
      if (isOctopusContractRecord(draft.data)) return false;
      return Boolean(
        draft.data.invoiceNumber.trim() &&
          draft.data.kwh > 0 &&
          draft.data.totalPaid > 0 &&
          (lowerText.includes('energia') ||
            lowerText.includes('bolletta') ||
            lowerText.includes('fattura') ||
            lowerText.includes('kwh') ||
            lowerText.includes('pod') ||
            lowerName.includes('bolletta') ||
            lowerName.includes('luce'))
      );
    }
    if (draft.kind === 'acqua') {
      return Boolean(
        draft.data.invoiceNumber.trim() &&
          draft.data.cubicMeters > 0 &&
          draft.data.totalPaid > 0
      );
    }
    return Boolean(
      draft.data.noticeNumber.trim() &&
        draft.data.totalPaid > 0 &&
        (lowerText.includes('tari') ||
          lowerText.includes('rifiuti') ||
          lowerName.includes('tari'))
    );
  }

  async function saveClassifiedBill(
    kind: 'luce' | 'acqua' | 'tari',
    file: File,
    extractedText: string,
    classification: ClassifyApiResponse | null,
    seenBillKeys: Set<string>
  ): Promise<{ saved: boolean; duplicate?: boolean; label: string; detail: string }> {
    const parsedDraft = parseBillText(extractedText, file.name, kind)[0];
    const aiBill = classification?.bill;
    const sourceFileFingerprint = await fingerprintBillFile(file);
    const fallbackYear =
      Number(aiBill?.year) > 2000 ? Number(aiBill?.year) : new Date().getFullYear();
    const aiIdentifierClean = aiBill?.invoiceOrNoticeNumber?.trim() || '';
    const validAiIdentifier = isValidBillIdentifierToken(aiIdentifierClean)
      ? aiIdentifierClean
      : '';
    const syntheticSuffix =
      sourceFileFingerprint?.slice(0, 8) || Date.now().toString(36).slice(-6);

    if (kind === 'luce') {
      const baseData: BillRecord = parsedDraft && parsedDraft.kind === 'luce'
        ? { ...parsedDraft.data }
        : {
            invoiceNumber: (validAiIdentifier || `LUCE_${fallbackYear}_${syntheticSuffix}`).slice(0, 40),
            issueDate: (aiBill?.issueDate || classification?.issueDate || new Date().toLocaleDateString('it-IT')).slice(0, 20),
            sortKey: `${fallbackYear}-01`,
            year: fallbackYear,
            period: (aiBill?.period || classification?.title || file.name.replace(/\.[^.]+$/, '')).slice(0, 80),
            supplier: (aiBill?.supplier || classification?.provider || 'Fornitore Luce').slice(0, 80),
            offerName: (aiBill?.offerName || 'Importata Auto').slice(0, 80),
            kwh: Number(aiBill?.kwh) > 0 ? Math.round(Number(aiBill?.kwh)) : 0,
            punText: '—',
            variableCostPerKwh: 0.16,
            canoneTv: Number(aiBill?.canoneTv) >= 0 ? Number(aiBill?.canoneTv) : 0,
            electricityOnly: 0,
            totalPaid: Number(aiBill?.totalPaid) > 0 ? Number(aiBill?.totalPaid) : 0,
            note: `Importata automaticamente da Documenti (${file.name})`.slice(0, 240),
          };

      if (aiBill) {
        if (baseData.totalPaid <= 0 && Number(aiBill.totalPaid) > 0) baseData.totalPaid = Number(aiBill.totalPaid);
        if (baseData.kwh <= 0 && Number(aiBill.kwh) > 0) baseData.kwh = Math.round(Number(aiBill.kwh));
        if (!baseData.supplier && aiBill.supplier) baseData.supplier = aiBill.supplier.slice(0, 80);
        if (validAiIdentifier && /^IMP_|^LUCE_/i.test(baseData.invoiceNumber)) {
          baseData.invoiceNumber = validAiIdentifier.slice(0, 40);
        }
        if (aiBill.period && /^Bolletta \d{4}$/i.test(baseData.period)) {
          baseData.period = aiBill.period.slice(0, 80);
        }
      }
      baseData.electricityOnly = Math.max(
        0,
        Math.round((baseData.totalPaid - baseData.canoneTv) * 100) / 100
      );
      if (baseData.kwh > 0 && baseData.electricityOnly > 0) {
        baseData.variableCostPerKwh =
          Math.round((baseData.electricityOnly / baseData.kwh) * 1000) / 1000;
      }

      const keys = getBillImportIdentityKeys({
        kind: 'luce',
        data: baseData,
        sourceFileFingerprint,
      });
      if (keys.some((k) => seenBillKeys.has(k))) {
        return { saved: false, duplicate: true, label: 'Bollette Luce & Documenti', detail: `Fattura #${baseData.invoiceNumber} già presente.` };
      }
      if (!onAddElectricityBill || baseData.totalPaid <= 0) {
        return { saved: false, label: 'Documenti', detail: 'Importo luce non leggibile: salvata nei documenti.' };
      }
      try {
        await onAddElectricityBill(baseData, file);
      } catch (err) {
        if (err instanceof DuplicateBillError) {
          keys.forEach((k) => seenBillKeys.add(k));
          return { saved: false, duplicate: true, label: 'Bollette Luce & Documenti', detail: `Fattura #${baseData.invoiceNumber} già presente.` };
        }
        throw err;
      }
      keys.forEach((k) => seenBillKeys.add(k));
      return {
        saved: true,
        label: 'Bollette Luce + Documenti',
        detail: `${baseData.supplier} · ${baseData.period} (${baseData.totalPaid.toFixed(2).replace('.', ',')} €)`,
      };
    }

    if (kind === 'acqua') {
      const baseData: Omit<WaterBillRecord, 'id'> = parsedDraft && parsedDraft.kind === 'acqua'
        ? { ...parsedDraft.data }
        : {
            invoiceNumber: (validAiIdentifier || `H2O_${fallbackYear}_${syntheticSuffix}`).slice(0, 40),
            issueDate: (aiBill?.issueDate || classification?.issueDate || new Date().toLocaleDateString('it-IT')).slice(0, 20),
            year: fallbackYear,
            period: (aiBill?.period || classification?.title || file.name.replace(/\.[^.]+$/, '')).slice(0, 80),
            cubicMeters: Number(aiBill?.cubicMeters) >= 0 ? Number(aiBill?.cubicMeters) : 0,
            fixedCostEur: Number(aiBill?.fixedCostEur) >= 0 ? Number(aiBill?.fixedCostEur) : 0,
            totalPaid: Number(aiBill?.totalPaid) > 0 ? Number(aiBill?.totalPaid) : 0,
            note: `Importata automaticamente da Documenti (${file.name})`.slice(0, 240),
          };

      if (aiBill) {
        if (baseData.totalPaid <= 0 && Number(aiBill.totalPaid) > 0) baseData.totalPaid = Number(aiBill.totalPaid);
        if (baseData.cubicMeters <= 0 && Number(aiBill.cubicMeters) > 0) baseData.cubicMeters = Number(aiBill.cubicMeters);
        if (validAiIdentifier && /^H2O_/i.test(baseData.invoiceNumber)) {
          baseData.invoiceNumber = validAiIdentifier.slice(0, 40);
        }
      }

      const keys = getBillImportIdentityKeys({
        kind: 'acqua',
        data: baseData,
        sourceFileFingerprint,
      });
      if (keys.some((k) => seenBillKeys.has(k))) {
        return { saved: false, duplicate: true, label: 'Bollette Acqua & Documenti', detail: `Fattura #${baseData.invoiceNumber} già presente.` };
      }
      if (!onAddWaterBill || baseData.totalPaid <= 0) {
        return { saved: false, label: 'Documenti', detail: 'Importo acqua non leggibile: salvata nei documenti.' };
      }
      try {
        await onAddWaterBill(baseData, file);
      } catch (err) {
        if (err instanceof DuplicateBillError) {
          keys.forEach((k) => seenBillKeys.add(k));
          return { saved: false, duplicate: true, label: 'Bollette Acqua & Documenti', detail: `Fattura #${baseData.invoiceNumber} già presente.` };
        }
        throw err;
      }
      keys.forEach((k) => seenBillKeys.add(k));
      return {
        saved: true,
        label: 'Bollette Acqua + Documenti',
        detail: `${baseData.period} · ${baseData.cubicMeters} m³ (${baseData.totalPaid.toFixed(2).replace('.', ',')} €)`,
      };
    }

    const fallbackDueClean = (aiBill?.dueDate || classification?.expiryDate || '').replace(/\D/g, '');

    const baseData: Omit<TariBillRecord, 'id'> = parsedDraft && parsedDraft.kind === 'tari'
      ? { ...parsedDraft.data }
      : {
          noticeNumber: (
            validAiIdentifier ||
            `TARI_${fallbackYear}_${fallbackDueClean || 'ND'}_${syntheticSuffix}`
          ).slice(0, 50),
          issueDate: (aiBill?.issueDate || classification?.issueDate || new Date().toLocaleDateString('it-IT')).slice(0, 20),
          dueDate: (aiBill?.dueDate || classification?.expiryDate || new Date().toLocaleDateString('it-IT')).slice(0, 20),
          year: fallbackYear,
          period: (aiBill?.period || classification?.title || file.name.replace(/\.[^.]+$/, '')).slice(0, 80),
          supplier: (aiBill?.supplier || classification?.provider || 'AcegasApsAmga / TARI').slice(0, 80),
          totalPaid: Number(aiBill?.totalPaid) > 0 ? Number(aiBill?.totalPaid) : 0,
          paid: false,
          source: 'manuale',
          note: `Importata automaticamente da Documenti (${file.name})`.slice(0, 240),
        };

    if (aiBill) {
      if (baseData.totalPaid <= 0 && Number(aiBill.totalPaid) > 0) baseData.totalPaid = Number(aiBill.totalPaid);
      if (validAiIdentifier && /^TARI_/i.test(baseData.noticeNumber)) {
        baseData.noticeNumber = validAiIdentifier.slice(0, 50);
      }
    }

    const keys = getBillImportIdentityKeys({
      kind: 'tari',
      data: baseData,
      sourceFileFingerprint,
    });
    if (keys.some((k) => seenBillKeys.has(k))) {
      return { saved: false, duplicate: true, label: 'Bollette TARI & Documenti', detail: `Avviso #${baseData.noticeNumber} già presente.` };
    }
    if (!onAddTariBill || baseData.totalPaid <= 0) {
      return { saved: false, label: 'Documenti', detail: 'Importo TARI non leggibile: salvato nei documenti.' };
    }
    try {
      await onAddTariBill(baseData, file);
    } catch (err) {
      if (err instanceof DuplicateBillError) {
        keys.forEach((k) => seenBillKeys.add(k));
        return { saved: false, duplicate: true, label: 'Bollette TARI & Documenti', detail: `Avviso #${baseData.noticeNumber} già presente.` };
      }
      throw err;
    }
    keys.forEach((k) => seenBillKeys.add(k));
    return {
      saved: true,
      label: 'Bollette TARI + Documenti',
      detail: `${baseData.period} (${baseData.totalPaid.toFixed(2).replace('.', ',')} €)`,
    };
  }

  function getProductsClassifyPayload() {
    return researches.slice(0, 80).map((r) => ({
      id: r.id,
      title: r.title,
      brand: r.brand,
      model: r.model,
      url: r.url,
    }));
  }

  function resolveProductMatchAndType(
    choice: string,
    classification: ClassifyApiResponse | null,
    hints: {
      fileName?: string;
      title?: string;
      provider?: string;
      cloudUrl?: string;
      textContent?: string;
      notes?: string;
    }
  ): { product: ProductResearchRecord | null; attachType: ArticleAttachmentType } {
    if (
      parseRecurringDocumentRef(classification?.referenceCode) === 'cedolino' ||
      isCedolinoDocument({
        referenceCode: classification?.referenceCode,
        title: hints.title || classification?.title,
        fileName: hints.fileName,
        provider: hints.provider || classification?.provider,
        notes: hints.notes,
      })
    ) {
      return { product: null, attachType: 'altro' };
    }

    let product: ProductResearchRecord | null = null;
    if (choice === 'none') {
      product = null;
    } else if (choice && choice !== 'auto') {
      product = researches.find((r) => r.id === choice) || null;
    } else {
      if (classification?.matchedProductId) {
        product = researches.find((r) => r.id === classification.matchedProductId) || null;
      }
      if (!product) {
        product = matchResearchProductForDocument(hints, researches);
      }
    }

    const combinedHints = [
      hints.fileName,
      hints.title,
      classification?.title,
      hints.cloudUrl,
      hints.notes,
      (hints.textContent || '').slice(0, 2000),
    ]
      .filter(Boolean)
      .join(' ');
    const attachType: ArticleAttachmentType =
      classification?.attachmentType && classification.attachmentType !== 'altro'
        ? classification.attachmentType
        : inferArticleAttachmentType(combinedHints);

    return { product, attachType };
  }

  async function saveClassifiedAsDocument(
    file: File,
    classification: ClassifyApiResponse,
    matchedProduct?: ProductResearchRecord | null,
    attachType?: ArticleAttachmentType,
    cloudUrlValue?: string,
    extractedText?: string,
    denseText?: string
  ): Promise<{
    docTitle: string;
    category: HomeDocumentCategory;
    provider: string;
    expiryDate?: string;
    isCarSync: boolean;
    carSummary: string[];
    originKey: OriginKey;
    originLabel: string;
  }> {
    const fileStem = file.name.replace(/\.[^.]+$/, '');
    let cleanTitle = (classification.title || fileStem || 'Documento casa').slice(0, 80);
    const effectiveType = attachType || 'manuale';
    const cleanProviderBase = (
      matchedProduct?.brand ||
      classification.provider ||
      (matchedProduct ? 'Prodotti' : 'Archivio Casa')
    ).slice(0, 80);
    const pinHintText = [
      file.name,
      cleanTitle,
      cloudUrlValue,
      classification.notes,
    ]
      .filter(Boolean)
      .join(' ');
    const normalizedClsCat = normalizeDocumentCategory(classification.documentCategory);
    let effectiveCategory: HomeDocumentCategory = matchedProduct
      ? resolveDefaultCategoryForResearchDoc(effectiveType, `${cleanTitle} ${pinHintText}`)
      : isProductUserManualAttachment(effectiveType, cleanTitle, pinHintText)
        ? 'Manuali & Istruzioni'
        : normalizedClsCat === 'Assicurazioni' &&
            !isGenuineInsuranceDocument({
              title: cleanTitle,
              provider: cleanProviderBase,
              fileName: file.name,
              notes: classification.notes,
              cloudUrl: cloudUrlValue,
            })
          ? suggestCleanCategoryForDocument({
              title: cleanTitle,
              provider: cleanProviderBase,
              fileName: file.name,
              notes: classification.notes,
              cloudUrl: cloudUrlValue,
              category: normalizedClsCat,
            })
          : normalizedClsCat;

    const isCedolinoClassified =
      parseRecurringDocumentRef(classification.referenceCode) === 'cedolino' ||
      isCedolinoDocument({
        referenceCode: classification.referenceCode,
        title: cleanTitle,
        fileName: file.name,
        notes: classification.notes,
        provider: cleanProviderBase,
      });
    const cedolinoHolderClassified = isCedolinoClassified
      ? parseCedolinoHolderFromRef(classification.referenceCode) ??
        getCedolinoHolder({
          referenceCode: classification.referenceCode,
          title: cleanTitle,
          fileName: file.name,
          notes: classification.notes,
          provider: cleanProviderBase,
        })
      : null;
    const effectiveMatchedProduct = isCedolinoClassified ? null : matchedProduct;
    if (isCedolinoClassified) {
      effectiveCategory = 'Identità & Fisco';
      if (cedolinoHolderClassified) {
        cleanTitle = applyCedolinoHolderToTitle(cleanTitle, cedolinoHolderClassified).slice(0, 80);
      }
    }

    let cleanProvider = cleanProviderBase;
    let effectiveIssueDate =
      classification.issueDate?.trim().slice(0, 20) ||
      (effectiveMatchedProduct ? new Date().toLocaleDateString('it-IT') : undefined);
    let effectiveExpiryDate = isCedolinoClassified
      ? undefined
      : classification.expiryDate?.trim().slice(0, 20) || undefined;
    let effectiveReferenceCode = isCedolinoClassified
      ? buildRecurringDocumentRef('cedolino', cedolinoHolderClassified)
      : effectiveMatchedProduct
        ? buildResearchDocumentRef(effectiveMatchedProduct.id, effectiveType)
        : classification.referenceCode?.trim().slice(0, 80) || undefined;

    let parsedCarDataForSync: ParsedCarStructuredData | undefined = classification.carData;
    let carSummary: string[] = [];

    if (
      !isCedolinoClassified &&
      !effectiveMatchedProduct &&
      (Boolean(classification.carData) ||
        effectiveCategory === 'Auto & Veicoli' ||
        effectiveCategory === 'Assicurazioni' ||
        isCarLinkedDocument(
          {
            title: cleanTitle,
            category: effectiveCategory,
            provider: cleanProvider,
            referenceCode: effectiveReferenceCode,
            notes: classification.notes,
            fileName: file.name,
          },
          carPlate
        ) ||
        (extractedText &&
          isCarLinkedDocument(
            {
              title: cleanTitle,
              category: effectiveCategory,
              provider: cleanProvider,
              notes: extractedText.slice(0, 600),
              fileName: file.name,
            },
            carPlate
          )))
    ) {
      const carTextHint = [extractedText, cleanTitle, classification.notes].filter(Boolean).join('\n');
      const inferredSlot = inferCarDocumentSlot(file.name || cleanTitle, carTextHint, 'altro');
      const parsedCar = parseCarDocumentText(
        carTextHint,
        file.name || cleanTitle,
        inferredSlot,
        classification.carData
      );
      parsedCarDataForSync = parsedCar.carData;
      carSummary = parsedCar.extractedSummary;

      const kind = parsedCar.carData?.documentKind;
      if (
        kind === 'libretto' ||
        kind === 'revisione' ||
        kind === 'bollo' ||
        kind === 'gpl' ||
        kind === 'manutenzione' ||
        inferredSlot === 'libretto_circolazione'
      ) {
        effectiveCategory = 'Auto & Veicoli';
      } else if (
        kind === 'polizza' ||
        kind === 'quietanza' ||
        kind === 'attestato' ||
        kind === 'carta_verde'
      ) {
        effectiveCategory = 'Assicurazioni';
      } else if (effectiveCategory === 'Altro') {
        effectiveCategory = inferredSlot === 'altro' ? 'Auto & Veicoli' : 'Assicurazioni';
      }

      const looksGenericTitle =
        classification.confidence === 'bassa' ||
        cleanTitle.toLowerCase() === fileStem.toLowerCase() ||
        /^(?:img|dsc|pxl|photo|scan|doc|document|pdf|file)[_-]?\d*/i.test(cleanTitle);
      if (looksGenericTitle && parsedCar.documentTitle) {
        cleanTitle = parsedCar.documentTitle.slice(0, 80);
      }

      if (!effectiveIssueDate && parsedCar.issueDate) {
        effectiveIssueDate = parsedCar.issueDate.slice(0, 20);
      }
      if (!effectiveExpiryDate && parsedCar.expiryDate) {
        effectiveExpiryDate = parsedCar.expiryDate.slice(0, 20);
      }
      if ((!classification.provider || cleanProvider === 'Archivio Casa') && parsedCar.provider) {
        cleanProvider = parsedCar.provider.slice(0, 80);
      }
    }

    const autoPinned = isCedolinoClassified
      ? false
      : isProductUserManualAttachment(
          effectiveMatchedProduct ? effectiveType : undefined,
          cleanTitle,
          pinHintText
        );
    let fileToStore = file;
    let trimNoteSuffix = '';
    const isPdfSource = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    if (
      !isCedolinoClassified &&
      isPdfSource &&
      (effectiveType === 'manuale' ||
        (effectiveMatchedProduct && effectiveType === 'altro') ||
        effectiveCategory === 'Manuali & Istruzioni')
    ) {
      const trimmed = await autoTrimMultilingualManualPdf(file);
      if (trimmed.trimmed && trimmed.extract) {
        fileToStore = trimmed.file;
        trimNoteSuffix = `Solo IT (pag. ${trimmed.extract.rangeText}, ${formatFileSize(
          trimmed.extract.originalSize
        )} → ${formatFileSize(trimmed.extract.newSize)})`;
      }
    }

    const combinedNotes = [classification.notes?.trim(), trimNoteSuffix]
      .filter(Boolean)
      .join(' · ')
      .slice(0, 180);

    const shouldEncryptDoc =
      isCedolinoClassified ||
      isSensitiveDocumentCandidate({
        category: effectiveCategory,
        referenceCode: effectiveReferenceCode,
        title: cleanTitle,
        fileName: fileToStore.name,
        notes: combinedNotes,
        provider: cleanProvider,
        textContent: extractedText,
      });

    if (shouldEncryptDoc) {
      const unlockedOk = await ensureCanEncryptVaultFile(
        `"${cleanTitle}" contiene dati sensibili: conferma una sola volta la tua chiave precedente per cifrarlo e collegarla al tuo Account Google.`
      );
      if (!unlockedOk) {
        throw new Error('Salvataggio annullato.');
      }
    }

    const docPayload: Omit<HomeDocumentRecord, 'id'> = {
      title: cleanTitle,
      category: effectiveCategory,
      provider: cleanProvider,
      referenceCode: effectiveReferenceCode,
      issueDate: effectiveIssueDate,
      expiryDate: effectiveExpiryDate,
      cloudUrl: cloudUrlValue?.trim() || undefined,
      notes: combinedNotes || undefined,
      pinned: autoPinned,
      fileName: fileToStore.name,
      fileMime: fileToStore.type || 'application/octet-stream',
      fileSize: fileToStore.size,
      encrypted: shouldEncryptDoc || undefined,
    };

    const syncOptions =
      extractedText || denseText || parsedCarDataForSync
        ? {
            ...(extractedText ? { extractedText } : {}),
            ...(denseText ? { denseText } : {}),
            ...(parsedCarDataForSync ? { carData: parsedCarDataForSync } : {}),
          }
        : undefined;

    const isCarSync = Boolean(parsedCarDataForSync) || isCarLinkedDocument(docPayload, carPlate);

    const resolvedSavedOrigin = resolveDocumentOrigin({ id: 'tmp', ...docPayload });

    if (onUploadLinkedDocument) {
      await onUploadLinkedDocument(docPayload, fileToStore, syncOptions);
      return {
        docTitle: cleanTitle,
        category: effectiveCategory,
        provider: cleanProvider,
        expiryDate: effectiveExpiryDate,
        isCarSync,
        carSummary,
        originKey: resolvedSavedOrigin.key,
        originLabel: resolvedSavedOrigin.label,
      };
    }

    const attachmentKey = `doc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const stored = await saveVaultFile(
      attachmentKey,
      fileToStore,
      fileToStore.name,
      fileToStore.type,
      undefined,
      shouldEncryptDoc ? { encrypt: true } : undefined
    );
    if (!stored.cloudSynced) {
      throw new Error(`Il file "${fileToStore.name}" non è stato salvato sul cloud.`);
    }
    await onAddDocument(
      {
        ...docPayload,
        attachmentKey,
        fileName: stored.fileName,
        fileMime: stored.mimeType,
        fileSize: stored.size,
        encrypted: shouldEncryptDoc || Boolean(stored.encrypted) || undefined,
      },
      syncOptions
    );
    return {
      docTitle: cleanTitle,
      category: effectiveCategory,
      provider: cleanProvider,
      expiryDate: effectiveExpiryDate,
      isCarSync,
      carSummary,
      originKey: resolvedSavedOrigin.key,
      originLabel: resolvedSavedOrigin.label,
    };
  }

  async function handleSmartImportFiles(files: FileList | null) {
    if (!files || files.length === 0 || readOnly) return;
    const selectedFiles = Array.from(files);
    setAutoImporting(true);
    setStatusNotice(null);
    setSmartImportResults([]);

    const existingCandidates: BillImportIdentityCandidate[] = [
      ...electricityBills.map((data) => ({ kind: 'luce' as const, data })),
      ...waterBills.map((data) => ({ kind: 'acqua' as const, data })),
      ...tariBills.map((data) => ({ kind: 'tari' as const, data })),
    ];
    const seenBillKeys = new Set(
      existingCandidates.flatMap((c) => getBillImportIdentityKeys(c))
    );
    const productsPayload = getProductsClassifyPayload();
    const summary: SmartImportSummaryItem[] = [];

    try {
      for (let idx = 0; idx < selectedFiles.length; idx++) {
        const file = selectedFiles[idx];
        setImportProgressLabel(
          `Analisi (${idx + 1}/${selectedFiles.length}): ${file.name}`
        );

        const maxImportBytes = vaultStorageStatus?.configured
          ? vaultStorageStatus.maxFileBytes
          : MAX_CLOUD_FILE_BYTES;
        if (file.size > maxImportBytes) {
          summary.push({
            fileName: file.name,
            destination: 'Non importato',
            detail: `Supera il limite di ${Math.floor(maxImportBytes / 1_000_000)} MB su ${
              vaultStorageStatus?.configured ? vaultStorageStatus.providerLabel : 'Firestore'
            }.`,
            status: 'error',
          });
          continue;
        }

        try {
          let extractedText = '';
          let denseText = '';
          let metadataText = '';
          let pdfDate: Date | null = null;
          let imageBase64 = '';
          const pdfFile = isPdfFile(file);

          if (pdfFile) {
            try {
              const buffer = await file.arrayBuffer();
              const pdfBytes = new Uint8Array(buffer);
              const inspected = await extractPdfTextAndMetadataFromBytes(pdfBytes, 12);
              extractedText = inspected.text;
              denseText = inspected.denseText;
              metadataText = inspected.metadataText;
              pdfDate = inspected.pdfDate;
              if (extractedText.trim().length < 60) {
                imageBase64 = (await renderPdfPagesToJpegDataUrl(pdfBytes, 2)) || '';
              }
            } catch {
              extractedText = '';
            }

            if (extractedText.trim()) {
              const localDrafts = parseBillText(extractedText, file.name);
              const strongDraft = localDrafts.find((d) =>
                isStrongLocalBillMatch(d, extractedText, file.name)
              );
              if (strongDraft) {
                const resBill = await saveClassifiedBill(
                  strongDraft.kind,
                  file,
                  extractedText,
                  null,
                  seenBillKeys
                );
                if (resBill.duplicate) {
                  summary.push({
                    fileName: file.name,
                    destination: resBill.label,
                    detail: resBill.detail,
                    status: 'duplicate',
                    originFilter: 'bollette',
                  });
                  continue;
                }
                if (resBill.saved) {
                  summary.push({
                    fileName: file.name,
                    destination: resBill.label,
                    detail: `${resBill.detail} · riconoscimento locale`,
                    status: 'ok',
                    originFilter: 'bollette',
                  });
                  continue;
                }
              }
            }
          } else if (file.type.startsWith('image/')) {
            try {
              imageBase64 = await readFileAsDataUrl(file);
            } catch {
              imageBase64 = '';
            }
          } else if (
            file.type.startsWith('text/') ||
            /\.(txt|csv|json|md)$/i.test(file.name)
          ) {
            try {
              extractedText = (await file.text()).slice(0, 18_000);
            } catch {
              extractedText = '';
            }
          }

          // Zero-AI protection: classify sensitive documents (ID cards, CUD, cedolini, ISEE, 730, giacenza media) 100% locally in browser
          const localSensitiveCls = classifySensitiveDocumentLocally({
            fileName: file.name,
            textContent: extractedText,
            denseText,
            metadataText,
            pdfDate,
            fallbackDate: file.lastModified ? new Date(file.lastModified) : null,
          });

          let classification: ClassifyApiResponse;
          if (localSensitiveCls) {
            classification = {
              target: localSensitiveCls.target,
              confidence: localSensitiveCls.confidence,
              documentCategory: localSensitiveCls.documentCategory,
              title: localSensitiveCls.title,
              provider: localSensitiveCls.provider,
              referenceCode: localSensitiveCls.referenceCode,
              issueDate: localSensitiveCls.issueDate,
              expiryDate: localSensitiveCls.expiryDate,
              notes: localSensitiveCls.notes,
            };
          } else {
            const classifyApiUrl = resolveApiUrl('/api/documents/classify');
            const idToken = await auth.currentUser?.getIdToken().catch(() => '');
            const response =
              classifyApiUrl && idToken
                ? await fetch(classifyApiUrl, {
                    method: 'POST',
                    headers: {
                      'Content-Type': 'application/json',
                      Authorization: `Bearer ${idToken}`,
                    },
                    body: JSON.stringify({
                      fileName: file.name,
                      mimeType: file.type || (pdfFile ? 'application/pdf' : 'application/octet-stream'),
                      textContent: extractedText.slice(0, 18_000),
                      imageBase64: imageBase64 || undefined,
                      products: productsPayload,
                    }),
                  }).catch(() => null)
                : null;

            classification = response?.ok
              ? ((await response.json()) as ClassifyApiResponse)
              : {
                  target: 'document',
                  confidence: 'bassa',
                  documentCategory: 'Altro',
                  title: file.name.replace(/\.[^.]+$/, '') || 'Documento casa',
                  provider: 'Archivio Casa',
                  notes: 'Importato automaticamente.',
                };
          }

          if (
            (classification.target === 'bill_luce' ||
              classification.target === 'bill_acqua' ||
              classification.target === 'bill_tari') &&
            pdfFile &&
            classification.confidence !== 'bassa'
          ) {
            const billKind =
              classification.target === 'bill_luce'
                ? 'luce'
                : classification.target === 'bill_acqua'
                  ? 'acqua'
                  : 'tari';
            const resBill = await saveClassifiedBill(
              billKind,
              file,
              extractedText,
              classification,
              seenBillKeys
            );
            if (resBill.duplicate) {
              summary.push({
                fileName: file.name,
                destination: resBill.label,
                detail: resBill.detail,
                status: 'duplicate',
                originFilter: 'bollette',
              });
              continue;
            }
            if (resBill.saved) {
              summary.push({
                fileName: file.name,
                destination: resBill.label,
                detail: resBill.detail,
                status: 'ok',
                originFilter: 'bollette',
              });
              continue;
            }
            const fallbackSavedBillDoc = await saveClassifiedAsDocument(
              file,
              {
                ...classification,
                target: 'document',
                documentCategory: 'Utenze & Connettività',
                notes:
                  classification.notes ||
                  'Documento bolletta archiviato in Documenti (importo/consumo non completo per registro numerico Bollette).',
              },
              undefined,
              undefined,
              undefined,
              extractedText
            );
            summary.push({
              fileName: file.name,
              destination: `${fallbackSavedBillDoc.originLabel} · Utenze & Connettività`,
              detail: resBill.detail,
              status: 'ok',
              originFilter: fallbackSavedBillDoc.originKey,
              searchHint: fallbackSavedBillDoc.docTitle,
            });
            continue;
          }

          const { product: matchedProduct, attachType } = resolveProductMatchAndType(
            'auto',
            classification,
            {
              fileName: file.name,
              title: classification.title,
              provider: classification.provider,
              textContent: extractedText,
              notes: classification.notes,
            }
          );

          const savedInfo = await saveClassifiedAsDocument(
            file,
            {
              ...classification,
              documentCategory:
                classification.target !== 'document'
                  ? 'Utenze & Connettività'
                  : classification.documentCategory,
              notes:
                classification.target !== 'document' && !pdfFile
                  ? `${classification.notes ? `${classification.notes} · ` : ''}Foto/scansione salvata in Documenti (il registro Bollette accetta PDF originali).`.slice(0, 180)
                  : classification.notes,
            },
            matchedProduct,
            attachType,
            undefined,
            extractedText,
            denseText
          );

          const importSyncTag = savedInfo.isCarSync
            ? ' · Auto + Promemoria'
            : savedInfo.expiryDate || classification.expiryDate
              ? ' · Promemoria'
              : '';

          if (matchedProduct) {
            summary.push({
              fileName: file.name,
              destination: `Prodotti → ${matchedProduct.title}`,
              detail: `${savedInfo.docTitle} (${formatAttachmentTypeLabel(attachType) || 'Allegato prodotto'})`,
              status: 'ok',
              originFilter: 'ricerche',
              searchHint: savedInfo.docTitle,
            });
          } else {
            const carFieldsSuffix =
              savedInfo.carSummary.length > 0
                ? ` · Estratti: ${savedInfo.carSummary.slice(0, 4).join(', ')}`
                : '';
            const smartCedolinoHolderLabel =
              parseRecurringDocumentRef(classification.referenceCode) === 'cedolino'
                ? formatCedolinoHolderLabel(
                    parseCedolinoHolderFromRef(classification.referenceCode) ??
                      getCedolinoHolder({
                        referenceCode: classification.referenceCode,
                        title: savedInfo.docTitle,
                        fileName: file.name,
                        provider: savedInfo.provider,
                      })
                  )
                : '';
            const careerKind = getOfficialCareerDocKind({
              referenceCode: classification.referenceCode,
              title: savedInfo.docTitle,
              fileName: file.name,
              provider: savedInfo.provider,
            });
            const careerDestLabel =
              careerKind === 'inps_estratto'
                ? 'Periodici · INPS & Lavoro · Vault E2EE'
                : careerKind === 'cu_cud'
                  ? 'Periodici · CU / CUD & Lavoro · Vault E2EE'
                  : careerKind === 'fondo_pensione'
                    ? 'Periodici · Fondo Pensione & Lavoro · Vault E2EE'
                    : null;
            summary.push({
              fileName: file.name,
              destination:
                parseRecurringDocumentRef(classification.referenceCode) === 'cedolino'
                  ? `Periodici · Cedolini${smartCedolinoHolderLabel ? ` · ${smartCedolinoHolderLabel}` : ''} · Vault E2EE`
                  : careerDestLabel || `${savedInfo.originLabel} · ${savedInfo.category}${importSyncTag}`,
              detail: `${savedInfo.docTitle} (${savedInfo.provider})${carFieldsSuffix}`,
              status: 'ok',
              originFilter: savedInfo.originKey,
              searchHint: savedInfo.docTitle,
            });
          }
        } catch (fileErr) {
          summary.push({
            fileName: file.name,
            destination: 'Errore importazione',
            detail:
              fileErr instanceof Error ? fileErr.message : 'Errore imprevisto durante il caricamento.',
            status: 'error',
          });
        }
      }

      await reloadVaultMeta();
      setSmartImportResults(summary);
    } finally {
      setAutoImporting(false);
      setImportProgressLabel(null);
      if (smartImportInputRef.current) smartImportInputRef.current.value = '';
    }
  }

  async function handleSmartImportUrl(e: React.FormEvent) {
    e.preventDefault();
    if (readOnly) return;
    const rawTrim = importLinkUrl.trim();
    if (!rawTrim) return;
    let cleanUrl = '';
    try {
      const candidate = /^https?:\/\//i.test(rawTrim) ? rawTrim : `https://${rawTrim}`;
      const parsed = new URL(candidate);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        cleanUrl = parsed.toString();
      }
    } catch {
      cleanUrl = '';
    }
    if (!cleanUrl) {
      setStatusNotice('Inserisci un link HTTP/HTTPS valido (es. https://...).');
      return;
    }

    setAutoImporting(true);
    setStatusNotice(null);
    setSmartImportResults([]);
    setImportProgressLabel(`Analisi del link: ${cleanUrl}`);

    const productsPayload = getProductsClassifyPayload();
    const existingCandidates: BillImportIdentityCandidate[] = [
      ...electricityBills.map((data) => ({ kind: 'luce' as const, data })),
      ...waterBills.map((data) => ({ kind: 'acqua' as const, data })),
      ...tariBills.map((data) => ({ kind: 'tari' as const, data })),
    ];
    const seenBillKeys = new Set(
      existingCandidates.flatMap((c) => getBillImportIdentityKeys(c))
    );

    try {
      let downloadedFile: File | null = null;
      const fetchDocApiUrl = resolveApiUrl('/api/researches/fetch-document');
      try {
        const dlResp = fetchDocApiUrl
          ? await fetch(fetchDocApiUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ url: cleanUrl, allowLargePdf: true }),
            })
          : await fetch(cleanUrl, { method: 'GET', mode: 'cors' });
        const dlCt = (dlResp.headers.get('content-type') || '').toLowerCase();
        if (dlResp.ok && !dlCt.includes('application/json') && !dlCt.includes('text/html')) {
          const blob = await dlResp.blob();
          const maxImportBytes = Math.max(
            24_000_000,
            vaultStorageStatus?.configured
              ? vaultStorageStatus.maxFileBytes
              : MAX_CLOUD_FILE_BYTES
          );
          if (blob.size > 0 && blob.size <= maxImportBytes) {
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
                const seg = decodeURIComponent(new URL(cleanUrl).pathname.split('/').pop() || '').trim();
                if (seg && seg.includes('.')) fileName = seg;
              } catch {
                // ignore URL parse error
              }
            }
            if (!fileName) {
              fileName = `documento-link-${Date.now().toString().slice(-5)}.${dlCt.includes('zip') ? 'zip' : 'pdf'}`;
            }
            downloadedFile = new File([blob], fileName, {
              type: dlCt.split(';')[0] || 'application/pdf',
            });
          }
        }
      } catch {
        // Fallback to HTML metadata inspection below
      }

      if (downloadedFile) {
        const pdfFile = isPdfFile(downloadedFile);
        let extractedText = '';
        let imageBase64 = '';
        if (pdfFile) {
          try {
            const buf = await downloadedFile.arrayBuffer();
            const pdfBytes = new Uint8Array(buf);
            extractedText = await extractPdfTextFromBytes(pdfBytes, 6);
            if (extractedText.trim().length < 60) {
              imageBase64 = (await renderPdfPagesToJpegDataUrl(pdfBytes, 2)) || '';
            }
          } catch {
            extractedText = '';
          }
          if (extractedText.trim() && importLinkProductChoice === 'auto') {
            const localDrafts = parseBillText(extractedText, downloadedFile.name);
            const strongDraft = localDrafts.find((d) =>
              isStrongLocalBillMatch(d, extractedText, downloadedFile!.name)
            );
            if (strongDraft) {
              const resBill = await saveClassifiedBill(
                strongDraft.kind,
                downloadedFile,
                extractedText,
                null,
                seenBillKeys
              );
              if (resBill.duplicate || resBill.saved) {
                setSmartImportResults([
                  {
                    fileName: downloadedFile.name,
                    destination: resBill.label,
                    detail: resBill.detail,
                    status: resBill.duplicate ? 'duplicate' : 'ok',
                    originFilter: 'bollette',
                  },
                ]);
                if (resBill.saved) {
                  setImportLinkUrl('');
                  setLinkImportOpen(false);
                }
                await reloadVaultMeta();
                return;
              }
            }
          }
        } else if (downloadedFile.type.startsWith('image/')) {
          try {
            imageBase64 = await readFileAsDataUrl(downloadedFile);
          } catch {
            imageBase64 = '';
          }
        }

        const localSensitiveLinkFileCls = classifySensitiveDocumentLocally({
          fileName: downloadedFile.name,
          textContent: extractedText,
          cloudUrl: cleanUrl,
        });
        let classification: ClassifyApiResponse;
        if (localSensitiveLinkFileCls) {
          classification = {
            target: localSensitiveLinkFileCls.target,
            confidence: localSensitiveLinkFileCls.confidence,
            documentCategory: localSensitiveLinkFileCls.documentCategory,
            title: localSensitiveLinkFileCls.title,
            provider: localSensitiveLinkFileCls.provider,
            referenceCode: localSensitiveLinkFileCls.referenceCode,
            issueDate: localSensitiveLinkFileCls.issueDate,
            expiryDate: localSensitiveLinkFileCls.expiryDate,
            notes: localSensitiveLinkFileCls.notes,
          };
        } else {
          const classifyApiUrl = resolveApiUrl('/api/documents/classify');
          const idToken = await auth.currentUser?.getIdToken().catch(() => '');
          const clsResp =
            classifyApiUrl && idToken
              ? await fetch(classifyApiUrl, {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${idToken}`,
                  },
                  body: JSON.stringify({
                    fileName: downloadedFile.name,
                    mimeType: downloadedFile.type || (pdfFile ? 'application/pdf' : 'application/octet-stream'),
                    textContent: extractedText.slice(0, 18_000),
                    imageBase64: imageBase64 || undefined,
                    cloudUrl: cleanUrl,
                    products: productsPayload,
                  }),
                }).catch(() => null)
              : null;
          classification = clsResp?.ok
            ? ((await clsResp.json()) as ClassifyApiResponse)
            : {
                target: 'document',
                confidence: 'bassa',
                documentCategory: 'Altro',
                title: downloadedFile.name.replace(/\.[^.]+$/, '') || 'Documento da link',
                provider: new URL(cleanUrl).hostname.replace(/^www\./, ''),
                notes: 'Scaricato automaticamente da link.',
              };
        }

        if (
          importLinkProductChoice === 'auto' &&
          (classification.target === 'bill_luce' ||
            classification.target === 'bill_acqua' ||
            classification.target === 'bill_tari') &&
          pdfFile &&
          classification.confidence !== 'bassa'
        ) {
          const billKind =
            classification.target === 'bill_luce'
              ? 'luce'
              : classification.target === 'bill_acqua'
                ? 'acqua'
                : 'tari';
          const resBill = await saveClassifiedBill(
            billKind,
            downloadedFile,
            extractedText,
            classification,
            seenBillKeys
          );
          if (resBill.duplicate || resBill.saved) {
            setSmartImportResults([
              {
                fileName: downloadedFile.name,
                destination: resBill.label,
                detail: resBill.detail,
                status: resBill.duplicate ? 'duplicate' : 'ok',
                originFilter: 'bollette',
              },
            ]);
            if (resBill.saved) {
              setImportLinkUrl('');
              setLinkImportOpen(false);
            }
            await reloadVaultMeta();
            return;
          }
        }

        const { product: matchedProduct, attachType } = resolveProductMatchAndType(
          importLinkProductChoice,
          classification,
          {
            fileName: downloadedFile.name,
            title: classification.title,
            provider: classification.provider,
            cloudUrl: cleanUrl,
            textContent: extractedText,
            notes: classification.notes,
          }
        );

        const savedLinkInfo = await saveClassifiedAsDocument(
          downloadedFile,
          classification,
          matchedProduct,
          attachType,
          cleanUrl,
          extractedText
        );
        await reloadVaultMeta();
        setImportLinkUrl('');
        setLinkImportOpen(false);
        const linkCarSuffix =
          savedLinkInfo.carSummary.length > 0
            ? ` · Estratti: ${savedLinkInfo.carSummary.slice(0, 4).join(', ')}`
            : '';
        setSmartImportResults([
          {
            fileName: downloadedFile.name,
            destination: matchedProduct
              ? `Prodotti → ${matchedProduct.title}`
              : `${savedLinkInfo.originLabel} · ${savedLinkInfo.category}${savedLinkInfo.isCarSync ? ' · Auto + Promemoria' : savedLinkInfo.expiryDate ? ' · Promemoria' : ''}`,
            detail: matchedProduct
              ? `${savedLinkInfo.docTitle} (${formatAttachmentTypeLabel(attachType) || 'Allegato prodotto'})`
              : `${savedLinkInfo.docTitle} (${savedLinkInfo.provider})${linkCarSuffix}`,
            status: 'ok',
            originFilter: matchedProduct ? 'ricerche' : savedLinkInfo.originKey,
            searchHint: savedLinkInfo.docTitle,
          },
        ]);
        return;
      }

      // Link-only HTML / Google Drive / Web page path
      let inspectedTitle = '';
      let inspectedSite = '';
      let inspectedDesc = '';
      let inspectedSnippet = '';
      const inspectLinkApiUrl = resolveApiUrl('/api/documents/inspect-link');
      if (inspectLinkApiUrl) {
        try {
          const inspectResp = await fetch(inspectLinkApiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: cleanUrl }),
          });
          if (inspectResp.ok) {
            const meta = (await inspectResp.json()) as {
              title?: string;
              siteName?: string;
              description?: string;
              textSnippet?: string;
            };
            inspectedTitle = (meta.title || '').trim();
            inspectedSite = (meta.siteName || '').trim();
            inspectedDesc = (meta.description || '').trim();
            inspectedSnippet = (meta.textSnippet || '').trim();
          }
        } catch {
          // fallback cleanly
        }
      }

      let urlSlugName = 'Documento da Link';
      let urlHostProvider = 'Link Esterno';
      try {
        const parsed = new URL(cleanUrl);
        urlHostProvider = parsed.hostname.replace(/^www\./i, '') || 'Link Esterno';
        const seg = decodeURIComponent(parsed.pathname.split('/').filter(Boolean).pop() || '')
          .replace(/\.[^.]+$/, '')
          .replace(/[_-]+/g, ' ')
          .trim();
        if (seg) urlSlugName = seg.slice(0, 80);
      } catch {
        // ignore URL parse error
      }

      const combinedText = [inspectedTitle, inspectedDesc, inspectedSnippet].filter(Boolean).join('\n');
      const localSensitiveLinkCls = classifySensitiveDocumentLocally({
        fileName: inspectedTitle || urlSlugName,
        textContent: combinedText,
        cloudUrl: cleanUrl,
      });
      let classification: ClassifyApiResponse;
      if (localSensitiveLinkCls) {
        classification = {
          target: localSensitiveLinkCls.target,
          confidence: localSensitiveLinkCls.confidence,
          documentCategory: localSensitiveLinkCls.documentCategory,
          title: localSensitiveLinkCls.title,
          provider: localSensitiveLinkCls.provider,
          referenceCode: localSensitiveLinkCls.referenceCode,
          issueDate: localSensitiveLinkCls.issueDate,
          expiryDate: localSensitiveLinkCls.expiryDate,
          notes: localSensitiveLinkCls.notes,
        };
      } else {
        const classifyLinkApiUrl = resolveApiUrl('/api/documents/classify');
        const idToken = await auth.currentUser?.getIdToken().catch(() => '');
        const clsResp =
          classifyLinkApiUrl && idToken
            ? await fetch(classifyLinkApiUrl, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${idToken}`,
                },
                body: JSON.stringify({
                  fileName: inspectedTitle || urlSlugName,
                  mimeType: 'text/html',
                  textContent: combinedText.slice(0, 18_000),
                  cloudUrl: cleanUrl,
                  products: productsPayload,
                }),
              }).catch(() => null)
            : null;
        classification = clsResp?.ok
          ? ((await clsResp.json()) as ClassifyApiResponse)
          : {
              target: 'document',
              confidence: 'bassa',
              documentCategory: 'Altro',
              title: (inspectedTitle || urlSlugName).slice(0, 80),
              provider: (inspectedSite || urlHostProvider).slice(0, 80),
              notes: inspectedDesc.slice(0, 180) || 'Documento collegato tramite link.',
            };
      }

      const { product: matchedProduct, attachType } = resolveProductMatchAndType(
        importLinkProductChoice,
        classification,
        {
          fileName: urlSlugName,
          title: inspectedTitle || classification.title,
          provider: inspectedSite || classification.provider,
          cloudUrl: cleanUrl,
          textContent: combinedText,
          notes: inspectedDesc || classification.notes,
        }
      );

      const finalTitle = (inspectedTitle || classification.title || urlSlugName).slice(0, 80);
      const finalProvider = (
        matchedProduct?.brand ||
        inspectedSite ||
        classification.provider ||
        urlHostProvider
      ).slice(0, 80);
      const linkPinHints = [
        finalTitle,
        cleanUrl,
        inspectedDesc,
        classification.notes,
      ]
        .filter(Boolean)
        .join(' ');
      const normalizedLinkClsCat = normalizeDocumentCategory(classification.documentCategory);
      const finalCategory: HomeDocumentCategory = matchedProduct
        ? resolveDefaultCategoryForResearchDoc(attachType, `${finalTitle} ${linkPinHints}`)
        : isProductUserManualAttachment(attachType, finalTitle, linkPinHints)
          ? 'Manuali & Istruzioni'
          : normalizedLinkClsCat === 'Assicurazioni' &&
              !isGenuineInsuranceDocument({
                title: finalTitle,
                provider: finalProvider,
                notes: classification.notes || inspectedDesc,
                cloudUrl: cleanUrl,
              })
            ? suggestCleanCategoryForDocument({
                title: finalTitle,
                provider: finalProvider,
                notes: classification.notes || inspectedDesc,
                cloudUrl: cleanUrl,
                category: normalizedLinkClsCat,
              })
            : normalizedLinkClsCat;
      const autoPinnedLink = isProductUserManualAttachment(
        matchedProduct ? attachType : undefined,
        finalTitle,
        linkPinHints
      );

      await onAddDocument({
        title: finalTitle,
        category: finalCategory,
        provider: finalProvider,
        referenceCode: matchedProduct
          ? buildResearchDocumentRef(matchedProduct.id, attachType)
          : classification.referenceCode?.trim().slice(0, 80) || undefined,
        issueDate:
          classification.issueDate?.trim().slice(0, 20) || new Date().toLocaleDateString('it-IT'),
        expiryDate: classification.expiryDate?.trim().slice(0, 20) || undefined,
        cloudUrl: cleanUrl,
        pinned: autoPinnedLink,
        notes: (
          classification.notes ||
          inspectedDesc ||
          (matchedProduct
            ? `Link associato a ${matchedProduct.title}`
            : `Link importato da ${urlHostProvider}`)
        ).slice(0, 180),
      });

      setImportLinkUrl('');
      setLinkImportOpen(false);
      const resolvedLinkOnlyOrigin = resolveDocumentOrigin({
        id: 'tmp',
        title: finalTitle,
        category: finalCategory,
        provider: finalProvider,
        referenceCode: matchedProduct
          ? buildResearchDocumentRef(matchedProduct.id, attachType || 'manuale')
          : classification.referenceCode?.trim().slice(0, 80) || undefined,
        cloudUrl: cleanUrl,
        pinned: autoPinnedLink,
      });
      setSmartImportResults([
        {
          fileName: finalTitle,
          destination: matchedProduct
            ? `Prodotti → ${matchedProduct.title}`
            : `${resolvedLinkOnlyOrigin.label} · ${finalCategory}`,
          detail: matchedProduct
            ? `Link collegato (${formatAttachmentTypeLabel(attachType) || 'Allegato prodotto'})`
            : `Link diretto (${finalProvider})`,
          status: 'ok',
          originFilter: matchedProduct ? 'ricerche' : resolvedLinkOnlyOrigin.key,
          searchHint: finalTitle,
        },
      ]);
    } catch (err) {
      setSmartImportResults([
        {
          fileName: cleanUrl,
          destination: 'Errore importazione link',
          detail: err instanceof Error ? err.message : 'Impossibile importare il link indicato.',
          status: 'error',
        },
      ]);
    } finally {
      setAutoImporting(false);
      setImportProgressLabel(null);
    }
  }

  const researchesMap = useMemo(() => {
    const map = new Map<string, ProductResearchRecord>();
    for (const res of researches) map.set(res.id, res);
    return map;
  }, [researches]);

  function resolveDocumentOrigin(doc: HomeDocumentRecord): OriginMeta {
    const resRef = parseResearchDocumentRef(doc.referenceCode);
    if (resRef) {
      const res = researchesMap.get(resRef.researchId);
      const typeLabel = formatAttachmentTypeLabel(resRef.docType);
      const groupTitle = res?.title || 'Prodotto';
      const brandClean = res?.brand?.trim();
      const brandRedundant =
        Boolean(brandClean) &&
        groupTitle.toLowerCase().startsWith(brandClean!.toLowerCase());
      const rawRoomLabel = res?.room ? getResearchRoomLabel(res.room) : '';
      const roomLabel =
        rawRoomLabel && rawRoomLabel !== 'Nessuna stanza' ? rawRoomLabel : undefined;
      const groupSubtitle =
        [brandRedundant ? undefined : brandClean, res?.model, roomLabel]
          .filter(Boolean)
          .join(' · ') || undefined;
      return {
        key: 'ricerche',
        label: 'Prodotti',
        detail: [groupTitle, typeLabel].filter(Boolean).join(' · '),
        groupKey: `res:${resRef.researchId}`,
        groupTitle,
        groupSubtitle,
        attachmentTypeLabel: typeLabel || undefined,
        imageUrl: res?.imageUrl,
        isApplianceOrArticle: true,
      };
    }

    const manualSection = parseManualSectionRef(doc.referenceCode);
    if (manualSection === 'identita') {
      return {
        key: 'identita',
        label: 'Identità & Anagrafe',
        detail: 'Documento personale',
        groupKey: 'identita',
        groupTitle: 'Identità & Anagrafe',
      };
    }
    if (manualSection === 'lavoro') {
      return {
        key: 'lavoro',
        label: 'Cedolini & CU',
        detail: 'Documento lavoro',
        groupKey: 'lavoro:cedolini',
        groupTitle: 'Cedolini & CU',
      };
    }
    if (manualSection === 'macchina') {
      return {
        key: 'macchina',
        label: `Auto ${carPlate}`,
        detail: 'Documento veicolo',
        groupKey: `car:${carPlate}`,
        groupTitle: `Auto ${carPlate}`,
      };
    }
    if (manualSection === 'documenti') {
      return {
        key: 'documenti',
        label: 'Casa & Mutuo',
        detail: '',
        groupKey: 'house',
        groupTitle: 'Casa & Mutuo',
      };
    }

    const carRef = parseCarDocumentRef(doc.referenceCode);
    if (carRef || isCarLinkedDocument(doc, carPlate)) {
      const slot =
        carRef?.slotType ||
        inferCarDocumentSlot(doc.fileName || doc.title, `${doc.title} ${doc.notes || ''}`, 'altro');
      const typeLabel = formatAttachmentTypeLabel(slot);
      return {
        key: 'macchina',
        label: `Auto ${carRef?.plate || carPlate}`,
        detail: typeLabel || 'Documento veicolo',
        groupKey: `car:${carRef?.plate || carPlate}`,
        groupTitle: `Auto ${carRef?.plate || carPlate}`,
        attachmentTypeLabel: typeLabel || 'Documento veicolo',
      };
    }

    if (isCedolinoDocument(doc)) {
      const holder = getCedolinoHolder(doc);
      const holderLabel =
        holder === 'maurizio' ? 'Maurizio' : holder === 'roberta' ? 'Roberta' : undefined;
      return {
        key: 'lavoro',
        label: 'Cedolini & CU',
        detail: holderLabel ? `Cedolino · ${holderLabel}` : 'Cedolino',
        groupKey: 'lavoro:cedolini',
        groupTitle: 'Cedolini & CU',
      };
    }

    if (getOfficialCareerDocKind(doc) === 'cu_cud') {
      return {
        key: 'lavoro',
        label: 'Cedolini & CU',
        detail: 'Certificazione Unica (CU)',
        groupKey: 'lavoro:cu',
        groupTitle: 'Cedolini & CU',
        attachmentTypeLabel: 'CU / CUD',
      };
    }

    const recRefId = parseRecurringDocumentRef(doc.referenceCode);
    const idHay = [doc.title, doc.fileName, doc.provider, doc.notes]
      .filter(Boolean)
      .join(' ')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    if (
      recRefId === 'anpr_certificati' ||
      (!/^(RES|AUTO|ART):/i.test((doc.referenceCode || '').trim()) &&
        /\banpr\b|certificat[oi]\s*(?:anagrafic|di\s*residenza|contestual|di\s*nascita|di\s*matrimonio|di\s*cittadinanza|di\s*esistenza|cumulativ)|stato\s*di\s*famiglia|carta\s*(?:d['’]?\s*)?identit|\bcie\b|passaport|tessera\s*sanitaria|codice\s*fiscale|patente\s*(?:di\s*guida)?|idoneit[a]\s*(?:alla\s*mansione|lavorativ|dator)|giudizio\s*di\s*idoneit/.test(
          idHay
        ))
    ) {
      const idTypeLabel =
        recRefId === 'anpr_certificati' ||
        /\banpr\b|certificat[oi]\s*(?:anagrafic|di\s*residenza|contestual|di\s*nascita|di\s*matrimonio|di\s*cittadinanza|di\s*esistenza|cumulativ)|stato\s*di\s*famiglia/.test(
          idHay
        )
          ? 'Certificato anagrafico'
          : /carta\s*(?:d['’]?\s*)?identit|\bcie\b/.test(idHay)
            ? "Carta d'identità"
            : /passaport/.test(idHay)
              ? 'Passaporto'
              : /tessera\s*sanitaria|codice\s*fiscale/.test(idHay)
                ? 'Tessera sanitaria'
                : 'Documento identità';
      return {
        key: 'identita',
        label: 'Identità & Anagrafe',
        detail: idTypeLabel,
        groupKey: 'identita',
        groupTitle: 'Identità & Anagrafe',
        attachmentTypeLabel: idTypeLabel,
      };
    }

    return {
      key: 'documenti',
      label: 'Casa & Mutuo',
      detail: '',
      groupKey: 'house',
      groupTitle: 'Casa & Mutuo',
    };
  }

  const allUnifiedDocumentRows = useMemo<UnifiedDocumentRow[]>(() => {
    return documents.map((doc) => ({
      rowKey: `doc_${doc.id}`,
      doc,
      origin: resolveDocumentOrigin(doc),
      editable: true,
      deletable: true,
      fileKey: doc.attachmentKey,
      sharePayload: buildDocumentSharePayload(doc),
    }));
  }, [documents, researchesMap, carPlate]);

  const docPdfLocalCandidates = useMemo<MultilingualPdfCandidate[]>(
    () =>
      allUnifiedDocumentRows.map((row) => {
        const localFile = row.fileKey ? vaultMeta[row.fileKey] : undefined;
        const isLinkOnly = !row.doc.fileSize && !localFile?.size && Boolean(row.doc.cloudUrl);
        return {
          id: row.doc.id,
          fileKey: row.fileKey,
          fileName: localFile?.fileName || row.doc.fileName,
          fileSize: localFile?.size || row.doc.fileSize,
          notes: row.doc.notes,
          isPdf: isPdfDocumentCandidate(row.doc, localFile),
          isEncrypted: Boolean(row.doc.encrypted || localFile?.encrypted),
          isLinkOnly,
          isCedolino: isCedolinoDocument(row.doc),
        };
      }),
    [allUnifiedDocumentRows, vaultMeta]
  );

  const activeInspectedDocId =
    mobileActionTarget?.kind === 'doc'
      ? mobileActionTarget.row.doc.id
      : showForm && editingDoc && !pendingFile
        ? editingDoc.id
        : null;

  const docPdfActiveCandidates = useMemo<MultilingualPdfCandidate[]>(
    () =>
      allUnifiedDocumentRows
        .filter(
          (row) =>
            row.origin.key === 'ricerche' ||
            (activeInspectedDocId !== null && row.doc.id === activeInspectedDocId)
        )
        .map((row) => {
          const localFile = row.fileKey ? vaultMeta[row.fileKey] : undefined;
          const isLinkOnly = !row.doc.fileSize && !localFile?.size && Boolean(row.doc.cloudUrl);
          return {
            id: row.doc.id,
            fileKey: row.fileKey,
            fileName: localFile?.fileName || row.doc.fileName,
            fileSize: localFile?.size || row.doc.fileSize,
            notes: row.doc.notes,
            isPdf: isPdfDocumentCandidate(row.doc, localFile),
            isEncrypted: Boolean(row.doc.encrypted || localFile?.encrypted),
            isLinkOnly,
            isCedolino: isCedolinoDocument(row.doc),
          };
        }),
    [allUnifiedDocumentRows, vaultMeta, activeInspectedDocId]
  );

  const docPdfLocalMap = useMultilingualPdfMap(docPdfLocalCandidates, {
    allowRemoteFetch: false,
  });
  const docPdfActiveMap = useMultilingualPdfMap(docPdfActiveCandidates, {
    allowRemoteFetch: true,
  });
  const multilingualPdfMap = useMemo(
    () => ({ ...docPdfLocalMap, ...docPdfActiveMap }),
    [docPdfLocalMap, docPdfActiveMap]
  );

  const linkedProductFilterOptions = useMemo(() => {
    const map = new Map<
      string,
      {
        groupKey: string;
        title: string;
        subtitle?: string;
        imageUrl?: string;
        count: number;
      }
    >();
    let otherCount = 0;
    for (const row of allUnifiedDocumentRows) {
      if (row.origin.isApplianceOrArticle) {
        const existing = map.get(row.origin.groupKey);
        if (existing) {
          existing.count += 1;
        } else {
          map.set(row.origin.groupKey, {
            groupKey: row.origin.groupKey,
            title: row.origin.groupTitle,
            subtitle: row.origin.groupSubtitle,
            imageUrl: row.origin.imageUrl,
            count: 1,
          });
        }
      } else {
        otherCount += 1;
      }
    }
    const items = [...map.values()].sort((a, b) => a.title.localeCompare(b.title, 'it'));
    return { items, otherCount };
  }, [allUnifiedDocumentRows]);

  const expiryStats = useMemo(() => {
    const now = new Date();
    const todayStartMs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const soonCutoffMs = todayStartMs + EXPIRY_SOON_DAYS * 86_400_000;
    let expiredCount = 0;
    let expiringSoonCount = 0;
    const attentionIds = new Set<string>();
    const expiryMsById = new Map<string, number>();

    for (const row of allUnifiedDocumentRows) {
      const ms = parseDocExpiryMs(row.doc.expiryDate);
      if (ms === null) continue;
      expiryMsById.set(row.doc.id, ms);
      if (ms < todayStartMs) {
        expiredCount += 1;
        attentionIds.add(row.doc.id);
      } else if (ms <= soonCutoffMs) {
        expiringSoonCount += 1;
        attentionIds.add(row.doc.id);
      }
    }

    return {
      todayStartMs,
      expiredCount,
      expiringSoonCount,
      totalAttentionCount: attentionIds.size,
      attentionIds,
      expiryMsById,
    };
  }, [allUnifiedDocumentRows]);

  const filteredDocumentRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...allUnifiedDocumentRows]
      .filter((row) => {
        if (originFilter === 'bollette' || originFilter === 'periodici') return false;
        if (originFilter !== 'all' && originFilter !== 'non_bollette' && row.origin.key !== originFilter) {
          return false;
        }
        if (expiryOnlyFilter && !expiryStats.attentionIds.has(row.doc.id)) return false;
        if (productFilter === 'unlinked' && row.origin.isApplianceOrArticle) return false;
        if (
          productFilter !== 'all' &&
          productFilter !== 'unlinked' &&
          row.origin.groupKey !== productFilter
        ) {
          return false;
        }
        if (
          activeTab !== 'all' &&
          activeTab !== 'bollette' &&
          activeTab !== 'ricerche' &&
          row.doc.category !== activeTab
        ) {
          return false;
        }
        if (yearFilter !== 'all' && getDocumentRowYear(row.doc) !== yearFilter) {
          return false;
        }
        if (!q) return true;
        return [
          row.doc.title,
          row.doc.category,
          row.doc.provider,
          row.doc.referenceCode,
          row.doc.notes,
          row.doc.fileName,
          row.origin.label,
          row.origin.detail,
          row.origin.groupTitle,
          row.origin.groupSubtitle,
          row.origin.attachmentTypeLabel,
        ]
          .filter(Boolean)
          .some((f) => String(f).toLowerCase().includes(q));
      })
      .sort((a, b) => {
        if (expiryOnlyFilter) {
          const ma = expiryStats.expiryMsById.get(a.doc.id) ?? Number.MAX_SAFE_INTEGER;
          const mb = expiryStats.expiryMsById.get(b.doc.id) ?? Number.MAX_SAFE_INTEGER;
          if (ma !== mb) return ma - mb;
        }

        const dir = sortDirection === 'asc' ? 1 : -1;

        switch (sortBy) {
          case 'name_asc': {
            const cmp = a.doc.title.localeCompare(b.doc.title, 'it');
            if (cmp !== 0) return cmp * dir;
            return a.doc.pinned === b.doc.pinned ? 0 : a.doc.pinned ? -1 : 1;
          }
          case 'product_origin': {
            const origCmp = a.origin.groupTitle.localeCompare(b.origin.groupTitle, 'it');
            if (origCmp !== 0) return origCmp * dir;
            if (a.doc.pinned !== b.doc.pinned) return a.doc.pinned ? -1 : 1;
            return a.doc.title.localeCompare(b.doc.title, 'it') * dir;
          }
          case 'date_desc': {
            const da = parseItalianDateMs(a.doc.issueDate) ?? parseFlexibleDateMs(a.doc.issueDate);
            const db = parseItalianDateMs(b.doc.issueDate) ?? parseFlexibleDateMs(b.doc.issueDate);
            if (da !== db) {
              if (da === null) return 1;
              if (db === null) return -1;
              return (da - db) * dir;
            }
            if (a.doc.pinned !== b.doc.pinned) return a.doc.pinned ? -1 : 1;
            return a.doc.title.localeCompare(b.doc.title, 'it');
          }
          case 'pinned_name':
          default: {
            if (a.doc.pinned !== b.doc.pinned) return a.doc.pinned ? -1 : 1;
            return a.doc.title.localeCompare(b.doc.title, 'it') * dir;
          }
        }
      });
  }, [
    allUnifiedDocumentRows,
    activeTab,
    originFilter,
    productFilter,
    yearFilter,
    expiryOnlyFilter,
    expiryStats,
    searchQuery,
    sortBy,
    sortDirection,
  ]);

  const domainDocumentBuckets = useMemo(() => {
    const baseHouseRows: UnifiedDocumentRow[] = [];
    const lavoroRows: UnifiedDocumentRow[] = [];
    const identitaRows: UnifiedDocumentRow[] = [];
    const baseProductRows: UnifiedDocumentRow[] = [];
    const carRows: UnifiedDocumentRow[] = [];

    for (const row of filteredDocumentRows) {
      if (row.origin.key === 'macchina') {
        carRows.push(row);
      } else if (row.origin.key === 'ricerche') {
        baseProductRows.push(row);
      } else if (row.origin.key === 'lavoro') {
        lavoroRows.push(row);
      } else if (row.origin.key === 'identita') {
        identitaRows.push(row);
      } else {
        baseHouseRows.push(row);
      }
    }

    const houseCategoryCounts = new Map<HomeDocumentCategory, number>();
    for (const row of baseHouseRows) {
      houseCategoryCounts.set(row.doc.category, (houseCategoryCounts.get(row.doc.category) || 0) + 1);
    }

    const productCategoryCounts = new Map<HomeDocumentCategory, number>();
    for (const row of baseProductRows) {
      productCategoryCounts.set(
        row.doc.category,
        (productCategoryCounts.get(row.doc.category) || 0) + 1
      );
    }

    const houseRows =
      houseCategoryFilter === 'all'
        ? baseHouseRows
        : baseHouseRows.filter((row) => row.doc.category === houseCategoryFilter);

    const productRows =
      productCategoryFilter === 'all'
        ? baseProductRows
        : baseProductRows.filter((row) => row.doc.category === productCategoryFilter);

    const productMap = new Map<
      string,
      {
        groupKey: string;
        title: string;
        subtitle?: string;
        imageUrl?: string;
        rows: UnifiedDocumentRow[];
        latestDateMs: number;
      }
    >();

    for (const row of productRows) {
      const dateMs =
        parseItalianDateMs(row.doc.issueDate) ?? parseFlexibleDateMs(row.doc.issueDate) ?? 0;
      const existing = productMap.get(row.origin.groupKey);
      if (existing) {
        existing.rows.push(row);
        if (dateMs > existing.latestDateMs) existing.latestDateMs = dateMs;
      } else {
        productMap.set(row.origin.groupKey, {
          groupKey: row.origin.groupKey,
          title: row.origin.groupTitle,
          subtitle: row.origin.groupSubtitle,
          imageUrl: row.origin.imageUrl,
          rows: [row],
          latestDateMs: dateMs,
        });
      }
    }

    const dir = sortDirection === 'asc' ? 1 : -1;
    const productGroups = [...productMap.values()]
      .map((group) => {
        if (sortBy === 'date_desc') return group;
        const sortedRows = [...group.rows].sort((ra, rb) => {
          const pinDiff = Number(Boolean(rb.doc.pinned)) - Number(Boolean(ra.doc.pinned));
          if (pinDiff !== 0) return pinDiff;
          const ta = formatScopedDocumentTitle(ra.doc.title, group.title);
          const tb = formatScopedDocumentTitle(rb.doc.title, group.title);
          const titleCmp = ta.localeCompare(tb, 'it', {
            sensitivity: 'base',
            numeric: true,
          });
          if (titleCmp !== 0) return titleCmp;
          return (ra.doc.fileName || ra.doc.id).localeCompare(
            rb.doc.fileName || rb.doc.id,
            'it',
            { sensitivity: 'base', numeric: true }
          );
        });
        return { ...group, rows: sortedRows };
      })
      .sort((a, b) => {
        if (sortBy === 'date_desc' && a.latestDateMs !== b.latestDateMs) {
          if (a.latestDateMs === 0) return 1;
          if (b.latestDateMs === 0) return -1;
          return (a.latestDateMs - b.latestDateMs) * dir;
        }
        return a.title.localeCompare(b.title, 'it') * dir;
      });

    const lavoroDir = lavoroSortDirection === 'asc' ? 1 : -1;
    lavoroRows.sort((a, b) => {
      switch (lavoroSortBy) {
        case 'name_asc': {
          const cmp = a.doc.title.localeCompare(b.doc.title, 'it');
          if (cmp !== 0) return cmp * lavoroDir;
          return a.doc.pinned === b.doc.pinned ? 0 : a.doc.pinned ? -1 : 1;
        }
        case 'product_origin': {
          const origCmp = a.origin.groupTitle.localeCompare(b.origin.groupTitle, 'it');
          if (origCmp !== 0) return origCmp * lavoroDir;
          if (a.doc.pinned !== b.doc.pinned) return a.doc.pinned ? -1 : 1;
          return a.doc.title.localeCompare(b.doc.title, 'it') * lavoroDir;
        }
        case 'pinned_name': {
          if (a.doc.pinned !== b.doc.pinned) return a.doc.pinned ? -1 : 1;
          return a.doc.title.localeCompare(b.doc.title, 'it') * lavoroDir;
        }
        case 'date_desc':
        default: {
          const ea = extractMonthAndYearFromDoc(a.doc);
          const eb = extractMonthAndYearFromDoc(b.doc);
          const monthWeight = (e: ReturnType<typeof extractMonthAndYearFromDoc>) =>
            e.month === 13 || e.specialTag === 'Tredicesima'
              ? 12.5
              : e.month === 14 || e.specialTag === 'Quattordicesima'
                ? 6.5
                : (e.month ?? 0);
          const hasA = Boolean(ea.year) || ea.sortMs > 0;
          const hasB = Boolean(eb.year) || eb.sortMs > 0;
          if (hasA !== hasB) return hasA ? -1 : 1;
          const yma = (ea.year ?? 0) * 100 + monthWeight(ea);
          const ymb = (eb.year ?? 0) * 100 + monthWeight(eb);
          if (yma !== ymb) return (yma - ymb) * lavoroDir;
          if (ea.sortMs !== eb.sortMs) return (ea.sortMs - eb.sortMs) * lavoroDir;
          if (a.doc.pinned !== b.doc.pinned) return a.doc.pinned ? -1 : 1;
          return a.doc.title.localeCompare(b.doc.title, 'it') * lavoroDir;
        }
      }
    });

    const lavoroKindCounts = {
      all: lavoroRows.length,
      cedolini: 0,
      cu: 0,
    };
    const isCuDoc = (doc: HomeDocumentRecord) => getOfficialCareerDocKind(doc) === 'cu_cud';
    for (const row of lavoroRows) {
      if (isCuDoc(row.doc)) lavoroKindCounts.cu += 1;
      else lavoroKindCounts.cedolini += 1;
    }

    const kindFilteredLavoroRows =
      lavoroKindFilter === 'all'
        ? lavoroRows
        : lavoroRows.filter((row) =>
            lavoroKindFilter === 'cu' ? isCuDoc(row.doc) : !isCuDoc(row.doc)
          );

    const lavoroHolderCounts = {
      total: kindFilteredLavoroRows.length,
      maurizio: 0,
      roberta: 0,
      unassigned: 0,
    };
    const holderByDocId = new Map<string, CedolinoHolder | null>();
    for (const row of kindFilteredLavoroRows) {
      const h = resolveLavoroHolder(row.doc);
      holderByDocId.set(row.doc.id, h);
      if (h === 'maurizio') lavoroHolderCounts.maurizio += 1;
      else if (h === 'roberta') lavoroHolderCounts.roberta += 1;
      else lavoroHolderCounts.unassigned += 1;
    }

    const filteredLavoroRows =
      lavoroHolderFilter === 'all'
        ? kindFilteredLavoroRows
        : kindFilteredLavoroRows.filter((row) => {
            const h = holderByDocId.get(row.doc.id) ?? null;
            return lavoroHolderFilter === 'unassigned' ? h === null : h === lavoroHolderFilter;
          });

    return {
      baseHouseRows,
      houseRows,
      houseCategoryCounts,
      baseLavoroRows: lavoroRows,
      lavoroRows: filteredLavoroRows,
      lavoroHolderCounts,
      lavoroKindCounts,
      identitaRows,
      baseProductRows,
      productRows,
      productCategoryCounts,
      carRows,
      productGroups,
    };
  }, [
    filteredDocumentRows,
    houseCategoryFilter,
    productCategoryFilter,
    sortBy,
    sortDirection,
    lavoroSortBy,
    lavoroSortDirection,
    lavoroHolderFilter,
    lavoroKindFilter,
  ]);

  const shareableElectricityBills = useMemo(
    () =>
      electricityBills.filter((bill) => {
        const key = bill.pdfFileKey || getElectricityBillFileKey(bill.invoiceNumber);
        return readOnly ? Boolean(bill.pdfFileKey) : Boolean(bill.pdfFileKey || vaultMeta[key]);
      }),
    [electricityBills, readOnly, vaultMeta]
  );

  const shareableWaterBills = useMemo(
    () =>
      waterBills.filter((bill) => {
        const key = bill.pdfFileKey || getWaterBillFileKey(bill.invoiceNumber);
        return readOnly ? Boolean(bill.pdfFileKey) : Boolean(bill.pdfFileKey || vaultMeta[key]);
      }),
    [waterBills, readOnly, vaultMeta]
  );

  const shareableTariBills = useMemo(
    () =>
      tariBills.filter((bill) => {
        const key = bill.pdfFileKey || getTariBillFileKey(bill.noticeNumber);
        return readOnly ? Boolean(bill.pdfFileKey) : Boolean(bill.pdfFileKey || vaultMeta[key]);
      }),
    [tariBills, readOnly, vaultMeta]
  );

  const shareableGsePayments = useMemo(
    () =>
      gsePayments.filter((payment) =>
        Boolean(payment.attachmentFileKey && (readOnly || vaultMeta[payment.attachmentFileKey]))
      ),
    [gsePayments, readOnly, vaultMeta]
  );

  const totalShareableBillsCount =
    shareableElectricityBills.length +
    shareableWaterBills.length +
    shareableTariBills.length +
    shareableGsePayments.length;

  const searchedBills = useMemo<UnifiedBillShareItem[]>(() => {
    const q = searchQuery.trim().toLowerCase();

    // Count normalized periods per bill kind to disambiguate duplicate-period items (#numero / giorno)
    const elecPeriodCounts = new Map<string, number>();
    for (const b of shareableElectricityBills) {
      if (isOctopusContractRecord(b)) continue;
      const key = b.pdfFileKey || getElectricityBillFileKey(b.invoiceNumber);
      const p = normalizeCleanPeriodLabel(b.period, b.issueDate, b.year, vaultMeta[key]?.fileName);
      elecPeriodCounts.set(p, (elecPeriodCounts.get(p) || 0) + 1);
    }

    const waterPeriodCounts = new Map<string, number>();
    for (const w of shareableWaterBills) {
      const key = w.pdfFileKey || getWaterBillFileKey(w.invoiceNumber);
      const p = normalizeCleanPeriodLabel(w.period, w.issueDate, w.year, vaultMeta[key]?.fileName);
      waterPeriodCounts.set(p, (waterPeriodCounts.get(p) || 0) + 1);
    }

    const tariPeriodCounts = new Map<string, number>();
    for (const t of shareableTariBills) {
      const p = formatTariBillDisplay(t, 1).cleanPeriod;
      tariPeriodCounts.set(p, (tariPeriodCounts.get(p) || 0) + 1);
    }

    const gseMonthCounts = new Map<string, number>();
    for (const g of shareableGsePayments) {
      const monthKey = g.paymentDate.slice(3) || String(g.year);
      gseMonthCounts.set(monthKey, (gseMonthCounts.get(monthKey) || 0) + 1);
    }

    const list: UnifiedBillShareItem[] = [
      ...shareableElectricityBills.map((b) => {
        const fileKey = b.pdfFileKey || getElectricityBillFileKey(b.invoiceNumber);
        const isContract = isOctopusContractRecord(b);
        const rawPeriod = normalizeCleanPeriodLabel(
          b.period,
          b.issueDate,
          b.year,
          vaultMeta[fileKey]?.fileName
        );
        const dupCount = isContract ? 1 : elecPeriodCounts.get(rawPeriod) || 1;
        const display = formatElectricityBillDisplay(
          b,
          isContract,
          vaultMeta[fileKey]?.fileName,
          dupCount
        );
        return {
          id: `elec_${b.invoiceNumber}`,
          kind: 'luce' as const,
          label: display.kindLabel,
          displayTitle: display.title,
          period: display.cleanPeriod,
          supplier: b.supplier,
          subtitleParts: display.subtitleParts,
          number: b.invoiceNumber,
          date: b.issueDate,
          dateMs: parseItalianDateMs(b.issueDate, b.year, b.sortKey),
          amount: b.totalPaid,
          fileKey,
          payload: buildElectricityBillSharePayload(b),
          electricityBill: b,
        };
      }),
      ...shareableWaterBills.map((w) => {
        const fileKey = w.pdfFileKey || getWaterBillFileKey(w.invoiceNumber);
        const rawPeriod = normalizeCleanPeriodLabel(
          w.period,
          w.issueDate,
          w.year,
          vaultMeta[fileKey]?.fileName
        );
        const dupCount = waterPeriodCounts.get(rawPeriod) || 1;
        const display = formatWaterBillDisplay(w, vaultMeta[fileKey]?.fileName, dupCount);
        return {
          id: `water_${w.id || w.invoiceNumber}`,
          kind: 'acqua' as const,
          label: display.kindLabel,
          displayTitle: display.title,
          period: display.cleanPeriod,
          supplier: 'AcegasApsAmga',
          subtitleParts: display.subtitleParts,
          number: w.invoiceNumber,
          date: w.issueDate,
          dateMs: parseItalianDateMs(w.issueDate, w.year),
          amount: w.totalPaid,
          fileKey,
          payload: buildWaterBillSharePayload(w),
          waterBill: w,
        };
      }),
      ...shareableTariBills.map((t) => {
        const fileKey = t.pdfFileKey || getTariBillFileKey(t.noticeNumber);
        const rawPeriod = formatTariBillDisplay(t, 1).cleanPeriod;
        const dupCount = tariPeriodCounts.get(rawPeriod) || 1;
        const display = formatTariBillDisplay(t, dupCount);
        return {
          id: `tari_${t.id || t.noticeNumber}`,
          kind: 'tari' as const,
          label: display.kindLabel,
          displayTitle: display.title,
          period: display.cleanPeriod,
          supplier: t.supplier,
          subtitleParts: display.subtitleParts,
          number: t.noticeNumber,
          date: t.issueDate || t.dueDate,
          dateMs: parseItalianDateMs(t.issueDate || t.dueDate, t.year),
          amount: t.totalPaid,
          fileKey,
          payload: buildTariBillSharePayload(t),
          tariBill: t,
        };
      }),
      ...shareableGsePayments.map((g) => {
        const monthKey = g.paymentDate.slice(3) || String(g.year);
        const dupCount = gseMonthCounts.get(monthKey) || 1;
        const display = formatGsePaymentDisplay(g, dupCount);
        return {
          id: `gse_${g.id}`,
          kind: 'gse' as const,
          label: display.kindLabel,
          displayTitle: display.title,
          period: display.cleanPeriod,
          supplier: 'GSE Scambio sul Posto',
          subtitleParts: display.subtitleParts,
          number: g.reference || g.id.slice(-8),
          date: g.paymentDate,
          dateMs: parseItalianDateMs(g.paymentDate, g.year),
          amount: g.amountEur,
          fileKey: g.attachmentFileKey || '',
          payload: buildGseSharePayload(g),
          gsePayment: g,
        };
      }),
    ];

    return list.filter((item) => {
      if (yearFilter !== 'all' && getBillRecordYear(item) !== yearFilter) {
        return false;
      }
      if (!q) return true;
      return [item.label, item.displayTitle, item.period, item.supplier, item.number, item.date].some(
        (x) => x.toLowerCase().includes(q)
      );
    });
  }, [
    shareableElectricityBills,
    shareableWaterBills,
    shareableTariBills,
    shareableGsePayments,
    yearFilter,
    searchQuery,
    vaultMeta,
  ]);

  const yearFilterOptions = useMemo(() => {
    const counts = new Map<string, number>();
    const bump = (y: string | null) => {
      if (!y) return;
      counts.set(y, (counts.get(y) || 0) + 1);
    };
    for (const row of allUnifiedDocumentRows) {
      bump(getDocumentRowYear(row.doc));
    }
    for (const b of shareableElectricityBills) {
      bump(getBillRecordYear({ date: b.issueDate, electricityBill: b }));
    }
    for (const w of shareableWaterBills) {
      bump(getBillRecordYear({ date: w.issueDate, waterBill: w }));
    }
    for (const t of shareableTariBills) {
      bump(getBillRecordYear({ date: t.issueDate || t.dueDate, tariBill: t }));
    }
    for (const g of shareableGsePayments) {
      bump(getBillRecordYear({ date: g.paymentDate, gsePayment: g }));
    }
    if (yearFilter !== 'all' && !counts.has(yearFilter)) {
      counts.set(yearFilter, 0);
    }
    return [...counts.entries()]
      .sort((a, b) => Number(b[0]) - Number(a[0]))
      .map(([year, count]) => ({ year, count }));
  }, [
    allUnifiedDocumentRows,
    shareableElectricityBills,
    shareableWaterBills,
    shareableTariBills,
    shareableGsePayments,
    yearFilter,
  ]);

  const billKindCounts = useMemo(() => {
    const counts = {
      all: searchedBills.length,
      luce: 0,
      acqua: 0,
      tari: 0,
      gse: 0,
    };
    for (const item of searchedBills) {
      counts[item.kind]++;
    }
    return counts;
  }, [searchedBills]);

  const allBillsForSharing = useMemo<UnifiedBillShareItem[]>(() => {
    const base =
      billKindFilter === 'all'
        ? searchedBills
        : searchedBills.filter((item) => item.kind === billKindFilter);

    return [...base].sort((a, b) => {
      const dateA = a.dateMs;
      const dateB = b.dateMs;

      switch (billSortBy) {
        case 'date_asc': {
          if (dateA !== dateB) {
            if (dateA === null) return 1;
            if (dateB === null) return -1;
            return dateA - dateB;
          }
          return a.displayTitle.localeCompare(b.displayTitle, 'it');
        }
        case 'amount_desc': {
          if (a.amount !== b.amount) return b.amount - a.amount;
          return (dateB ?? 0) - (dateA ?? 0);
        }
        case 'amount_asc': {
          if (a.amount !== b.amount) return a.amount - b.amount;
          return (dateB ?? 0) - (dateA ?? 0);
        }
        case 'name_asc': {
          const cmp = a.displayTitle.localeCompare(b.displayTitle, 'it');
          if (cmp !== 0) return cmp;
          return (dateB ?? 0) - (dateA ?? 0);
        }
        case 'name_desc': {
          const cmp = b.displayTitle.localeCompare(a.displayTitle, 'it');
          if (cmp !== 0) return cmp;
          return (dateB ?? 0) - (dateA ?? 0);
        }
        case 'date_desc':
        default: {
          if (dateA !== dateB) {
            if (dateA === null) return 1;
            if (dateB === null) return -1;
            return dateB - dateA;
          }
          const kindCmp = a.label.localeCompare(b.label, 'it');
          if (kindCmp !== 0) return kindCmp;
          return a.displayTitle.localeCompare(b.displayTitle, 'it');
        }
      }
    });
  }, [searchedBills, billKindFilter, billSortBy]);

  const groupedBillBuckets = useMemo(() => {
    const order: Array<{ kind: UnifiedBillShareItem['kind']; title: string }> = [
      { kind: 'luce', title: 'Luce' },
      { kind: 'acqua', title: 'Acqua' },
      { kind: 'tari', title: 'TARI' },
      { kind: 'gse', title: 'Bonifici GSE' },
    ];
    return order
      .map((entry) => {
        const items = allBillsForSharing.filter((b) => b.kind === entry.kind);
        const total = items.reduce((sum, item) => sum + item.amount, 0);
        return {
          ...entry,
          items,
          total,
        };
      })
      .filter((bucket) => bucket.items.length > 0);
  }, [allBillsForSharing]);

  const originCounts = useMemo(() => {
    const counts = {
      documenti: 0,
      lavoro: 0,
      identita: 0,
      ricerche: 0,
      macchina: 0,
    };
    for (const row of allUnifiedDocumentRows) {
      counts[row.origin.key]++;
    }
    return counts;
  }, [allUnifiedDocumentRows]);

  const categoryCounts = useMemo(() => {
    const counts = new Map<HomeDocumentCategory, number>();
    for (const cat of DOCUMENT_CATEGORIES) {
      counts.set(cat, 0);
    }
    for (const row of allUnifiedDocumentRows) {
      counts.set(row.doc.category, (counts.get(row.doc.category) || 0) + 1);
    }
    return counts;
  }, [allUnifiedDocumentRows]);

  const visibleCategoryOptions = useMemo(
    () =>
      DOCUMENT_CATEGORIES.filter(
        (cat) => (categoryCounts.get(cat) || 0) > 0 || activeTab === cat
      ),
    [categoryCounts, activeTab]
  );

  const showProductGroupingControls =
    linkedProductFilterOptions.items.length > 0 &&
    (originFilter === 'all' || originFilter === 'ricerche') &&
    activeTab !== 'bollette';

  const visibleSelectableEntries = useMemo(() => {
    const entries: Array<{
      key: string;
      folder: string;
      payload: ShareableItemPayload;
    }> = [];
    const showDocsHere =
      activeTab !== 'bollette' &&
      originFilter !== 'bollette' &&
      originFilter !== 'periodici';
    const showBillsHere =
      !expiryOnlyFilter &&
      (activeTab === 'bollette' ||
        originFilter === 'bollette' ||
        (activeTab === 'all' && originFilter === 'all'));

    if (showDocsHere) {
      for (const row of [
        ...domainDocumentBuckets.houseRows,
        ...domainDocumentBuckets.lavoroRows,
        ...domainDocumentBuckets.identitaRows,
        ...domainDocumentBuckets.productRows,
        ...domainDocumentBuckets.carRows,
      ]) {
        const folder =
          row.origin.key === 'macchina'
            ? 'Auto'
            : row.origin.key === 'ricerche'
              ? 'Prodotti'
              : row.origin.key === 'lavoro'
                ? 'Cedolini e CU'
                : row.origin.key === 'identita'
                  ? 'Identità e Anagrafe'
                  : 'Casa e Mutuo';
        entries.push({
          key: `doc:${row.rowKey}`,
          folder,
          payload: row.sharePayload,
        });
      }
    }
    if (showBillsHere) {
      for (const b of allBillsForSharing) {
        entries.push({
          key: `bill:${b.id}`,
          folder: 'Bollette',
          payload: b.payload,
        });
      }
    }
    return entries;
  }, [activeTab, originFilter, expiryOnlyFilter, domainDocumentBuckets, allBillsForSharing]);

  const selectedVisibleEntries = useMemo(
    () => visibleSelectableEntries.filter((e) => selectedItemKeys.has(e.key)),
    [visibleSelectableEntries, selectedItemKeys]
  );

  function handleSelectAllVisible() {
    setSelectionMode(true);
    setSelectedItemKeys(new Set(visibleSelectableEntries.map((e) => e.key)));
  }

  function handleClearSelection(exitMode = false) {
    setSelectedItemKeys(new Set());
    if (exitMode) setSelectionMode(false);
  }

  async function handleDownloadSelectedZip() {
    if (selectedVisibleEntries.length === 0 || batchDownloading) return;
    setBatchDownloading(true);
    setStatusNotice(null);
    try {
      const zip = new JSZip();
      const usedPaths = new Set<string>();
      const reserveUniquePath = (rawFolder: string, rawFileName: string): string => {
        const cleanFile = (rawFileName || 'documento.pdf')
          .replace(/[\\/:*?"<>|]+/g, '_')
          .trim() || 'documento.pdf';
        const dotIdx = cleanFile.lastIndexOf('.');
        const base = dotIdx > 0 ? cleanFile.slice(0, dotIdx) : cleanFile;
        const ext = dotIdx > 0 ? cleanFile.slice(dotIdx) : '';
        let candidate = `${rawFolder}/${cleanFile}`;
        let n = 2;
        while (usedPaths.has(candidate.toLowerCase())) {
          candidate = `${rawFolder}/${base} (${n})${ext}`;
          n++;
        }
        usedPaths.add(candidate.toLowerCase());
        return candidate;
      };

      for (const entry of selectedVisibleEntries) {
        let addedBinary = false;
        if (!readOnly && entry.payload.attachmentKey) {
          try {
            const stored = await getVaultFile(entry.payload.attachmentKey);
            if (stored) {
              const path = reserveUniquePath(
                entry.folder,
                stored.fileName || entry.payload.fallbackFileName
              );
              zip.file(path, await stored.blob.arrayBuffer());
              addedBinary = true;
            }
          } catch {
            // fallback cleanly to HTML summary below
          }
        }
        if (!addedBinary) {
          const path = reserveUniquePath(entry.folder, entry.payload.fallbackFileName);
          zip.file(path, entry.payload.htmlDocument);
        }
      }

      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const zipName =
        yearFilter !== 'all' ? `documenti-${yearFilter}.zip` : 'documenti-selezionati.zip';
      await triggerFileDownload(zipBlob, zipName);
      setStatusNotice(
        `Scaricati ${selectedVisibleEntries.length} documenti in ${zipName}.`
      );
    } catch (err) {
      setStatusNotice(
        err instanceof Error ? err.message : 'Errore durante la creazione dello ZIP.'
      );
    } finally {
      setBatchDownloading(false);
    }
  }

  const hasAnyActiveFilter =
    activeTab !== 'all' ||
    originFilter !== 'all' ||
    houseCategoryFilter !== 'all' ||
    productCategoryFilter !== 'all' ||
    productFilter !== 'all' ||
    yearFilter !== 'all' ||
    billKindFilter !== 'all' ||
    expiryOnlyFilter ||
    searchQuery.trim() !== '';

  function resetAllFilters() {
    setActiveTab('all');
    setOriginFilter('all');
    setHouseCategoryFilter('all');
    setProductCategoryFilter('all');
    setProductFilter('all');
    setYearFilter('all');
    setBillKindFilter('all');
    setExpiryOnlyFilter(false);
    setSearchQuery('');
  }

  function canDeleteUnifiedBill(item: UnifiedBillShareItem): boolean {
    if (readOnly) return false;
    if (item.kind === 'luce' && item.electricityBill) return Boolean(onDeleteElectricityBill);
    if (item.kind === 'acqua' && item.waterBill) return Boolean(onDeleteWaterBill);
    if (item.kind === 'tari' && item.tariBill) return Boolean(onDeleteTariBill);
    if (item.kind === 'gse' && item.gsePayment) return Boolean(onDeleteGsePayment);
    return false;
  }

  const vaultStats = useMemo(() => {
    const entries = Object.entries(vaultMeta);
    const totalFiles = entries.length;
    const cachedCount = entries.filter(([k]) => localCachedKeys.has(k)).length;
    const missingOffline = Math.max(0, totalFiles - cachedCount);
    const legacyFirestoreCount = entries.filter(
      ([, meta]) =>
        meta.origin === 'firestore' &&
        (meta.chunkCount || 0) > 0 &&
        meta.storageBackend !== 's3'
    ).length;
    const externalCount = entries.filter(
      ([, meta]) => meta.storageBackend === 's3'
    ).length;
    const encryptedCount = entries.filter(([, meta]) => Boolean(meta.encrypted)).length;
    return {
      totalFiles,
      cachedCount,
      missingOffline,
      legacyFirestoreCount,
      externalCount,
      encryptedCount,
    };
  }, [vaultMeta, localCachedKeys]);

  const unencryptedSensitiveRows = useMemo(() => {
    return allUnifiedDocumentRows.filter((row) => {
      const { doc, fileKey } = row;
      if (!fileKey) return false;
      const localFile = vaultMeta[fileKey];
      const isEnc = Boolean(doc.encrypted || localFile?.encrypted);
      if (isEnc) return false;
      return isSensitiveDocumentCandidate({
        category: doc.category,
        referenceCode: doc.referenceCode,
        title: doc.title,
        fileName: localFile?.fileName || doc.fileName,
        notes: doc.notes,
        provider: doc.provider,
      });
    });
  }, [allUnifiedDocumentRows, vaultMeta]);

  const unencryptedSensitiveDocIds = useMemo(
    () => new Set(unencryptedSensitiveRows.map((r) => r.doc.id)),
    [unencryptedSensitiveRows]
  );

  async function handleEncryptSensitiveDocuments() {
    if (readOnly || batchEncrypting) return;
    if (unencryptedSensitiveRows.length === 0) {
      setStatusNotice('Tutti i documenti sensibili risultano già cifrati con Vault E2EE.');
      return;
    }
    const ok = await ensureCanEncryptVaultFile(
      'Conferma una sola volta la tua chiave Vault precedente per cifrare in blocco i documenti sensibili esistenti.'
    );
    if (!ok) return;
    setBatchEncrypting(true);
    setStatusNotice(null);
    let encryptedCount = 0;
    let alreadyCount = 0;
    let failedCount = 0;
    try {
      const targetRows = [...unencryptedSensitiveRows];
      for (const row of targetRows) {
        const { doc, fileKey } = row;
        if (!fileKey) continue;
        try {
          const res = await encryptExistingVaultFile({
            key: fileKey,
            fallbackFileName: isMaskedEncryptedFileName(doc.fileName)
              ? `${doc.title || 'documento'}.pdf`
              : doc.fileName,
            fallbackMimeType: doc.fileMime,
            ownerUid: ownerUid || auth.currentUser?.uid,
            displayTitle: doc.title,
          });
          if (!res.stored) {
            failedCount += 1;
            continue;
          }
          if (res.alreadyEncrypted) {
            alreadyCount += 1;
          } else {
            encryptedCount += 1;
          }
          const { id: _ignoredId, ...rest } = doc;
          await onUpdateDocument(doc.id, {
            ...rest,
            fileName: res.alreadyEncrypted
              ? doc.fileName || res.stored.fileName
              : res.stored.fileName,
            fileMime: res.alreadyEncrypted
              ? doc.fileMime || res.stored.mimeType
              : res.stored.mimeType,
            fileSize: res.stored.size,
            encrypted: true,
          });
        } catch {
          failedCount += 1;
        }
      }
      await reloadVaultMeta();
      const parts: string[] = [];
      if (encryptedCount > 0) parts.push(`${encryptedCount} documenti cifrati con AES-256-GCM`);
      if (alreadyCount > 0) parts.push(`${alreadyCount} già protetti allineati`);
      if (failedCount > 0) parts.push(`${failedCount} non riusciti (file assente o errore)`);
      setStatusNotice(
        parts.length > 0
          ? `Protezione Vault completata: ${parts.join(', ')}.`
          : 'Nessun documento modificato.'
      );
    } finally {
      setBatchEncrypting(false);
    }
  }

  function formatStorageStatusLabel(localFile?: VaultFileMeta): string {
    if (!localFile) return '';
    const isPdf =
      localFile.mimeType === 'application/pdf' ||
      localFile.fileName?.toLowerCase().endsWith('.pdf');
    return isPdf ? 'PDF allegato' : 'Allegato';
  }

  function formatExpiryNotice(doc: HomeDocumentRecord): { text: string; tone: 'expired' | 'soon' | 'ok' } | null {
    if (!doc.expiryDate || isCedolinoDocument(doc)) return null;
    const ms = parseDocExpiryMs(doc.expiryDate);
    if (ms === null) return { text: `Scad. ${doc.expiryDate}`, tone: 'ok' };
    if (ms < expiryStats.todayStartMs) {
      return { text: `Scaduto (${doc.expiryDate})`, tone: 'expired' };
    }
    const diffDays = Math.ceil((ms - expiryStats.todayStartMs) / 86_400_000);
    if (diffDays <= EXPIRY_SOON_DAYS) {
      return {
        text: diffDays === 0 ? 'Scade oggi' : `Scade tra ${diffDays} gg (${doc.expiryDate})`,
        tone: 'soon',
      };
    }
    return { text: `Scad. ${doc.expiryDate}`, tone: 'ok' };
  }

  function renderBillIcon(kind: UnifiedBillShareItem['kind'], sizeClass = 'w-4 h-4') {
    if (kind === 'luce') return <Zap className={`${sizeClass} text-sky-600 dark:text-sky-400`} />;
    if (kind === 'acqua') return <Droplets className={`${sizeClass} text-cyan-600 dark:text-cyan-400`} />;
    if (kind === 'gse') return <Sun className={`${sizeClass} text-emerald-600 dark:text-emerald-400`} />;
    return <Receipt className={`${sizeClass} text-amber-600 dark:text-amber-400`} />;
  }

  function getBillIconBg(kind: UnifiedBillShareItem['kind']): string {
    if (kind === 'luce') return 'bg-sky-500/10 dark:bg-sky-400/10';
    if (kind === 'acqua') return 'bg-cyan-500/10 dark:bg-cyan-400/10';
    if (kind === 'gse') return 'bg-emerald-500/10 dark:bg-emerald-400/10';
    return 'bg-amber-500/10 dark:bg-amber-400/10';
  }

  function handleRevealImportedItem(item: SmartImportSummaryItem) {
    if (item.status === 'error') return;
    setExpiryOnlyFilter(false);
    setProductFilter('all');
    setHouseCategoryFilter('all');
    setProductCategoryFilter('all');
    setYearFilter('all');
    setBillKindFilter('all');
    setLavoroHolderFilter('all');
    setLavoroKindFilter('all');

    const targetOrigin = item.originFilter || 'all';
    if (targetOrigin === 'periodici') {
      setDomainSectionCollapsed('periodici', false);
      setActiveTab('all');
      setOriginFilter('periodici');
    } else if (targetOrigin === 'documenti') {
      setDomainSectionCollapsed('casa', false);
      setActiveTab('all');
      setOriginFilter('documenti');
    } else if (targetOrigin === 'lavoro') {
      setDomainSectionCollapsed('lavoro', false);
      setActiveTab('all');
      setOriginFilter('lavoro');
    } else if (targetOrigin === 'identita') {
      setDomainSectionCollapsed('identita', false);
      setActiveTab('all');
      setOriginFilter('identita');
    } else if (targetOrigin === 'macchina') {
      setDomainSectionCollapsed('auto', false);
      setActiveTab('all');
      setOriginFilter('macchina');
    } else if (targetOrigin === 'ricerche') {
      setDomainSectionCollapsed('prodotti', false);
      setActiveTab('ricerche');
      setOriginFilter('ricerche');
    } else if (targetOrigin === 'bollette') {
      setDomainSectionCollapsed('bollette', false);
      setActiveTab('bollette');
      setOriginFilter('bollette');
    } else {
      setActiveTab('all');
      setOriginFilter('all');
    }
    if (item.searchHint) {
      setSearchQuery(item.searchHint);
    }
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  const totalItemsCount = allUnifiedDocumentRows.length + totalShareableBillsCount;

  return (
    <div className="space-y-4 md:space-y-5 pb-10 md:pb-4">
      {/* Single shared hidden file input for Auto-Import (desktop + mobile) */}
      {!readOnly && (
        <input
          ref={smartImportInputRef}
          type="file"
          multiple
          onChange={(e) => void handleSmartImportFiles(e.target.files)}
          className="hidden"
        />
      )}

      {/* Hidden input for attaching PDF directly to any bill */}
      <input
        ref={billAttachInputRef}
        type="file"
        accept=".pdf,.png,.jpg,.jpeg,.txt"
        onChange={(e) => void handleAttachFileToBill(e.target.files)}
        className="hidden"
      />

      {/* ==================== SMARTPHONE FIRST VIEW (<768px) ==================== */}
      <DocumentsMobileView
        documents={documents}
        allUnifiedDocumentRows={allUnifiedDocumentRows}
        domainDocumentBuckets={domainDocumentBuckets}
        allBillsForSharing={allBillsForSharing}
        groupedBillBuckets={groupedBillBuckets}
        billKindCounts={billKindCounts}
        originCounts={originCounts}
        categoryCounts={categoryCounts}
        linkedProductFilterOptions={linkedProductFilterOptions}
        yearFilterOptions={yearFilterOptions}
        expiryStats={expiryStats}
        recurringTemplates={recurringTemplates}
        recurringDueCount={recurringDueCount}
        effectiveRecurringConfig={effectiveRecurringConfig}
        vaultMeta={vaultMeta}
        vaultStats={vaultStats}
        vaultStorageStatus={vaultStorageStatus}
        linkedReminderByDocId={linkedReminderByDocId}
        researches={researches}
        researchesMap={researchesMap}
        carPlate={carPlate}
        totalItemsCount={totalItemsCount}
        totalShareableBillsCount={totalShareableBillsCount}
        readOnly={readOnly}
        isGmailConnected={isGmailConnected}
        searchQuery={searchQuery}
        activeTab={activeTab}
        originFilter={originFilter}
        productFilter={productFilter}
        yearFilter={yearFilter}
        expiryOnlyFilter={expiryOnlyFilter}
        billKindFilter={billKindFilter}
        groupByProduct={groupByProduct}
        groupBillsByType={groupBillsByType}
        sortBy={sortBy}
        sortDirection={sortDirection}
        billSortBy={billSortBy}
        lavoroHolderFilter={lavoroHolderFilter}
        onChangeLavoroHolderFilter={setLavoroHolderFilter}
        lavoroKindFilter={lavoroKindFilter}
        onChangeLavoroKindFilter={setLavoroKindFilter}
        hasAnyActiveFilter={hasAnyActiveFilter}
        selectionMode={selectionMode}
        selectedItemKeys={selectedItemKeys}
        visibleSelectableEntries={visibleSelectableEntries}
        selectedVisibleEntries={selectedVisibleEntries}
        batchDownloading={batchDownloading}
        autoImporting={autoImporting}
        importProgressLabel={importProgressLabel}
        smartImportResults={smartImportResults}
        statusNotice={statusNotice}
        importLinkUrl={importLinkUrl}
        importLinkProductChoice={importLinkProductChoice}
        importLinkPickerOpen={importLinkPickerOpen}
        importLinkProductQuery={importLinkProductQuery}
        repairingWaterPeriods={repairingWaterPeriods}
        waterBillsCount={waterBills.length}
        onChangeSearchQuery={setSearchQuery}
        onSelectSegment={(seg) => {
          setExpiryOnlyFilter(false);
          setProductFilter('all');
          if (seg === 'all') {
            setActiveTab('all');
            setOriginFilter('all');
          } else if (seg === 'periodici') {
            setDomainSectionCollapsed('periodici', false);
            setActiveTab('all');
            setOriginFilter('periodici');
            setYearFilter('all');
          } else if (seg === 'documenti') {
            setDomainSectionCollapsed('casa', false);
            setActiveTab('all');
            setOriginFilter('documenti');
          } else if (seg === 'lavoro') {
            setDomainSectionCollapsed('lavoro', false);
            setActiveTab('all');
            setOriginFilter('lavoro');
          } else if (seg === 'identita') {
            setDomainSectionCollapsed('identita', false);
            setActiveTab('all');
            setOriginFilter('identita');
          } else if (seg === 'macchina') {
            setDomainSectionCollapsed('auto', false);
            setActiveTab('all');
            setOriginFilter('macchina');
          } else if (seg === 'ricerche') {
            setDomainSectionCollapsed('prodotti', false);
            setActiveTab('ricerche');
            setOriginFilter('ricerche');
          } else if (seg === 'bollette') {
            setDomainSectionCollapsed('bollette', false);
            setActiveTab('bollette');
            setOriginFilter('bollette');
          }
        }}
        onSelectCategoryTab={(cat) => {
          setExpiryOnlyFilter(false);
          setProductFilter('all');
          if (cat === 'all') {
            setActiveTab('all');
            setOriginFilter('all');
          } else {
            setActiveTab(cat);
            setOriginFilter('all');
          }
        }}
        onSelectProductFilter={(groupKey) => {
          setExpiryOnlyFilter(false);
          setActiveTab('ricerche');
          setOriginFilter('ricerche');
          setProductFilter(groupKey);
        }}
        onChangeYearFilter={setYearFilter}
        onToggleExpiryOnly={() => {
          const next = !expiryOnlyFilter;
          setExpiryOnlyFilter(next);
          if (next && (activeTab === 'bollette' || originFilter === 'bollette')) {
            setActiveTab('all');
            setOriginFilter('all');
          }
        }}
        onChangeBillKindFilter={setBillKindFilter}
        onToggleGroupByProduct={handleToggleGroupByProduct}
        onToggleGroupBillsByType={handleToggleGroupBillsByType}
        onChangeSortBy={handleChangeSortBy}
        onToggleSortDirection={handleToggleSortDirection}
        onChangeBillSortBy={handleChangeBillSortBy}
        onResetAllFilters={resetAllFilters}
        onToggleSelectionMode={setSelectionMode}
        onToggleSelectedItemKey={toggleSelectedItemKey}
        onSelectAllVisible={handleSelectAllVisible}
        onClearSelection={handleClearSelection}
        onDownloadSelectedZip={handleDownloadSelectedZip}
        onOpenStorageSheet={() => setMobileStorageSheetOpen(true)}
        onTriggerSmartImportFiles={() => smartImportInputRef.current?.click()}
        onOpenNewForm={openNewForm}
        onEditDocument={openEditForm}
        onOpenDocActionSheet={(row) => setMobileActionTarget({ kind: 'doc', row })}
        onOpenBillActionSheet={(bill) => setMobileActionTarget({ kind: 'bill', bill })}
        onPreviewDocument={openDocumentPreview}
        onPreviewBill={openBillPreview}
        onAttachBillPdf={(fileKey) => {
          setAttachingBillKey(fileKey);
          billAttachInputRef.current?.click();
        }}
        onSaveRecurringConfig={handleSaveRecurringConfig}
        onUploadForRecurringTemplate={openUploadForRecurringTemplate}
        onPreviewRawDocument={(doc) => {
          const row = allUnifiedDocumentRows.find((r) => r.doc.id === doc.id);
          if (row) {
            openDocumentPreview(row);
            return;
          }
          setPreviewTarget({
            title: doc.title,
            subtitle: `${doc.provider} · ${doc.category}`,
            attachmentKey: readOnly ? undefined : doc.attachmentKey,
            cloudUrl: doc.cloudUrl,
            fileName: resolveDocumentDisplayFileName(doc.fileName, doc.title),
            mimeType: doc.fileMime,
            sharePayload: buildDocumentSharePayload(doc),
            readOnly,
            isPayslip: isCedolinoDocument({
              title: doc.title,
              provider: doc.provider,
              referenceCode: doc.referenceCode,
              fileName: doc.fileName,
              notes: doc.notes,
            }),
            documentKind:
              getOfficialCareerDocKind({
                title: doc.title,
                provider: doc.provider,
                referenceCode: doc.referenceCode,
                fileName: doc.fileName,
                notes: doc.notes,
              }) === 'cu_cud'
                ? 'cu_cud'
                : undefined,
          });
        }}
        onDownloadRawDocument={(doc) =>
          void handleDownloadItem(buildDocumentSharePayload(doc), doc.id)
        }
        onDismissSmartImportResults={() => setSmartImportResults([])}
        onRevealImportedItem={handleRevealImportedItem}
        onDismissStatusNotice={() => setStatusNotice(null)}
        onChangeImportLinkUrl={setImportLinkUrl}
        onChangeImportLinkProductChoice={setImportLinkProductChoice}
        onToggleImportLinkPicker={setImportLinkPickerOpen}
        onChangeImportLinkProductQuery={setImportLinkProductQuery}
        onSubmitLinkImport={handleSmartImportUrl}
        onRepairWaterPeriods={handleRepairWaterPeriodsFromDocs}
        onSignIn={onSignIn}
        onConnectGmail={onConnectGmail}
        onOpenCar={onOpenCar}
        onOpenResearches={onOpenResearches}
        onOpenBills={onOpenBills}
        onOpenReminders={onOpenReminders}
        formatExpiryNotice={formatExpiryNotice}
        isPdfDocumentCandidate={isPdfDocumentCandidate}
        renderBillIcon={renderBillIcon}
        getBillIconBg={getBillIconBg}
        unencryptedSensitiveCount={unencryptedSensitiveRows.length}
        unencryptedSensitiveDocIds={unencryptedSensitiveDocIds}
        batchEncrypting={batchEncrypting}
        onEncryptSensitiveDocuments={() => void handleEncryptSensitiveDocuments()}
      />

      {/* ==================== DESKTOP HEADER (>=768px) ==================== */}
      <header className="hidden md:block space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-baseline gap-3">
              <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Archivio Documenti
              </h1>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {allUnifiedDocumentRows.length} documenti · {totalShareableBillsCount} bollette/GSE
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Casa, contratti, utenze, auto e allegati prodotto in un archivio unico sincronizzato.
            </p>
          </div>

          {!readOnly && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={autoImporting}
                onClick={() => smartImportInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 text-white bg-brand-600 hover:bg-brand-700 dark:text-slate-950 dark:bg-brand-400 dark:hover:bg-brand-300 rounded-xl shadow-xs transition-colors disabled:opacity-60"
              >
                {autoImporting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>{autoImporting ? 'Classificazione...' : 'Importa Documenti (Auto)'}</span>
              </button>
              <button
                type="button"
                disabled={autoImporting}
                onClick={() => setLinkImportOpen((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 rounded-xl border transition-colors disabled:opacity-60 ${
                  linkImportOpen
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-950 dark:border-white'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 border-slate-200 dark:border-slate-800'
                }`}
              >
                <Link2 className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
                <span>Da Link</span>
              </button>
              <button
                type="button"
                onClick={openNewForm}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Nuovo</span>
              </button>
            </div>
          )}
        </div>

        {/* Quiet Single-Line Storage & Offline Strip (no stacked cards) */}
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-2.5 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-slate-200/90 dark:border-slate-800 text-xs">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 min-w-0">
            <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300 tabular-nums">
              <Database className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400 shrink-0" />
              <span>
                Offline su questo dispositivo:{' '}
                <strong className="font-semibold text-slate-900 dark:text-slate-100">
                  {vaultStats.cachedCount}/{vaultStats.totalFiles}
                </strong>
              </span>
              {precacheProgress && precacheProgress.total > 0 && (
                <span className="text-brand-600 dark:text-brand-400 font-medium">
                  · Scarico {precacheProgress.completed}/{precacheProgress.total} ({precacheProgress.currentFileName})
                </span>
              )}
            </div>

            {!readOnly && vaultStorageStatus && (
              <>
                <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                  |
                </span>
                <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300 tabular-nums">
                  <HardDrive
                    className={`w-3.5 h-3.5 shrink-0 ${
                      vaultStorageStatus.configured
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-slate-400'
                    }`}
                  />
                  {vaultStorageStatus.configured ? (
                    <span>
                      Archivio:{' '}
                      <strong className="font-semibold text-emerald-700 dark:text-emerald-300">
                        {vaultStorageStatus.providerLabel}
                      </strong>
                      {vaultStats.legacyFirestoreCount > 0
                        ? ` · ${vaultStats.legacyFirestoreCount} da sincronizzare`
                        : ''}
                    </span>
                  ) : (
                    <span>
                      Archivio: <strong className="font-semibold text-slate-800 dark:text-slate-200">Sincronizzato</strong>
                    </span>
                  )}
                </div>
              </>
            )}
          </div>

          {!readOnly && (
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {vaultStats.totalFiles > 0 && vaultStats.missingOffline > 0 && (
                <button
                  type="button"
                  disabled={precachingAll || quotaExceeded}
                  onClick={() => void handlePrecacheAllOffline()}
                  className="inline-flex items-center gap-1.5 font-semibold text-brand-700 hover:text-brand-800 dark:text-brand-300 dark:hover:text-brand-200 transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  {precachingAll ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {precachingAll
                      ? 'Scaricamento...'
                      : `Scarica ${vaultStats.missingOffline} offline`}
                  </span>
                </button>
              )}

              {vaultStorageStatus?.configured && vaultStats.legacyFirestoreCount > 0 && (
                <button
                  type="button"
                  disabled={migratingStorage}
                  onClick={() => void handleMigrateLegacyStorage()}
                  className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 hover:text-emerald-800 dark:text-emerald-300 dark:hover:text-emerald-200 transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  {migratingStorage ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <HardDrive className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {migratingStorage && migrationProgress
                      ? `Migrazione ${migrationProgress.done}/${migrationProgress.total}...`
                      : `Sposta ${vaultStats.legacyFirestoreCount} su ${vaultStorageStatus.providerLabel}`}
                  </span>
                </button>
              )}

              {unencryptedSensitiveRows.length > 0 && (
                <>
                  <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                    |
                  </span>
                  <button
                    type="button"
                    disabled={batchEncrypting}
                    onClick={() => void handleEncryptSensitiveDocuments()}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:hover:bg-amber-500/25 dark:text-amber-300 border border-amber-200/80 dark:border-amber-500/30 font-semibold transition-colors disabled:opacity-50 whitespace-nowrap"
                  >
                    {batchEncrypting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Shield className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {batchEncrypting
                        ? 'Cifratura...'
                        : `Cifra ${unencryptedSensitiveRows.length} sensibili`}
                    </span>
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </header>

      {/* ==================== INLINE LINK IMPORT PANEL (Desktop >=768px) ==================== */}
      {linkImportOpen && !readOnly && (
        <form
          onSubmit={(e) => void handleSmartImportUrl(e)}
          className="hidden md:block bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3 shadow-xs dark:shadow-none"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Link2 className="w-4 h-4 text-brand-600 dark:text-brand-400" />
                Importa Documento da Link Online
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Incolla il link diretto a un PDF, manuale o pagina: scarica o collega il documento al prodotto giusto.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setLinkImportOpen(false)}
              className="min-w-[40px] min-h-[40px] md:min-w-0 md:min-h-0 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              aria-label="Chiudi pannello link"
            >
              <X className="w-5 h-5 md:w-4 md:h-4" />
            </button>
          </div>

          <div className="space-y-2.5">
            <div className="flex flex-col sm:flex-row gap-2.5 md:gap-2">
              <input
                type="url"
                required
                disabled={autoImporting}
                value={importLinkUrl}
                onChange={(e) => setImportLinkUrl(e.target.value)}
                placeholder="https://... (PDF, manuale o pagina prodotto)"
                className="flex-1 min-w-0 min-h-[44px] md:min-h-0 px-3.5 py-2 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-brand-500"
              />
              {researches.length > 0 && (
                <select
                  aria-label="Modalità collegamento prodotto"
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
                      setImportLinkPickerOpen(true);
                    } else {
                      setImportLinkPickerOpen(false);
                      setImportLinkProductChoice(val);
                    }
                  }}
                  className="sm:w-60 min-h-[44px] md:min-h-0 px-3 py-2 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-800 dark:text-slate-200 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-brand-500"
                >
                  <option value="auto">Riconoscimento automatico prodotto</option>
                  <option value="none">Nessun collegamento prodotto</option>
                  <option value="__pick__">
                    {importLinkProductChoice !== 'auto' && importLinkProductChoice !== 'none'
                      ? `Prodotto: ${(researchesMap.get(importLinkProductChoice)?.title || 'Selezionato').slice(0, 26)}`
                      : 'Scegli prodotto specifico...'}
                  </option>
                </select>
              )}
              <button
                type="submit"
                disabled={autoImporting || !importLinkUrl.trim()}
                className="min-h-[44px] md:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm md:text-xs font-semibold whitespace-nowrap shrink-0 text-white bg-brand-600 hover:bg-brand-700 dark:text-slate-950 dark:bg-brand-400 dark:hover:bg-brand-300 rounded-xl transition-colors disabled:opacity-60"
              >
                {autoImporting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span>{autoImporting ? 'Analisi...' : 'Importa'}</span>
              </button>
            </div>

            {researches.length > 0 && importLinkPickerOpen && (() => {
              const selectedPick =
                importLinkProductChoice !== 'auto' && importLinkProductChoice !== 'none'
                  ? researchesMap.get(importLinkProductChoice)
                  : undefined;
              const qLink = importLinkProductQuery.trim().toLowerCase();
              const filteredLinkProducts = researches
                .filter((r) => {
                  if (!qLink) return true;
                  return [r.title, r.brand, r.model, r.room ? getResearchRoomLabel(r.room) : '']
                    .filter(Boolean)
                    .some((f) => String(f).toLowerCase().includes(qLink));
                })
                .slice(0, 6);
              return (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1 min-w-0">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={importLinkProductQuery}
                        onChange={(e) => setImportLinkProductQuery(e.target.value)}
                        placeholder="Cerca prodotto per nome, marca, modello..."
                        className="w-full h-10 md:h-9 pl-8 pr-3 text-base md:text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-500"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setImportLinkPickerOpen(false);
                        if (!selectedPick) setImportLinkProductChoice('auto');
                      }}
                      className="min-h-[40px] md:min-h-0 text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 px-2.5 py-1"
                    >
                      Chiudi
                    </button>
                  </div>
                  {selectedPick && (
                    <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-brand-50 dark:bg-brand-500/15 text-xs text-brand-800 dark:text-brand-200">
                      <span className="truncate font-semibold">Selezionato: {selectedPick.title}</span>
                      <button
                        type="button"
                        onClick={() => setImportLinkProductChoice('auto')}
                        className="text-[11px] font-semibold underline shrink-0"
                      >
                        Auto
                      </button>
                    </div>
                  )}
                  <div className="divide-y divide-slate-200/70 dark:divide-slate-800 max-h-40 overflow-y-auto rounded-lg border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900">
                    {filteredLinkProducts.length === 0 ? (
                      <div className="px-3 py-2 text-xs text-slate-500">Nessun prodotto trovato.</div>
                    ) : (
                      filteredLinkProducts.map((res) => (
                        <button
                          key={res.id}
                          type="button"
                          onClick={() => {
                            setImportLinkProductChoice(res.id);
                            setImportLinkPickerOpen(false);
                          }}
                          className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-800/70 ${
                            importLinkProductChoice === res.id
                              ? 'bg-brand-50/70 dark:bg-brand-500/10 font-semibold text-brand-700 dark:text-brand-300'
                              : 'text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          <span className="truncate">{res.title}</span>
                          <span className="text-[11px] text-slate-400 shrink-0 truncate max-w-[120px]">
                            {[res.brand, res.model].filter(Boolean).join(' · ')}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
        </form>
      )}

      <div className="hidden md:block space-y-4">
        <AccessUnlockBanner
          isSignedIn={!readOnly}
          isGmailConnected={isGmailConnected}
          onSignIn={onSignIn}
          onConnectGmail={onConnectGmail}
          pageName="Documenti"
          unlockedFeatures={[
            'Importazione automatica da file o da link: riconosce bollette, documenti casa e abbina i prodotti esistenti',
            'Vista unica di tutti gli allegati (Casa, Bollette & GSE, Prodotti, Auto)',
            'Apri, Scarica, Condividi o Elimina ogni file da qualsiasi dispositivo',
          ]}
          gmailFeatures={[
            'Archiviazione automatica dei PDF bollette ricevuti in Gmail',
          ]}
        />

        {/* ==================== STATUS & IMPORT PROGRESS NOTICES ==================== */}
        {importProgressLabel && (
          <div className="bg-brand-50 dark:bg-brand-500/10 border border-brand-200 dark:border-brand-500/30 rounded-xl px-4 py-2.5 text-xs text-brand-800 dark:text-brand-200 flex items-center gap-2.5">
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            <span className="truncate">{importProgressLabel}</span>
          </div>
        )}

        {smartImportResults.length > 0 && (() => {
          const hasError = smartImportResults.some((item) => item.status === 'error');
          const hasDuplicate = smartImportResults.some((item) => item.status === 'duplicate');
          const borderClass = hasError
            ? 'border-rose-200 dark:border-rose-500/35'
            : hasDuplicate
              ? 'border-amber-200 dark:border-amber-500/35'
              : 'border-emerald-200 dark:border-emerald-500/35';
          return (
            <div className={`bg-white dark:bg-slate-900 border ${borderClass} rounded-2xl p-4 space-y-2.5 shadow-xs dark:shadow-none`}>
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  {hasError ? (
                    <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                  ) : hasDuplicate ? (
                    <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  )}
                  <span>
                    Esito importazione ({smartImportResults.length}{' '}
                    {smartImportResults.length === 1 ? 'file' : 'file'})
                  </span>
                </div>
                <button
                  type="button"
                  aria-label="Chiudi riepilogo importazione"
                  onClick={() => setSmartImportResults([])}
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {smartImportResults.map((item, idx) => (
                  <div
                    key={`${item.fileName}_${idx}`}
                    className="py-2 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="font-semibold text-slate-800 dark:text-slate-100 break-words">
                        {item.fileName}
                      </div>
                      <div
                        className={`flex flex-wrap items-center gap-1.5 leading-snug ${
                          item.status === 'ok'
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : item.status === 'duplicate'
                              ? 'text-amber-700 dark:text-amber-300'
                              : 'text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-200">
                          {item.destination}
                        </span>
                        <span>{item.detail}</span>
                      </div>
                    </div>
                    {item.status !== 'error' && (
                      <button
                        type="button"
                        onClick={() => handleRevealImportedItem(item)}
                        className="min-h-[32px] px-3 rounded-lg border border-emerald-300 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/15 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 text-emerald-800 dark:text-emerald-200 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 self-start sm:self-center transition-colors"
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

        {statusNotice && (() => {
          const isErrorNotice =
            /non riuscit|errore|esaurit|mancant|insufficient|disattiva|configura prima/i.test(
              statusNotice
            );
          const isWarningNotice = !isErrorNotice && /parzial|interrott/i.test(statusNotice);
          const noticeToneClass = isErrorNotice
            ? 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30 text-rose-800 dark:text-rose-200'
            : isWarningNotice
              ? 'bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-200'
              : 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-200';
          return (
            <div className={`border rounded-xl px-4 py-2.5 text-xs flex items-center justify-between gap-2 ${noticeToneClass}`}>
              <span>{statusNotice}</span>
              <button
                type="button"
                aria-label="Chiudi avviso"
                onClick={() => setStatusNotice(null)}
                className="min-w-[36px] min-h-[36px] md:min-w-0 md:min-h-0 flex items-center justify-center opacity-70 hover:opacity-100 shrink-0"
              >
                <X className="w-4 h-4 md:w-3.5 md:h-3.5" />
              </button>
            </div>
          );
        })()}
      </div>

      {/* ==================== DESKTOP UNIFIED COMMAND BAR (>=768px) ==================== */}
      <div className="hidden md:flex flex-col gap-2.5">
        {/* Row 1: Segmented Origin Control + Sort / Grouping / View Mode */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center p-1 rounded-xl bg-slate-100/90 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 max-w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button
              type="button"
              onClick={() => {
                setActiveTab('all');
                setOriginFilter('all');
                setProductFilter('all');
                setExpiryOnlyFilter(false);
              }}
              className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap tabular-nums ${
                activeTab === 'all' && originFilter === 'all' && productFilter === 'all' && !expiryOnlyFilter
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Tutti ({totalItemsCount})
            </button>

            <button
              type="button"
              onClick={() => {
                setDomainSectionCollapsed('periodici', false);
                setActiveTab('all');
                setOriginFilter('periodici');
                setProductFilter('all');
                setYearFilter('all');
                setExpiryOnlyFilter(false);
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap tabular-nums ${
                originFilter === 'periodici'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <CalendarClock className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
              Periodici ({recurringTemplates.length})
            </button>

            <button
              type="button"
              onClick={() => {
                setDomainSectionCollapsed('casa', false);
                setOriginFilter('documenti');
                setProductFilter('all');
                setExpiryOnlyFilter(false);
                if (activeTab === 'bollette' || activeTab === 'ricerche') setActiveTab('all');
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap tabular-nums ${
                originFilter === 'documenti'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Building2 className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              Casa & Mutuo ({originCounts.documenti})
            </button>

            <button
              type="button"
              onClick={() => {
                setDomainSectionCollapsed('lavoro', false);
                setOriginFilter('lavoro');
                setProductFilter('all');
                setExpiryOnlyFilter(false);
                if (activeTab === 'bollette' || activeTab === 'ricerche') setActiveTab('all');
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap tabular-nums ${
                originFilter === 'lavoro'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Briefcase className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              Cedolini & CU ({originCounts.lavoro})
            </button>

            <button
              type="button"
              onClick={() => {
                setDomainSectionCollapsed('identita', false);
                setOriginFilter('identita');
                setProductFilter('all');
                setExpiryOnlyFilter(false);
                if (activeTab === 'bollette' || activeTab === 'ricerche') setActiveTab('all');
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap tabular-nums ${
                originFilter === 'identita'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
              Identità ({originCounts.identita})
            </button>

            <button
              type="button"
              onClick={() => {
                setDomainSectionCollapsed('auto', false);
                setOriginFilter('macchina');
                setProductFilter('all');
                setExpiryOnlyFilter(false);
                if (activeTab === 'bollette' || activeTab === 'ricerche') setActiveTab('all');
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap tabular-nums ${
                originFilter === 'macchina'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Car className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              Auto ({originCounts.macchina})
            </button>

            <button
              type="button"
              onClick={() => {
                setDomainSectionCollapsed('prodotti', false);
                setActiveTab('ricerche');
                setOriginFilter('ricerche');
                setExpiryOnlyFilter(false);
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap tabular-nums ${
                activeTab === 'ricerche' || originFilter === 'ricerche'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
              Prodotti ({originCounts.ricerche})
            </button>

            <button
              type="button"
              onClick={() => {
                setDomainSectionCollapsed('bollette', false);
                setActiveTab('bollette');
                setOriginFilter('bollette');
                setProductFilter('all');
                setExpiryOnlyFilter(false);
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap tabular-nums ${
                activeTab === 'bollette' || originFilter === 'bollette'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Receipt className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              Bollette ({totalShareableBillsCount})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex items-center p-1 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-100/90 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => handleChangeViewMode('list')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors ${
                  viewMode === 'list'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                Elenco
              </button>
              <button
                type="button"
                onClick={() => handleChangeViewMode('grid')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Griglia
              </button>
            </div>

            {visibleSelectableEntries.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  if (selectionMode) {
                    handleClearSelection(true);
                  } else {
                    setSelectionMode(true);
                  }
                }}
                aria-pressed={selectionMode}
                className={`h-9 inline-flex items-center gap-1.5 px-3 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap ${
                  selectionMode
                    ? 'bg-brand-600 text-white border-brand-600 dark:bg-brand-400 dark:text-slate-950 dark:border-brand-400'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <CheckSquare className="w-3.5 h-3.5" />
                <span>{selectionMode ? `Selezione (${selectedVisibleEntries.length})` : 'Seleziona'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Row 2: Search, Year, Expiries & Reset */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[240px] max-w-md">
            <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cerca documento, prodotto, bolletta..."
              className="w-full h-11 md:h-9 pl-9 md:pl-8 pr-8 md:pr-7 text-base md:text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-brand-500"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Svuota ricerca"
                onClick={() => setSearchQuery('')}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {yearFilterOptions.length > 0 && (
            <div className="inline-flex items-center h-11 md:h-9 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-2.5 gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <select
                aria-label="Filtra per anno"
                value={yearFilter}
                onChange={(e) => setYearFilter(e.target.value)}
                className="text-base md:text-xs font-medium bg-transparent text-slate-700 dark:text-slate-200 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none pr-1"
              >
                <option value="all">Tutti gli anni</option>
                {yearFilterOptions.map((opt) => (
                  <option key={opt.year} value={opt.year}>
                    {opt.year} ({opt.count})
                  </option>
                ))}
              </select>
            </div>
          )}

          {(expiryStats.totalAttentionCount > 0 || expiryOnlyFilter) && (
            <button
              type="button"
              onClick={() => {
                const next = !expiryOnlyFilter;
                setExpiryOnlyFilter(next);
                if (next && (activeTab === 'bollette' || originFilter === 'bollette')) {
                  setActiveTab('all');
                  setOriginFilter('all');
                }
              }}
              className={`h-9 inline-flex items-center gap-1.5 px-3 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap tabular-nums ${
                expiryOnlyFilter
                  ? 'bg-rose-600 text-white border-rose-600 dark:bg-rose-500 dark:border-rose-500'
                  : 'bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Scadenze ({expiryStats.totalAttentionCount})</span>
            </button>
          )}

          {hasAnyActiveFilter && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="h-9 inline-flex items-center gap-1 px-2.5 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white rounded-xl transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              Azzera
            </button>
          )}
        </div>
      </div>

      {/* ==================== BATCH SELECTION BAR (Desktop >=768px) ==================== */}
      {(selectionMode || (yearFilter !== 'all' && visibleSelectableEntries.length > 0)) && (
        <div className="hidden md:flex bg-brand-50/85 dark:bg-brand-950/35 border border-brand-200 dark:border-brand-500/35 rounded-2xl px-3.5 sm:px-4 py-2.5 flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-brand-900 dark:text-brand-100 tabular-nums">
            <CheckSquare className="w-4 h-4 text-brand-600 dark:text-brand-400 shrink-0" />
            <span>
              {selectionMode
                ? `${selectedVisibleEntries.length} di ${visibleSelectableEntries.length} selezionati`
                : `Anno ${yearFilter} · ${visibleSelectableEntries.length} documenti trovati`}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {visibleSelectableEntries.length > 0 && (
              <button
                type="button"
                onClick={handleSelectAllVisible}
                className="min-h-[40px] md:min-h-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-brand-800 dark:text-brand-200 bg-white dark:bg-slate-900 border border-brand-300 dark:border-brand-500/40 hover:bg-brand-100/60 dark:hover:bg-brand-500/20 rounded-xl transition-colors"
              >
                <CheckSquare className="w-3.5 h-3.5" />
                <span>
                  {yearFilter !== 'all'
                    ? `Seleziona tutti ${yearFilter} (${visibleSelectableEntries.length})`
                    : `Seleziona tutti (${visibleSelectableEntries.length})`}
                </span>
              </button>
            )}
            {selectedVisibleEntries.length > 0 && (
              <>
                <button
                  type="button"
                  disabled={batchDownloading}
                  onClick={() => void handleDownloadSelectedZip()}
                  className="min-h-[40px] md:min-h-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white dark:text-slate-950 bg-brand-600 hover:bg-brand-700 dark:bg-brand-400 dark:hover:bg-brand-300 rounded-xl transition-colors disabled:opacity-50"
                >
                  {batchDownloading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>Scarica ZIP ({selectedVisibleEntries.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleClearSelection(false)}
                  className="min-h-[40px] md:min-h-0 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-xl transition-colors"
                >
                  Deseleziona
                </button>
              </>
            )}
            {selectionMode && (
              <button
                type="button"
                onClick={() => handleClearSelection(true)}
                className="min-h-[40px] md:min-h-0 px-2.5 py-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-xl transition-colors"
              >
                Chiudi
              </button>
            )}
          </div>
        </div>
      )}

      {/* ==================== DESKTOP MAIN CONTENT AREA (>=768px) ==================== */}
      <div className="hidden md:block">
      {(() => {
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
        const hasAnyContent =
          showRecurringSection ||
          (showDocsSection &&
            (domainDocumentBuckets.baseHouseRows.length > 0 ||
              domainDocumentBuckets.lavoroRows.length > 0 ||
              domainDocumentBuckets.identitaRows.length > 0 ||
              domainDocumentBuckets.baseProductRows.length > 0 ||
              domainDocumentBuckets.carRows.length > 0)) ||
          (showBillsSection &&
            (searchedBills.length > 0 || allBillsForSharing.length > 0));

        const renderMobileDocsList = (
          rows: UnifiedDocumentRow[],
          hideLinkedProduct = false,
          insideGroupContainer = false
        ) => (
          <div
            className={
              insideGroupContainer
                ? 'md:hidden divide-y divide-slate-100 dark:divide-slate-800/80'
                : 'md:hidden bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden'
            }
          >
            {rows.map((row) => {
              const { doc, origin, fileKey, sharePayload } = row;
              const catStyle = CATEGORY_ICON_STYLE[doc.category] || CATEGORY_ICON_STYLE.Altro;
              const CatIcon = catStyle.icon;
              const localFile = fileKey ? vaultMeta[fileKey] : undefined;
              const canOpen = Boolean(
                (!readOnly && (localFile || doc.fileName || doc.attachmentKey)) || doc.cloudUrl
              );
              const openBusyKey = fileKey || doc.cloudUrl || doc.id;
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
              const isCuCompact = getOfficialCareerDocKind(doc) === 'cu_cud';
              const isLavoroCompact = isCedolinoDocument(doc) || isCuCompact;
              const scopedTitle = isCedolinoDocument(doc)
                ? formatDisplayCedolinoTitle(rawScopedTitle)
                : isCuCompact
                  ? formatDisplayCuTitle(rawScopedTitle)
                  : rawScopedTitle;
              const displayNotes = formatDisplayDocumentNotes(doc.notes);
              const lavoroHolderForRow = isLavoroCompact ? resolveLavoroHolder(doc) : null;
              const lavoroHolderLabelCompact = lavoroHolderForRow
                ? formatCedolinoHolderLabel(lavoroHolderForRow)
                : '';
              const showLavoroHolderCompact =
                Boolean(lavoroHolderLabelCompact) &&
                !scopedTitle.toLowerCase().includes(lavoroHolderLabelCompact.toLowerCase());
              const displayProvider =
                lavoroHolderForRow &&
                (!doc.provider?.trim() || isCorruptedPayslipCompanyLabel(doc.provider))
                  ? cedolinoHolderConfigs[lavoroHolderForRow]?.provider || doc.provider || ''
                  : doc.provider;
              const providerRedundantInGroup =
                hideLinkedProduct &&
                origin.isApplianceOrArticle &&
                Boolean(displayProvider?.trim()) &&
                origin.groupTitle
                  .toLowerCase()
                  .startsWith(displayProvider.trim().toLowerCase());
              const showCategoryInMeta =
                origin.key !== 'lavoro' &&
                (!(hideLinkedProduct && origin.isApplianceOrArticle) ||
                  (doc.category !== 'Altro' && doc.category !== origin.attachmentTypeLabel));
              const metaItems: string[] = [];
              if (!providerRedundantInGroup && displayProvider) metaItems.push(displayProvider);
              if (origin.isApplianceOrArticle && !hideLinkedProduct) {
                metaItems.push(origin.groupTitle);
              } else if (showCategoryInMeta) {
                metaItems.push(doc.category);
              }
              if (
                origin.attachmentTypeLabel &&
                !(isCuCompact && /^cu\b/i.test(scopedTitle.trim()))
              ) {
                metaItems.push(origin.attachmentTypeLabel);
              }
              if (showLavoroHolderCompact) metaItems.push(lavoroHolderLabelCompact);
              if (cleanRef) metaItems.push(`#${cleanRef}`);
              if (doc.issueDate) metaItems.push(doc.issueDate);

              const selectKey = `doc:${row.rowKey}`;
              const isRowSelected = selectedItemKeys.has(selectKey);
              return (
                <div
                  key={row.rowKey}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    if (selectionMode) {
                      toggleSelectedItemKey(selectKey);
                      return;
                    }
                    if (canOpen) {
                      openDocumentPreview(row);
                    } else {
                      setMobileActionTarget({ kind: 'doc', row });
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      if (selectionMode) {
                        toggleSelectedItemKey(selectKey);
                        return;
                      }
                      if (canOpen) {
                        openDocumentPreview(row);
                      } else {
                        setMobileActionTarget({ kind: 'doc', row });
                      }
                    }
                  }}
                  className={`px-3.5 py-3 flex items-center gap-2.5 active:bg-slate-50 dark:active:bg-slate-800/40 transition-colors cursor-pointer ${
                    selectionMode && isRowSelected ? 'bg-brand-50/50 dark:bg-brand-500/10' : ''
                  }`}
                >
                  {selectionMode && (
                    <span
                      aria-hidden="true"
                      className={`shrink-0 ${
                        isRowSelected
                          ? 'text-brand-600 dark:text-brand-400'
                          : 'text-slate-300 dark:text-slate-600'
                      }`}
                    >
                      {isRowSelected ? (
                        <CheckSquare className="w-5 h-5" />
                      ) : (
                        <Square className="w-5 h-5" />
                      )}
                    </span>
                  )}
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${catStyle.surfaceBg}`}
                  >
                    {origin.isApplianceOrArticle && !hideLinkedProduct && origin.imageUrl ? (
                      <img
                        src={origin.imageUrl}
                        alt=""
                        className="w-9 h-9 rounded-lg object-cover bg-white"
                      />
                    ) : (
                      <CatIcon className={`w-4 h-4 ${catStyle.iconColor}`} />
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-start gap-1.5">
                      <h3 className="text-[14px] sm:text-[15px] font-bold text-slate-900 dark:text-slate-100 leading-snug break-words min-w-0">
                        {scopedTitle}
                      </h3>
                      {doc.pinned && (
                        <Star
                          aria-label="In evidenza"
                          className="w-3.5 h-3.5 fill-amber-500 text-amber-500 shrink-0 mt-1"
                        />
                      )}
                    </div>

                    {(metaItems.length > 0 || localFile || doc.cloudUrl || expiryNotice) && (
                      <div className="text-xs flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-slate-500 dark:text-slate-400 leading-snug tabular-nums">
                        {metaItems.map((item, idx) => (
                          <React.Fragment key={`${row.rowKey}-mm-${idx}`}>
                            {idx > 0 && <span aria-hidden="true">·</span>}
                            <span
                              className={
                                idx === 0 && !providerRedundantInGroup
                                  ? 'font-medium text-brand-700 dark:text-brand-300'
                                  : undefined
                              }
                            >
                              {item}
                            </span>
                          </React.Fragment>
                        ))}
                        {localFile ? (
                          <>
                            {metaItems.length > 0 && <span aria-hidden="true">·</span>}
                            <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                              <FileCheck2 className="w-3 h-3 text-emerald-600/85 dark:text-emerald-400/85 shrink-0" />
                              {formatStorageStatusLabel(localFile)}
                            </span>
                          </>
                        ) : doc.attachmentKey && !readOnly ? (
                          <>
                            {metaItems.length > 0 && <span aria-hidden="true">·</span>}
                            <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                              <FileCheck2 className="w-3 h-3 text-emerald-600/85 dark:text-emerald-400/85 shrink-0" />
                              {doc.fileMime === 'application/pdf' || /\.pdf$/i.test(doc.fileName || '')
                                ? 'PDF'
                                : 'File'}
                              {doc.fileSize ? ` · ${formatFileSize(doc.fileSize)}` : ''}
                            </span>
                          </>
                        ) : doc.cloudUrl ? (
                          <>
                            {metaItems.length > 0 && <span aria-hidden="true">·</span>}
                            <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                              <Link2 className="w-3 h-3 text-sky-600/85 dark:text-sky-400/85 shrink-0" />
                              Link
                            </span>
                          </>
                        ) : null}
                        {expiryNotice && (
                          <>
                            {(metaItems.length > 0 || localFile || doc.cloudUrl) && (
                              <span aria-hidden="true">·</span>
                            )}
                            <span
                              className={
                                expiryNotice.tone === 'expired'
                                  ? 'font-semibold text-rose-600 dark:text-rose-400'
                                  : expiryNotice.tone === 'soon'
                                    ? 'font-semibold text-amber-600 dark:text-amber-400'
                                    : 'text-slate-500 dark:text-slate-400'
                              }
                            >
                              {expiryNotice.text}
                            </span>
                          </>
                        )}
                      </div>
                    )}

                    {displayNotes && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                        {displayNotes}
                      </p>
                    )}

                    {((origin.key === 'macchina' && onOpenCar) ||
                      (linkedReminderByDocId.has(doc.id) && onOpenReminders)) && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        {origin.key === 'macchina' && onOpenCar && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenCar();
                            }}
                            onKeyDown={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-sky-50 text-sky-700 hover:bg-sky-100 dark:bg-sky-500/15 dark:text-sky-300 border border-sky-200/80 dark:border-sky-500/30"
                          >
                            <Car className="w-3 h-3" />
                            <span>Auto {carPlate}</span>
                          </button>
                        )}
                        {linkedReminderByDocId.has(doc.id) && onOpenReminders && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenReminders(linkedReminderByDocId.get(doc.id)?.id);
                            }}
                            onKeyDown={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-amber-50 text-amber-800 hover:bg-amber-100 dark:bg-amber-500/15 dark:text-amber-300 border border-amber-200/80 dark:border-amber-500/30"
                          >
                            <Bell className="w-3 h-3" />
                            <span>In Promemoria</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    aria-label={`Azioni per ${scopedTitle}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setMobileActionTarget({ kind: 'doc', row });
                    }}
                    onKeyDown={(e) => e.stopPropagation()}
                    className="min-w-[38px] min-h-[44px] -mr-2 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200 rounded-xl shrink-0"
                  >
                    <MoreHorizontal className="w-5 h-5" />
                  </button>
                </div>
              );
            })}
          </div>
        );

        const renderDesktopDocsList = (rows: UnifiedDocumentRow[], hideLinkedOriginColumn = false) => (
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {rows.map((row) => {
              const { doc, origin, fileKey, sharePayload, editable, deletable } = row;
              const catStyle = CATEGORY_ICON_STYLE[doc.category] || CATEGORY_ICON_STYLE.Altro;
              const CatIcon = catStyle.icon;
              const localFile = fileKey ? vaultMeta[fileKey] : undefined;
              const canOpen = Boolean(
                (!readOnly && (localFile || doc.fileName || doc.attachmentKey)) || doc.cloudUrl
              );
              const openBusyKey = fileKey || doc.cloudUrl || doc.id;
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
                hideLinkedOriginColumn && origin.isApplianceOrArticle
                  ? formatScopedDocumentTitle(doc.title, origin.groupTitle)
                  : doc.title;
              const isCuList = getOfficialCareerDocKind(doc) === 'cu_cud';
              const isLavoroList = isCedolinoDocument(doc) || isCuList;
              const scopedTitle = isCedolinoDocument(doc)
                ? formatDisplayCedolinoTitle(rawScopedTitle)
                : isCuList
                  ? formatDisplayCuTitle(rawScopedTitle)
                  : rawScopedTitle;
              const lavoroHolderList = isLavoroList ? resolveLavoroHolder(doc) : null;
              const cedolinoHolderLabel = lavoroHolderList
                ? formatCedolinoHolderLabel(lavoroHolderList)
                : '';
              const showCedolinoHolderMeta =
                Boolean(cedolinoHolderLabel) &&
                !scopedTitle.toLowerCase().includes(cedolinoHolderLabel.toLowerCase());
              const displayNotes = formatDisplayDocumentNotes(doc.notes);
              const providerRedundantInGroup =
                hideLinkedOriginColumn &&
                origin.isApplianceOrArticle &&
                Boolean(doc.provider?.trim()) &&
                origin.groupTitle
                  .toLowerCase()
                  .startsWith(doc.provider.trim().toLowerCase());
              const showCategoryInMeta =
                origin.key !== 'lavoro' &&
                (!(hideLinkedOriginColumn && origin.isApplianceOrArticle) ||
                  (doc.category !== 'Altro' && doc.category !== origin.attachmentTypeLabel));
              const compactProductListRow =
                hideLinkedOriginColumn && origin.isApplianceOrArticle;

              const selectKey = `doc:${row.rowKey}`;
              const isRowSelected = selectedItemKeys.has(selectKey);
              return (
                <div
                  key={row.rowKey}
                  className={`group px-4 ${
                    compactProductListRow ? 'py-2.5' : 'py-3.5'
                  } flex items-center justify-between gap-4 transition-colors ${
                    selectionMode && isRowSelected
                      ? 'bg-brand-50/55 dark:bg-brand-500/10'
                      : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/30'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {selectionMode && (
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={isRowSelected}
                        aria-label={`Seleziona ${scopedTitle}`}
                        onClick={() => toggleSelectedItemKey(selectKey)}
                        className={`p-1 -ml-1 rounded-lg transition-colors shrink-0 ${
                          isRowSelected
                            ? 'text-brand-600 dark:text-brand-400'
                            : 'text-slate-300 hover:text-slate-500 dark:text-slate-600 dark:hover:text-slate-400'
                        }`}
                      >
                        {isRowSelected ? (
                          <CheckSquare className="w-4 h-4" />
                        ) : (
                          <Square className="w-4 h-4" />
                        )}
                      </button>
                    )}
                    <div
                      className={`${
                        compactProductListRow ? 'w-9 h-9 rounded-lg' : 'w-10 h-10 rounded-xl'
                      } flex items-center justify-center shrink-0 ${catStyle.surfaceBg}`}
                    >
                      {origin.isApplianceOrArticle && !hideLinkedOriginColumn && origin.imageUrl ? (
                        <img
                          src={origin.imageUrl}
                          alt=""
                          className="w-10 h-10 rounded-xl object-cover bg-white"
                        />
                      ) : (
                        <CatIcon className={`w-4 h-4 ${catStyle.iconColor}`} />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-2 min-w-0">
                        {doc.pinned &&
                          (!readOnly && editable ? (
                            <button
                              type="button"
                              onClick={() => void handleTogglePinned(doc)}
                              title="Rimuovi dai preferiti"
                              aria-label="Rimuovi dai preferiti"
                              className="p-0.5 -m-0.5 rounded text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-500/15 transition-colors shrink-0"
                            >
                              <Star className="w-3.5 h-3.5 fill-amber-500" />
                            </button>
                          ) : (
                            <Star
                              aria-label="In evidenza"
                              className="w-3.5 h-3.5 fill-amber-500 text-amber-500 shrink-0"
                            />
                          ))}
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {scopedTitle}
                        </h3>
                        {expiryNotice && (
                          <span
                            className={`text-[11px] font-medium whitespace-nowrap shrink-0 tabular-nums ${
                              expiryNotice.tone === 'expired'
                                ? 'text-rose-600 dark:text-rose-400'
                                : expiryNotice.tone === 'soon'
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-slate-400 dark:text-slate-500'
                            }`}
                          >
                            · {expiryNotice.text}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {(() => {
                          const displayProv =
                            lavoroHolderList &&
                            (!doc.provider?.trim() || isCorruptedPayslipCompanyLabel(doc.provider))
                              ? cedolinoHolderConfigs[lavoroHolderList]?.provider || doc.provider || ''
                              : doc.provider;
                          const showAttachmentTypeList =
                            Boolean(origin.attachmentTypeLabel) &&
                            !(isCuList && /^cu\b/i.test(scopedTitle.trim()));
                          return (
                            <>
                              {!providerRedundantInGroup && displayProv && (
                                <span className="font-medium text-slate-700 dark:text-slate-300">
                                  {displayProv}
                                </span>
                              )}
                              {showCategoryInMeta && (
                                <>
                                  {!providerRedundantInGroup && displayProv && (
                                    <span aria-hidden="true">·</span>
                                  )}
                                  <span>{doc.category}</span>
                                </>
                              )}
                              {!hideLinkedOriginColumn && origin.isApplianceOrArticle && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-slate-700 dark:text-slate-300">
                                    {origin.groupTitle}
                                  </span>
                                </>
                              )}
                              {showAttachmentTypeList && (
                                <>
                                  {(showCategoryInMeta || (!providerRedundantInGroup && displayProv)) && (
                                    <span aria-hidden="true">·</span>
                                  )}
                                  <span>{origin.attachmentTypeLabel}</span>
                                </>
                              )}
                              {!origin.isApplianceOrArticle && origin.key === 'macchina' && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{origin.label}</span>
                                </>
                              )}
                              {showCedolinoHolderMeta && (
                                <>
                                  {(showCategoryInMeta ||
                                    (!providerRedundantInGroup && displayProv) ||
                                    showAttachmentTypeList) && (
                                    <span aria-hidden="true">·</span>
                                  )}
                                  <span className="font-semibold text-brand-700 dark:text-brand-300">
                                    {cedolinoHolderLabel}
                                  </span>
                                </>
                              )}
                            </>
                          );
                        })()}
                        {cleanRef && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono">#{cleanRef}</span>
                          </>
                        )}
                        {doc.issueDate && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{doc.issueDate}</span>
                          </>
                        )}
                        {localFile ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                              {doc.encrypted || localFile.encrypted ? (
                                <>
                                  <ShieldCheck className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                                  <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                                    Protetto E2EE
                                  </span>
                                </>
                              ) : unencryptedSensitiveDocIds.has(doc.id) ? (
                                <>
                                  <Unlock className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                                  <span className="text-amber-700 dark:text-amber-300 font-medium">
                                    Sensibile non cifrato
                                  </span>
                                </>
                              ) : (
                                <>
                                  <FileCheck2 className="w-3 h-3 text-emerald-600/85 dark:text-emerald-400/85" />
                                  {formatStorageStatusLabel(localFile)}
                                </>
                              )}
                            </span>
                          </>
                        ) : doc.cloudUrl ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                              <Link2 className="w-3 h-3 text-sky-600/85 dark:text-sky-400/85" />
                              Link esterno
                            </span>
                          </>
                        ) : null}
                      </div>

                      {displayNotes && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-2xl">
                          {displayNotes}
                        </p>
                      )}

                      {((origin.key === 'macchina' && onOpenCar) ||
                        (linkedReminderByDocId.has(doc.id) && onOpenReminders)) && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          {origin.key === 'macchina' && onOpenCar && (
                            <button
                              type="button"
                              onClick={onOpenCar}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-sky-50 text-sky-700 hover:bg-sky-100 dark:bg-sky-500/15 dark:text-sky-300 dark:hover:bg-sky-500/25 border border-sky-200/80 dark:border-sky-500/30 transition-colors"
                            >
                              <Car className="w-3 h-3" />
                              <span>Auto {carPlate}</span>
                            </button>
                          )}
                          {linkedReminderByDocId.has(doc.id) && onOpenReminders && (
                            <button
                              type="button"
                              onClick={() => onOpenReminders(linkedReminderByDocId.get(doc.id)?.id)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-amber-50 text-amber-800 hover:bg-amber-100 dark:bg-amber-500/15 dark:text-amber-300 dark:hover:bg-amber-500/25 border border-amber-200/80 dark:border-amber-500/30 transition-colors"
                            >
                              <Bell className="w-3 h-3" />
                              <span>In Promemoria</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0 whitespace-nowrap">
                    {canOpen && (
                      <button
                        type="button"
                        disabled={openingAttachmentKey === openBusyKey}
                        onClick={() =>
                          void handleOpenAttachment(
                            readOnly ? undefined : fileKey,
                            doc.cloudUrl,
                            resolveDocumentDisplayFileName(doc.fileName, doc.title)
                          )
                        }
                        title="Apri in nuova scheda"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-brand-700 dark:text-brand-300 hover:bg-brand-50 dark:hover:bg-brand-500/15 rounded-lg transition-colors disabled:opacity-50"
                      >
                        {openingAttachmentKey === openBusyKey ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <ExternalLink className="w-3.5 h-3.5" />
                        )}
                        <span>Apri</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={downloadingKey === row.rowKey}
                      onClick={() => void handleDownloadItem(sharePayload, row.rowKey)}
                      title="Scarica"
                      aria-label="Scarica"
                      className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-50"
                    >
                      {downloadingKey === row.rowKey ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Download className="w-4 h-4" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setShareItem(sharePayload)}
                      title="Condividi"
                      aria-label="Condividi"
                      className="p-2 text-slate-500 hover:text-brand-600 dark:text-slate-400 dark:hover:text-brand-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded-lg transition-colors"
                    >
                      <Share2 className="w-4 h-4" />
                    </button>

                    {!readOnly &&
                      editable &&
                      isPdfDocumentCandidate(doc, localFile) &&
                      !isCedolinoDocument(doc) &&
                      Boolean(multilingualPdfMap[doc.id]) && (
                      <button
                        type="button"
                        onClick={() => openPdfTrimForDocument(doc, fileKey)}
                        title="Estrai solo pagine in italiano + copertina (riduci dimensione PDF)"
                        aria-label="Estrai solo italiano da PDF"
                        className="p-2 text-slate-500 hover:text-brand-600 dark:text-slate-400 dark:hover:text-brand-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded-lg transition-colors"
                      >
                        <Scissors className="w-4 h-4" />
                      </button>
                    )}

                    {!readOnly && editable && (
                      <button
                        type="button"
                        onClick={() => void handleTogglePinned(doc)}
                        title={doc.pinned ? 'Rimuovi dai preferiti' : 'Aggiungi ai preferiti'}
                        aria-label={doc.pinned ? 'Rimuovi dai preferiti' : 'Aggiungi ai preferiti'}
                        className={`p-2 rounded-lg transition-colors ${
                          doc.pinned
                            ? 'text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-500/10'
                            : 'text-slate-400 hover:text-amber-500 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                        }`}
                      >
                        <Star className={`w-4 h-4 ${doc.pinned ? 'fill-amber-500' : ''}`} />
                      </button>
                    )}

                    {!readOnly &&
                      editable &&
                      !isCedolinoDocument(doc) &&
                      !linkedReminderByDocId.has(doc.id) && (
                        <button
                          type="button"
                          onClick={() => openEditForm(doc, { openReminderPicker: true })}
                          title="Collega a promemoria"
                          aria-label="Collega a promemoria"
                          className="p-2 text-slate-400 hover:text-amber-600 dark:hover:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-500/10 rounded-lg transition-colors"
                        >
                          <Bell className="w-4 h-4" />
                        </button>
                      )}

                    {!readOnly && editable && (
                      <button
                        type="button"
                        onClick={() => openEditForm(doc)}
                        title="Modifica documento"
                        aria-label="Modifica documento"
                        className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded-lg transition-colors"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                    )}

                    {!readOnly && deletable && (
                      <button
                        type="button"
                        onClick={() => setPendingDelete({ type: 'document', doc })}
                        title="Elimina documento"
                        aria-label="Elimina documento"
                        className="p-2 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        );

        const renderDocsGrid = (rows: UnifiedDocumentRow[], hideLinkedOriginBanner = false) => (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {rows.map((row) => {
              const { doc, origin, fileKey, sharePayload, editable, deletable } = row;
              const catStyle = CATEGORY_ICON_STYLE[doc.category] || CATEGORY_ICON_STYLE.Altro;
              const Icon = catStyle.icon;
              const localFile = fileKey ? vaultMeta[fileKey] : undefined;
              const canOpen = Boolean(
                (!readOnly && (localFile || doc.fileName || doc.attachmentKey)) || doc.cloudUrl
              );
              const openBusyKey = fileKey || doc.cloudUrl || doc.id;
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
                hideLinkedOriginBanner && origin.isApplianceOrArticle
                  ? formatScopedDocumentTitle(doc.title, origin.groupTitle)
                  : doc.title;
              const isCuGrid = getOfficialCareerDocKind(doc) === 'cu_cud';
              const isLavoroGrid = isCedolinoDocument(doc) || isCuGrid;
              const scopedTitle = isCedolinoDocument(doc)
                ? formatDisplayCedolinoTitle(rawScopedTitle)
                : isCuGrid
                  ? formatDisplayCuTitle(rawScopedTitle)
                  : rawScopedTitle;
              const lavoroHolderGrid = isLavoroGrid ? resolveLavoroHolder(doc) : null;
              const cedolinoHolderLabel = lavoroHolderGrid
                ? formatCedolinoHolderLabel(lavoroHolderGrid)
                : '';
              const showCedolinoHolderGrid =
                Boolean(cedolinoHolderLabel) &&
                !scopedTitle.toLowerCase().includes(cedolinoHolderLabel.toLowerCase());
              const displayNotes = formatDisplayDocumentNotes(doc.notes);
              const showCategoryInGrid =
                !(hideLinkedOriginBanner && origin.isApplianceOrArticle) ||
                (doc.category !== 'Altro' && doc.category !== origin.attachmentTypeLabel);
              const providerRedundantInGrid =
                hideLinkedOriginBanner &&
                origin.isApplianceOrArticle &&
                Boolean(doc.provider?.trim()) &&
                origin.groupTitle
                  .toLowerCase()
                  .startsWith(doc.provider.trim().toLowerCase());

              const selectKey = `doc:${row.rowKey}`;
              const isRowSelected = selectedItemKeys.has(selectKey);
              const displayProvGrid =
                lavoroHolderGrid &&
                (!doc.provider?.trim() || isCorruptedPayslipCompanyLabel(doc.provider))
                  ? cedolinoHolderConfigs[lavoroHolderGrid]?.provider || doc.provider || ''
                  : doc.provider;
              const shortProvGrid = isLavoroGrid
                ? formatShortProviderLabel(displayProvGrid)
                : displayProvGrid;
              const hasGridProv = !providerRedundantInGrid && Boolean(shortProvGrid);
              const eyebrowGrid =
                origin.key === 'lavoro'
                  ? ''
                  : showCategoryInGrid
                    ? [doc.category, origin.attachmentTypeLabel].filter(Boolean).join(' · ')
                    : origin.attachmentTypeLabel || doc.category;
              const secondaryPartsGrid: string[] = [];
              if (hasGridProv) secondaryPartsGrid.push(shortProvGrid);
              if (showCedolinoHolderGrid) secondaryPartsGrid.push(cedolinoHolderLabel);
              if (
                origin.key === 'lavoro' &&
                !isCedolinoDocument(doc) &&
                origin.attachmentTypeLabel &&
                !(
                  getOfficialCareerDocKind(doc) === 'cu_cud' &&
                  /^cu\b/i.test(scopedTitle.trim())
                )
              ) {
                secondaryPartsGrid.push(origin.attachmentTypeLabel);
              }
              if (cleanRef) secondaryPartsGrid.push(`#${cleanRef}`);
              const hasMetaRowGrid = secondaryPartsGrid.length > 0 || Boolean(doc.issueDate);

              return (
                <article
                  key={row.rowKey}
                  className={`bg-white dark:bg-slate-900/75 border rounded-2xl p-3.5 flex flex-col justify-between gap-2.5 transition-colors shadow-xs dark:shadow-none ${
                    selectionMode && isRowSelected
                      ? 'border-brand-500 ring-1 ring-brand-500/30 bg-brand-50/40 dark:bg-brand-500/10'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-start gap-2.5">
                      {selectionMode && (
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={isRowSelected}
                          aria-label={`Seleziona ${scopedTitle}`}
                          onClick={() => toggleSelectedItemKey(selectKey)}
                          className={`p-0.5 -ml-0.5 mt-2 rounded transition-colors shrink-0 ${
                            isRowSelected
                              ? 'text-brand-600 dark:text-brand-400'
                              : 'text-slate-300 hover:text-slate-500 dark:text-slate-600 dark:hover:text-slate-400'
                          }`}
                        >
                          {isRowSelected ? (
                            <CheckSquare className="w-4 h-4" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                        </button>
                      )}
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${catStyle.surfaceBg}`}>
                        <Icon className={`w-4 h-4 ${catStyle.iconColor}`} />
                      </div>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug line-clamp-2 min-w-0">
                            {scopedTitle}
                          </h3>
                          <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                            {doc.pinned &&
                              (!readOnly && editable ? (
                                <button
                                  type="button"
                                  onClick={() => void handleTogglePinned(doc)}
                                  title="Rimuovi dai preferiti"
                                  aria-label="Rimuovi dai preferiti"
                                  className="p-0.5 -m-0.5 rounded text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-500/15 transition-colors"
                                >
                                  <Star className="w-3.5 h-3.5 fill-amber-500" />
                                </button>
                              ) : (
                                <Star
                                  aria-label="In evidenza"
                                  className="w-3.5 h-3.5 fill-amber-500 text-amber-500"
                                />
                              ))}
                            {localFile ? (
                              doc.encrypted || localFile.encrypted ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                                  <ShieldCheck className="w-3 h-3 shrink-0" />
                                  E2EE
                                </span>
                              ) : unencryptedSensitiveDocIds.has(doc.id) ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-300 tabular-nums whitespace-nowrap">
                                  <Unlock className="w-3 h-3 shrink-0" />
                                  Non cifrato
                                </span>
                              ) : (
                                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                                  {formatStorageStatusLabel(localFile)}
                                </span>
                              )
                            ) : doc.cloudUrl ? (
                              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
                                Link esterno
                              </span>
                            ) : null}
                          </div>
                        </div>

                        {eyebrowGrid && (
                          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                            {eyebrowGrid}
                          </div>
                        )}

                        {hasMetaRowGrid && (
                          <div className="flex items-baseline justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <span className="flex items-baseline gap-1 min-w-0">
                              {hasGridProv && (
                                <span className="font-medium text-brand-700 dark:text-brand-300 truncate min-w-0">
                                  {shortProvGrid}
                                </span>
                              )}
                              {showCedolinoHolderGrid && (
                                <span className="whitespace-nowrap shrink-0">
                                  {hasGridProv ? '· ' : ''}
                                  {cedolinoHolderLabel}
                                </span>
                              )}
                              {secondaryPartsGrid.length >
                                (hasGridProv ? 1 : 0) + (showCedolinoHolderGrid ? 1 : 0) && (
                                <span className="truncate min-w-0">
                                  {hasGridProv || showCedolinoHolderGrid ? '· ' : ''}
                                  {secondaryPartsGrid
                                    .slice((hasGridProv ? 1 : 0) + (showCedolinoHolderGrid ? 1 : 0))
                                    .join(' · ')}
                                </span>
                              )}
                            </span>
                            {doc.issueDate && (
                              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap shrink-0">
                                {doc.issueDate}
                              </span>
                            )}
                          </div>
                        )}

                        {expiryNotice && (
                          <div
                            className={`text-[11px] font-medium tabular-nums pt-0.5 ${
                              expiryNotice.tone === 'expired'
                                ? 'text-rose-600 dark:text-rose-400'
                                : expiryNotice.tone === 'soon'
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {expiryNotice.text}
                          </div>
                        )}
                      </div>
                    </div>

                    {origin.isApplianceOrArticle && !hideLinkedOriginBanner && (
                      <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                        {origin.imageUrl ? (
                          <img
                            src={origin.imageUrl}
                            alt=""
                            className="w-5 h-5 rounded object-cover shrink-0 bg-white"
                          />
                        ) : (
                          <ShoppingBag className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400 shrink-0" />
                        )}
                        <span className="font-medium truncate">{origin.groupTitle}</span>
                      </div>
                    )}

                    {displayNotes && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed line-clamp-2">
                        {displayNotes}
                      </p>
                    )}

                    {((origin.key === 'macchina' && onOpenCar) ||
                      (linkedReminderByDocId.has(doc.id) && onOpenReminders)) && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        {origin.key === 'macchina' && onOpenCar && (
                          <button
                            type="button"
                            onClick={onOpenCar}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-sky-50 text-sky-700 hover:bg-sky-100 dark:bg-sky-500/15 dark:text-sky-300 border border-sky-200/80 dark:border-sky-500/30 transition-colors"
                          >
                            <Car className="w-3 h-3" />
                            <span>Auto {carPlate}</span>
                          </button>
                        )}
                        {linkedReminderByDocId.has(doc.id) && onOpenReminders && (
                          <button
                            type="button"
                            onClick={() => onOpenReminders(linkedReminderByDocId.get(doc.id)?.id)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-amber-50 text-amber-800 hover:bg-amber-100 dark:bg-amber-500/15 dark:text-amber-300 border border-amber-200/80 dark:border-amber-500/30 transition-colors"
                          >
                            <Bell className="w-3 h-3" />
                            <span>In Promemoria</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {canOpen && (
                        <button
                          type="button"
                          disabled={openingAttachmentKey === openBusyKey}
                          onClick={() =>
                            void handleOpenAttachment(
                              readOnly ? undefined : fileKey,
                              doc.cloudUrl,
                              resolveDocumentDisplayFileName(doc.fileName, doc.title)
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-brand-700 dark:text-brand-300 bg-brand-50 hover:bg-brand-100 dark:bg-brand-500/15 dark:hover:bg-brand-500/25 rounded-lg transition-colors disabled:opacity-50"
                        >
                          {openingAttachmentKey === openBusyKey ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <ExternalLink className="w-3.5 h-3.5" />
                          )}
                          Apri
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={downloadingKey === row.rowKey}
                        onClick={() => void handleDownloadItem(sharePayload, row.rowKey)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-lg transition-colors disabled:opacity-50"
                      >
                        {downloadingKey === row.rowKey ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Download className="w-3.5 h-3.5" />
                        )}
                        Scarica
                      </button>
                      <button
                        type="button"
                        onClick={() => setShareItem(sharePayload)}
                        aria-label="Condividi documento"
                        title="Condividi"
                        className="p-1.5 text-slate-500 hover:text-brand-600 dark:text-slate-400 dark:hover:text-brand-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {!readOnly && (editable || deletable) && (
                      <div className="flex items-center gap-0.5">
                        {editable &&
                          isPdfDocumentCandidate(doc, localFile) &&
                          !isCedolinoDocument(doc) &&
                          Boolean(multilingualPdfMap[doc.id]) && (
                          <button
                            type="button"
                            onClick={() => openPdfTrimForDocument(doc, fileKey)}
                            title="Estrai solo pagine in italiano + copertina"
                            aria-label="Estrai solo italiano da PDF"
                            className="p-1.5 text-slate-400 hover:text-brand-600 dark:hover:text-brand-300 rounded-lg transition-colors"
                          >
                            <Scissors className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {editable && (
                          <button
                            type="button"
                            onClick={() => void handleTogglePinned(doc)}
                            title={doc.pinned ? 'Rimuovi dai preferiti' : 'Aggiungi ai preferiti'}
                            aria-label={doc.pinned ? 'Rimuovi dai preferiti' : 'Aggiungi ai preferiti'}
                            className={`p-1.5 rounded-lg transition-colors ${
                              doc.pinned
                                ? 'text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-500/10'
                                : 'text-slate-400 hover:text-amber-500'
                            }`}
                          >
                            <Star className={`w-3.5 h-3.5 ${doc.pinned ? 'fill-amber-500' : ''}`} />
                          </button>
                        )}
                        {editable &&
                          !isCedolinoDocument(doc) &&
                          !linkedReminderByDocId.has(doc.id) && (
                            <button
                              type="button"
                              onClick={() => openEditForm(doc, { openReminderPicker: true })}
                              title="Collega a promemoria"
                              aria-label="Collega a promemoria"
                              className="p-1.5 text-slate-400 hover:text-amber-600 dark:hover:text-amber-300 rounded-lg transition-colors"
                            >
                              <Bell className="w-3.5 h-3.5" />
                            </button>
                          )}
                        {editable && (
                          <button
                            type="button"
                            onClick={() => openEditForm(doc)}
                            aria-label="Modifica documento"
                            className="p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 rounded-lg transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {deletable && (
                          <button
                            type="button"
                            onClick={() => setPendingDelete({ type: 'document', doc })}
                            aria-label="Elimina documento"
                            className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        );

        const renderMobileBillsCards = (items: UnifiedBillShareItem[]) => (
          <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800/80">
            {items.map((b) => {
              const localFile = b.fileKey ? vaultMeta[b.fileKey] : undefined;
              const canOpen = !readOnly && Boolean(localFile);
              const selectKey = `bill:${b.id}`;
              const isBillSelected = selectedItemKeys.has(selectKey);
              return (
                <div
                  key={b.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    if (selectionMode) {
                      toggleSelectedItemKey(selectKey);
                      return;
                    }
                    if (canOpen) {
                      openBillPreview(b);
                    } else {
                      setMobileActionTarget({ kind: 'bill', bill: b });
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      if (selectionMode) {
                        toggleSelectedItemKey(selectKey);
                        return;
                      }
                      if (canOpen) {
                        openBillPreview(b);
                      } else {
                        setMobileActionTarget({ kind: 'bill', bill: b });
                      }
                    }
                  }}
                  className={`px-3.5 py-3 flex items-center gap-2.5 active:bg-slate-50 dark:active:bg-slate-800/40 transition-colors cursor-pointer ${
                    selectionMode && isBillSelected ? 'bg-brand-50/50 dark:bg-brand-500/10' : ''
                  }`}
                >
                  {selectionMode && (
                    <span
                      aria-hidden="true"
                      className={`shrink-0 ${
                        isBillSelected
                          ? 'text-brand-600 dark:text-brand-400'
                          : 'text-slate-300 dark:text-slate-600'
                      }`}
                    >
                      {isBillSelected ? (
                        <CheckSquare className="w-5 h-5" />
                      ) : (
                        <Square className="w-5 h-5" />
                      )}
                    </span>
                  )}

                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${getBillIconBg(
                      b.kind
                    )}`}
                  >
                    {renderBillIcon(b.kind, 'w-4 h-4')}
                  </div>

                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="text-[14px] sm:text-[15px] font-bold text-slate-900 dark:text-slate-100 leading-snug break-words">
                      {b.displayTitle}
                    </div>
                    <div className="text-xs flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-slate-500 dark:text-slate-400 tabular-nums">
                      <span>{b.subtitleParts.join(' · ')}</span>
                      {localFile ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                            <FileCheck2 className="w-3 h-3 text-emerald-600/85 dark:text-emerald-400/85 shrink-0" />
                            <span>{readOnly ? 'PDF privato' : formatStorageStatusLabel(localFile)}</span>
                          </span>
                        </>
                      ) : !readOnly && b.fileKey && b.kind !== 'gse' ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-semibold shrink-0">
                            <AlertTriangle className="w-3 h-3" />
                            <span>No PDF</span>
                          </span>
                        </>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <span
                      className={`font-mono text-[14px] sm:text-[15px] font-bold tabular-nums ${
                        b.kind === 'gse'
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {b.kind === 'gse' ? '+' : ''}
                      {b.amount.toFixed(2).replace('.', ',')} €
                    </span>
                    <button
                      type="button"
                      aria-label={`Azioni per ${b.displayTitle}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setMobileActionTarget({ kind: 'bill', bill: b });
                      }}
                      onKeyDown={(e) => e.stopPropagation()}
                      className="min-w-[38px] min-h-[44px] -mr-2 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200 rounded-xl"
                    >
                      <MoreHorizontal className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        );

        const renderDesktopBillsGrid = (items: UnifiedBillShareItem[]) => (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {items.map((b) => {
              const localFile = b.fileKey ? vaultMeta[b.fileKey] : undefined;
              const canOpen = !readOnly && Boolean(localFile);
              const canDelete = canDeleteUnifiedBill(b);
              const selectKey = `bill:${b.id}`;
              const isBillSelected = selectedItemKeys.has(selectKey);
              return (
                <article
                  key={b.id}
                  className={`bg-white dark:bg-slate-900/75 border rounded-2xl p-4 flex flex-col justify-between gap-3.5 transition-colors shadow-xs dark:shadow-none ${
                    selectionMode && isBillSelected
                      ? 'border-brand-500 ring-1 ring-brand-500/30 bg-brand-50/40 dark:bg-brand-500/10'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {selectionMode && (
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={isBillSelected}
                            aria-label={`Seleziona ${b.displayTitle}`}
                            onClick={() => toggleSelectedItemKey(selectKey)}
                            className={`p-0.5 -ml-0.5 rounded transition-colors shrink-0 ${
                              isBillSelected
                                ? 'text-brand-600 dark:text-brand-400'
                                : 'text-slate-300 hover:text-slate-500 dark:text-slate-600 dark:hover:text-slate-400'
                            }`}
                          >
                            {isBillSelected ? (
                              <CheckSquare className="w-4 h-4" />
                            ) : (
                              <Square className="w-4 h-4" />
                            )}
                          </button>
                        )}
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${getBillIconBg(b.kind)}`}>
                          {renderBillIcon(b.kind)}
                        </div>
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate">
                          {b.label}
                        </span>
                      </div>
                      <span className="font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100 shrink-0">
                        {b.kind === 'gse' ? '+' : ''}
                        {b.amount.toFixed(2).replace('.', ',')} €
                      </span>
                    </div>

                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug">
                        {b.displayTitle}
                      </h3>
                      <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                        {b.subtitleParts.join(' · ')}
                      </div>
                    </div>

                    {localFile ? (
                      <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 tabular-nums">
                        <FileCheck2 className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {readOnly ? 'PDF privato' : formatStorageStatusLabel(localFile)}
                        </span>
                      </div>
                    ) : !readOnly && b.fileKey ? (
                      <button
                        type="button"
                        onClick={() => {
                          setAttachingBillKey(b.fileKey);
                          billAttachInputRef.current?.click();
                        }}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 dark:text-brand-300 hover:underline"
                      >
                        <FileUp className="w-3.5 h-3.5" />
                        <span>Allega PDF originale</span>
                      </button>
                    ) : null}
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {canOpen && (
                        <button
                          type="button"
                          disabled={openingAttachmentKey === b.fileKey}
                          onClick={() =>
                            void handleOpenAttachment(
                              b.fileKey,
                              undefined,
                              localFile?.fileName || `${b.label}-${b.number}.pdf`
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-brand-700 dark:text-brand-300 bg-brand-50 hover:bg-brand-100 dark:bg-brand-500/15 dark:hover:bg-brand-500/25 rounded-lg transition-colors disabled:opacity-50"
                        >
                          {openingAttachmentKey === b.fileKey ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <ExternalLink className="w-3.5 h-3.5" />
                          )}
                          <span>Apri</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={downloadingKey === b.id}
                        onClick={() => void handleDownloadItem(b.payload, b.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-lg transition-colors disabled:opacity-50"
                      >
                        {downloadingKey === b.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Download className="w-3.5 h-3.5" />
                        )}
                        <span>Scarica</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShareItem(b.payload)}
                        title="Condividi"
                        aria-label="Condividi"
                        className="p-1.5 text-slate-500 hover:text-brand-600 dark:text-slate-400 dark:hover:text-brand-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => setPendingDelete({ type: 'bill', item: b })}
                        title="Elimina"
                        aria-label="Elimina"
                        className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        );

        const renderDesktopBillsList = (items: UnifiedBillShareItem[]) => (
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {items.map((b) => {
              const localFile = b.fileKey ? vaultMeta[b.fileKey] : undefined;
              const canOpen = !readOnly && Boolean(localFile);
              const canDelete = canDeleteUnifiedBill(b);
              const selectKey = `bill:${b.id}`;
              const isBillSelected = selectedItemKeys.has(selectKey);
              return (
                <div
                  key={b.id}
                  className={`px-4 py-3.5 flex items-center justify-between gap-4 transition-colors ${
                    selectionMode && isBillSelected
                      ? 'bg-brand-50/55 dark:bg-brand-500/10'
                      : 'hover:bg-slate-50/90 dark:hover:bg-slate-800/35'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    {selectionMode && (
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={isBillSelected}
                        aria-label={`Seleziona ${b.displayTitle}`}
                        onClick={() => toggleSelectedItemKey(selectKey)}
                        className={`p-1 -ml-1 rounded-lg transition-colors shrink-0 ${
                          isBillSelected
                            ? 'text-brand-600 dark:text-brand-400'
                            : 'text-slate-300 hover:text-slate-500 dark:text-slate-600 dark:hover:text-slate-400'
                        }`}
                      >
                        {isBillSelected ? (
                          <CheckSquare className="w-4 h-4" />
                        ) : (
                          <Square className="w-4 h-4" />
                        )}
                      </button>
                    )}
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${getBillIconBg(
                        b.kind
                      )}`}
                    >
                      {renderBillIcon(b.kind, 'w-4.5 h-4.5')}
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {b.displayTitle}
                        </h3>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        <span>{b.subtitleParts.join(' · ')}</span>
                        {localFile ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                              <FileCheck2 className="w-3 h-3" />
                              {readOnly ? 'PDF privato' : formatStorageStatusLabel(localFile)}
                            </span>
                          </>
                        ) : !readOnly && b.fileKey ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <button
                              type="button"
                              onClick={() => {
                                setAttachingBillKey(b.fileKey);
                                billAttachInputRef.current?.click();
                              }}
                              className="inline-flex items-center gap-1 font-medium text-brand-700 dark:text-brand-300 hover:underline"
                            >
                              <FileUp className="w-3 h-3" />
                              Allega PDF
                            </button>
                          </>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <div className="font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
                      {b.kind === 'gse' ? '+' : ''}
                      {b.amount.toFixed(2).replace('.', ',')} €
                    </div>

                    <div className="flex items-center gap-1 whitespace-nowrap">
                      {canOpen && (
                        <button
                          type="button"
                          disabled={openingAttachmentKey === b.fileKey}
                          onClick={() =>
                            void handleOpenAttachment(
                              b.fileKey,
                              undefined,
                              localFile?.fileName || `${b.label}-${b.number}.pdf`
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-brand-700 dark:text-brand-300 hover:bg-brand-50 dark:hover:bg-brand-500/15 rounded-lg transition-colors disabled:opacity-50"
                        >
                          {openingAttachmentKey === b.fileKey ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <ExternalLink className="w-3.5 h-3.5" />
                          )}
                          <span>Apri</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={downloadingKey === b.id}
                        onClick={() => void handleDownloadItem(b.payload, b.id)}
                        title="Scarica"
                        aria-label="Scarica"
                        className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-50"
                      >
                        {downloadingKey === b.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Download className="w-4 h-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShareItem(b.payload)}
                        title="Condividi"
                        aria-label="Condividi"
                        className="p-2 text-slate-500 hover:text-brand-600 dark:text-slate-400 dark:hover:text-brand-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded-lg transition-colors"
                      >
                        <Share2 className="w-4 h-4" />
                      </button>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => setPendingDelete({ type: 'bill', item: b })}
                          title="Elimina"
                          aria-label="Elimina"
                          className="p-2 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        );

        const isSearchExpandingSections = searchQuery.trim().length > 0;
        const isSectionCollapsed = (sectionId: DomainSectionId) =>
          !isSearchExpandingSections && collapsedSections[sectionId];

        const renderDomainHeader = ({
          sectionId,
          icon,
          iconSurfaceClass,
          title,
          count,
          subtitle,
          onFilterOnly,
        }: {
          sectionId: DomainSectionId;
          icon: React.ReactNode;
          iconSurfaceClass: string;
          title: string;
          count: number;
          subtitle: string;
          onFilterOnly?: () => void;
        }) => {
          const isCollapsed = isSectionCollapsed(sectionId);
          const contentId = `documents-domain-section-${sectionId}`;
          return (
            <div
              onPointerDown={(e) => handleSectionHeaderPointerDown(sectionId, e)}
              onContextMenu={(e) => {
                if (sectionDragState || pressStartRef.current) e.preventDefault();
              }}
              onClick={() => {
                if (suppressSectionClickRef.current) {
                  suppressSectionClickRef.current = false;
                  return;
                }
                toggleDomainSection(sectionId);
              }}
              className={`px-3.5 py-3 md:px-5 md:py-4 flex items-center justify-between gap-2.5 md:gap-3 cursor-pointer hover:bg-slate-50/90 dark:hover:bg-slate-800/35 transition-colors select-none [-webkit-touch-callout:none] ${
                !isCollapsed ? 'border-b border-slate-200 dark:border-slate-800' : ''
              }`}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (suppressSectionClickRef.current) {
                    suppressSectionClickRef.current = false;
                    return;
                  }
                  toggleDomainSection(sectionId);
                }}
                aria-expanded={!isCollapsed}
                aria-controls={contentId}
                className="flex items-center gap-2.5 md:gap-3 min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50 rounded-lg"
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${iconSurfaceClass}`}
                >
                  {icon}
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                    {title}{' '}
                    <span className="font-mono text-xs font-normal text-slate-500 dark:text-slate-400 tabular-nums">
                      ({count})
                    </span>
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {subtitle}
                  </p>
                </div>
              </button>

              <div className="flex items-center gap-1.5 shrink-0">
                {onFilterOnly && originFilter === 'all' && activeTab === 'all' && (
                  <button
                    type="button"
                    data-no-section-drag="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDomainSectionCollapsed(sectionId, false);
                      onFilterOnly();
                    }}
                    className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-brand-700 dark:text-slate-400 dark:hover:text-brand-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                  >
                    <span>Solo questa sezione</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                )}

                <span
                  aria-hidden="true"
                  className="w-8 h-8 md:w-9 md:h-9 inline-flex items-center justify-center rounded-xl text-slate-400 dark:text-slate-500"
                >
                  {isCollapsed ? (
                    <ChevronRight className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </span>
              </div>
            </div>
          );
        };

        const useGroupedBillsLayout = groupBillsByType && billKindFilter === 'all';

        const billsSection = showBillsSection && (
          <section
            ref={(el) => {
              domainSectionRefs.current.bollette = el;
            }}
            className="bg-white dark:bg-slate-900/75 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs dark:shadow-none"
          >
            {renderDomainHeader({
              sectionId: 'bollette',
              icon: <Receipt className="w-4 h-4 text-amber-600 dark:text-amber-400" />,
              iconSurfaceClass: 'bg-amber-500/10 dark:bg-amber-400/10',
              title: 'Bollette & GSE',
              count: allBillsForSharing.length,
              subtitle: readOnly
                ? 'Riepilogo HTML disponibile; PDF originali privati'
                : 'Luce, acqua, TARI e bonifici GSE con ordinamento per data',
              onFilterOnly: () => {
                setActiveTab('bollette');
                setOriginFilter('bollette');
                setProductFilter('all');
                setExpiryOnlyFilter(false);
              },
            })}

            {!isSectionCollapsed('bollette') && (
              <div id="documents-domain-section-bollette">
                {/* Bill Type Filter + Bill-Date Sort + Group Toggle Bar */}
                {searchedBills.length > 0 && (
                  <div className="px-3.5 md:px-4 py-2.5 bg-slate-50/75 dark:bg-slate-900/50 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-1.5 md:gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden max-w-full py-0.5 md:py-0">
                      {(
                        [
                          { id: 'all', label: 'Tutte', count: billKindCounts.all },
                          { id: 'luce', label: 'Luce', count: billKindCounts.luce },
                          { id: 'acqua', label: 'Acqua', count: billKindCounts.acqua },
                          { id: 'tari', label: 'TARI', count: billKindCounts.tari },
                          { id: 'gse', label: 'Bonifici GSE', count: billKindCounts.gse },
                        ] as const
                      )
                        .filter((opt) => opt.id === 'all' || opt.count > 0 || billKindFilter === opt.id)
                        .map((opt) => {
                          const active = billKindFilter === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setBillKindFilter(opt.id)}
                              className={`min-h-[36px] md:min-h-0 px-3 md:px-2.5 py-1.5 md:py-1 text-xs font-semibold rounded-xl md:rounded-lg transition-colors whitespace-nowrap tabular-nums ${
                                active
                                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                                  : 'bg-white dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700/80 hover:text-slate-900 dark:hover:text-white'
                              }`}
                            >
                              {opt.label} ({opt.count})
                            </button>
                          );
                        })}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0 max-w-full">
                      {(() => {
                        const billParts = billSortOptionToParts(billSortBy);
                        return (
                          <SplitSortControl
                            value={billParts.key}
                            direction={billParts.dir}
                            options={
                              [
                                { key: 'date', label: 'Data', defaultDir: 'desc', ascLabel: 'Meno recenti', descLabel: 'Più recenti' },
                                { key: 'amount', label: 'Importo', defaultDir: 'desc', ascLabel: 'Dal più basso', descLabel: 'Dal più alto' },
                                { key: 'name', label: 'Titolo', defaultDir: 'asc', ascLabel: 'A → Z', descLabel: 'Z → A' },
                              ] satisfies SplitSortOption<DocBillSortField>[]
                            }
                            onChangeKey={(key, defaultDir) =>
                              handleChangeBillSortBy(partsToBillSortOption(key, defaultDir))
                            }
                            onToggleDirection={() =>
                              handleChangeBillSortBy(
                                partsToBillSortOption(
                                  billParts.key,
                                  billParts.dir === 'asc' ? 'desc' : 'asc'
                                )
                              )
                            }
                            ariaLabel="Ordina bollette"
                            size="sm"
                            arrowClassName="text-brand-600 dark:text-brand-400"
                          />
                        );
                      })()}

                      {billKindFilter === 'acqua' && waterBills.length > 0 && (
                        <button
                          type="button"
                          disabled={repairingWaterPeriods}
                          onClick={() => void handleRepairWaterPeriodsFromDocs()}
                          className="h-10 md:h-8 inline-flex items-center gap-1.5 px-3 md:px-2.5 text-xs font-semibold rounded-xl md:rounded-lg border border-cyan-500/35 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-800 dark:text-cyan-200 transition-colors whitespace-nowrap disabled:opacity-50"
                        >
                          {repairingWaterPeriods ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <RefreshCw className="w-3.5 h-3.5" />
                          )}
                          <span>Analizza periodi da PDF</span>
                        </button>
                      )}

                      {billKindFilter === 'all' && (
                        <button
                          type="button"
                          onClick={handleToggleGroupBillsByType}
                          aria-pressed={groupBillsByType}
                          title="Raggruppa per tipologia (Luce, Acqua, TARI, GSE)"
                          className={`h-10 md:h-8 inline-flex items-center gap-1.5 px-3 md:px-2.5 text-xs font-semibold rounded-xl md:rounded-lg border transition-colors whitespace-nowrap ${
                            groupBillsByType
                              ? 'bg-brand-600 text-white border-brand-600 dark:bg-brand-400 dark:text-slate-950 dark:border-brand-400'
                              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700/80 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          <Layers className="w-3.5 h-3.5" />
                          <span>Raggruppa</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {allBillsForSharing.length === 0 ? (
                  <div className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    Nessuna bolletta o ricevuta GSE trovata con questo filtro.
                  </div>
                ) : useGroupedBillsLayout ? (
                  <>
                    {/* Mobile Grouped Bills */}
                    <div className="md:hidden">
                      {groupedBillBuckets.map((bucket, idx) => (
                        <div
                          key={bucket.kind}
                          className={
                            idx > 0
                              ? 'border-t-[6px] border-slate-100 dark:border-slate-950/90'
                              : ''
                          }
                        >
                          <div className="px-3.5 py-2.5 bg-slate-50/85 dark:bg-slate-800/40 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${getBillIconBg(bucket.kind)}`}>
                                {renderBillIcon(bucket.kind, 'w-3.5 h-3.5')}
                              </div>
                              <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                                {bucket.title} ({bucket.items.length})
                              </h3>
                            </div>
                            <span className="font-mono text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
                              {bucket.kind === 'gse' ? '+' : ''}
                              {bucket.total.toFixed(2).replace('.', ',')} €
                            </span>
                          </div>
                          {renderMobileBillsCards(bucket.items)}
                        </div>
                      ))}
                    </div>

                    {/* Desktop Grouped Bills */}
                    <div className="hidden md:block">
                      {viewMode === 'grid' ? (
                        <div className="p-4 bg-slate-50/60 dark:bg-slate-950/35 space-y-6">
                          {groupedBillBuckets.map((bucket) => (
                            <div key={bucket.kind} className="space-y-3">
                              <div className="flex items-center justify-between gap-3 px-1">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${getBillIconBg(bucket.kind)}`}>
                                    {renderBillIcon(bucket.kind)}
                                  </div>
                                  <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                                    {bucket.title} ({bucket.items.length})
                                  </h3>
                                </div>
                                <span className="font-mono text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
                                  {bucket.kind === 'gse' ? '+' : ''}
                                  {bucket.total.toFixed(2).replace('.', ',')} €
                                </span>
                              </div>
                              {renderDesktopBillsGrid(bucket.items)}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="divide-y divide-slate-200 dark:divide-slate-800">
                          {groupedBillBuckets.map((bucket) => (
                            <div key={bucket.kind}>
                              <div className="px-4 py-2.5 bg-slate-50/90 dark:bg-slate-800/45 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${getBillIconBg(bucket.kind)}`}>
                                    {renderBillIcon(bucket.kind)}
                                  </div>
                                  <h3 className="text-[13px] font-bold text-slate-900 dark:text-slate-100 truncate">
                                    {bucket.title} ({bucket.items.length})
                                  </h3>
                                </div>
                                <span className="font-mono text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
                                  Totale {bucket.kind === 'gse' ? '+' : ''}
                                  {bucket.total.toFixed(2).replace('.', ',')} €
                                </span>
                              </div>
                              {renderDesktopBillsList(bucket.items)}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    {renderMobileBillsCards(allBillsForSharing)}
                    <div className="hidden md:block">
                      {viewMode === 'grid' ? (
                        <div className="p-4 bg-slate-50/60 dark:bg-slate-950/35">
                          {renderDesktopBillsGrid(allBillsForSharing)}
                        </div>
                      ) : (
                        renderDesktopBillsList(allBillsForSharing)
                      )}
                    </div>
                  </>
                )}
              </div>
            )}
          </section>
        );

        if (!hasAnyContent) {
          return (
            <div className="bg-white dark:bg-slate-900/75 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 md:p-12 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto">
                <FolderOpen className="w-6 h-6 text-slate-400 dark:text-slate-500" />
              </div>
              <div className="space-y-1">
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {hasAnyActiveFilter
                    ? 'Nessun documento corrisponde ai filtri selezionati'
                    : 'Nessun documento archiviato'}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                  {hasAnyActiveFilter
                    ? 'Prova a modificare la ricerca oppure azzera i filtri per vedere tutto l’archivio.'
                    : 'Carica un PDF, una bolletta o una foto con Importa Documenti (Auto): riconosce il file e lo salva nella sezione corretta.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {hasAnyActiveFilter && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="min-h-[44px] md:min-h-0 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl"
                  >
                    Azzera filtri
                  </button>
                )}
                {!readOnly && (
                  <>
                    <button
                      type="button"
                      onClick={() => smartImportInputRef.current?.click()}
                      className="min-h-[44px] md:min-h-0 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 dark:text-slate-950 dark:bg-brand-400 dark:hover:bg-brand-300 rounded-xl"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Importa Documenti (Auto)
                    </button>
                    <button
                      type="button"
                      onClick={openNewForm}
                      className="min-h-[44px] md:min-h-0 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Inserisci a mano
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        }

        const useGroupedProductLayout =
          showProductGroupingControls && groupByProduct && productFilter === 'all';
        const {
          baseHouseRows,
          houseRows,
          houseCategoryCounts,
          baseLavoroRows,
          lavoroRows,
          lavoroHolderCounts,
          lavoroKindCounts,
          identitaRows,
          baseProductRows,
          productRows,
          productCategoryCounts,
          carRows,
          productGroups,
        } = domainDocumentBuckets;

        const houseCategoryOptions = DOCUMENT_CATEGORIES.filter(
          (cat) => (houseCategoryCounts.get(cat) || 0) > 0 || houseCategoryFilter === cat
        );
        const productCategoryOptions = DOCUMENT_CATEGORIES.filter(
          (cat) => (productCategoryCounts.get(cat) || 0) > 0 || productCategoryFilter === cat
        );

        const renderSectionSortControl = () => (
          <SplitSortControl
            value={sortBy}
            direction={sortDirection}
            options={
              [
                { key: 'pinned_name', label: 'Preferiti e Nome', defaultDir: 'asc', ascLabel: 'Preferiti · A → Z', descLabel: 'Preferiti · Z → A' },
                { key: 'name_asc', label: 'Nome', defaultDir: 'asc', ascLabel: 'A → Z', descLabel: 'Z → A' },
                { key: 'product_origin', label: 'Prodotto / Origine', defaultDir: 'asc', ascLabel: 'A → Z', descLabel: 'Z → A' },
                { key: 'date_desc', label: 'Data', defaultDir: 'desc', ascLabel: 'Meno recenti', descLabel: 'Più recenti' },
              ] satisfies SplitSortOption<DocumentSortBy>[]
            }
            onChangeKey={(key) => handleChangeSortBy(key)}
            onToggleDirection={handleToggleSortDirection}
            ariaLabel="Ordina documenti"
            size="sm"
            arrowClassName="text-brand-600 dark:text-brand-400"
          />
        );

        const renderFlatDocCollection = (
          rows: UnifiedDocumentRow[],
          hideLinkedOrigin = false
        ) => (
          <>
            {renderMobileDocsList(rows, hideLinkedOrigin, true)}

            <div className="hidden md:block">
              {viewMode === 'list' ? (
                renderDesktopDocsList(rows, hideLinkedOrigin)
              ) : (
                <div className="p-4 bg-slate-50/60 dark:bg-slate-950/35">
                  {renderDocsGrid(rows, hideLinkedOrigin)}
                </div>
              )}
            </div>
          </>
        );

        const houseSection = showDocsSection && baseHouseRows.length > 0 && (
          <section
            ref={(el) => {
              domainSectionRefs.current.casa = el;
            }}
            className="bg-white dark:bg-slate-900/75 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs dark:shadow-none"
          >
            {renderDomainHeader({
              sectionId: 'casa',
              icon: <Building2 className="w-4 h-4 text-sky-600 dark:text-sky-400" />,
              iconSurfaceClass: 'bg-sky-500/10 dark:bg-sky-400/10',
              title: 'Casa & Mutuo',
              count: houseRows.length,
              subtitle: 'Mutuo, utenze, connettività, acquisti e polizze',
              onFilterOnly: () => {
                setOriginFilter('documenti');
                setProductFilter('all');
                setExpiryOnlyFilter(false);
                if (activeTab === 'ricerche') setActiveTab('all');
              },
            })}
            {!isSectionCollapsed('casa') && (
              <div id="documents-domain-section-casa">
                <div className="px-3.5 md:px-4 py-2.5 bg-slate-50/75 dark:bg-slate-900/50 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                    {houseRows.length} {houseRows.length === 1 ? 'documento' : 'documenti'}
                  </span>
                  <div className="flex flex-wrap items-center gap-2 shrink-0 max-w-full">
                    {houseCategoryOptions.length > 0 && (
                      <div
                        className={`inline-flex items-center h-10 md:h-8 rounded-xl md:rounded-lg border px-2.5 md:px-2 gap-1.5 transition-colors max-w-full ${
                          houseCategoryFilter !== 'all'
                            ? 'bg-brand-50/70 dark:bg-brand-500/15 border-brand-400/70 dark:border-brand-500/45 text-brand-800 dark:text-brand-200'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <FolderOpen
                          className={`w-3.5 h-3.5 shrink-0 ${
                            houseCategoryFilter !== 'all' ? 'text-brand-600 dark:text-brand-400' : 'text-slate-400'
                          }`}
                        />
                        <select
                          aria-label="Filtra documenti casa per categoria"
                          value={houseCategoryFilter}
                          onChange={(e) =>
                            setHouseCategoryFilter(e.target.value as 'all' | HomeDocumentCategory)
                          }
                          className="text-base md:text-xs font-medium bg-transparent [color-scheme:light] dark:[color-scheme:dark] focus:outline-none pr-1 min-w-0"
                        >
                          <option value="all">Categorie</option>
                          {houseCategoryOptions.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat} ({houseCategoryCounts.get(cat) || 0})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                    {renderSectionSortControl()}
                  </div>
                </div>
                {houseRows.length === 0 ? (
                  <div className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
                    <div>Nessun documento trovato per questa categoria.</div>
                    <button
                      type="button"
                      onClick={() => setHouseCategoryFilter('all')}
                      className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline"
                    >
                      Mostra tutte le categorie
                    </button>
                  </div>
                ) : (
                  renderFlatDocCollection(houseRows, false)
                )}
              </div>
            )}
          </section>
        );

        const productsSection = showDocsSection && baseProductRows.length > 0 && (
          <section
            ref={(el) => {
              domainSectionRefs.current.prodotti = el;
            }}
            className="bg-white dark:bg-slate-900/75 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs dark:shadow-none"
          >
            {renderDomainHeader({
              sectionId: 'prodotti',
              icon: <ShoppingBag className="w-4 h-4 text-violet-600 dark:text-violet-400" />,
              iconSurfaceClass: 'bg-violet-500/10 dark:bg-violet-400/10',
              title: 'Prodotti & Elettrodomestici',
              count: productRows.length,
              subtitle: 'Manuali utente, ricevute e garanzie prodotti',
              onFilterOnly: () => {
                setActiveTab('ricerche');
                setOriginFilter('ricerche');
                setExpiryOnlyFilter(false);
              },
            })}

            {!isSectionCollapsed('prodotti') && (
              <div id="documents-domain-section-prodotti">
                <div className="px-3.5 md:px-4 py-2.5 bg-slate-50/75 dark:bg-slate-900/50 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                    {useGroupedProductLayout
                      ? `${productGroups.length} prodotti · ${productRows.length} allegati`
                      : `${productRows.length} allegati`}
                  </span>
                  <div className="flex flex-wrap items-center gap-2 shrink-0 max-w-full">
                    {productCategoryOptions.length > 0 && (
                      <div
                        className={`inline-flex items-center h-10 md:h-8 rounded-xl md:rounded-lg border px-2.5 md:px-2 gap-1.5 transition-colors max-w-full ${
                          productCategoryFilter !== 'all'
                            ? 'bg-brand-50/70 dark:bg-brand-500/15 border-brand-400/70 dark:border-brand-500/45 text-brand-800 dark:text-brand-200'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <FolderOpen
                          className={`w-3.5 h-3.5 shrink-0 ${
                            productCategoryFilter !== 'all' ? 'text-brand-600 dark:text-brand-400' : 'text-slate-400'
                          }`}
                        />
                        <select
                          aria-label="Filtra prodotti per categoria"
                          value={productCategoryFilter}
                          onChange={(e) =>
                            setProductCategoryFilter(e.target.value as 'all' | HomeDocumentCategory)
                          }
                          className="text-base md:text-xs font-medium bg-transparent [color-scheme:light] dark:[color-scheme:dark] focus:outline-none pr-1 min-w-0"
                        >
                          <option value="all">Categorie</option>
                          {productCategoryOptions.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat} ({productCategoryCounts.get(cat) || 0})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {renderSectionSortControl()}

                    {showProductGroupingControls && productFilter === 'all' && (
                      <button
                        type="button"
                        onClick={handleToggleGroupByProduct}
                        aria-pressed={groupByProduct}
                        title="Raggruppa gli allegati per prodotto / elettrodomestico"
                        className={`h-10 md:h-8 inline-flex items-center gap-1.5 px-3 md:px-2.5 text-xs font-semibold rounded-xl md:rounded-lg border transition-colors whitespace-nowrap ${
                          groupByProduct
                            ? 'bg-brand-600 text-white border-brand-600 dark:bg-brand-400 dark:text-slate-950 dark:border-brand-400'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700/80 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <Layers className="w-3.5 h-3.5" />
                        <span>Raggruppa</span>
                      </button>
                    )}
                  </div>
                </div>
                {productRows.length === 0 ? (
                  <div className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
                    <div>Nessun allegato prodotto trovato per questa categoria.</div>
                    <button
                      type="button"
                      onClick={() => setProductCategoryFilter('all')}
                      className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline"
                    >
                      Mostra tutte le categorie
                    </button>
                  </div>
                ) : useGroupedProductLayout ? (
                  <>
                    {/* Mobile (<768px): flush full-width product groups separated by bold section bands */}
                    <div className="md:hidden">
                      {productGroups.map((group, idx) => (
                        <div
                          key={group.groupKey}
                          id={`mobile-prod-group-${idx}`}
                          className={`scroll-mt-4 ${
                            idx > 0
                              ? 'border-t-[6px] border-slate-100 dark:border-slate-950/90'
                              : ''
                          }`}
                        >
                          <div className="px-3.5 py-2.5 bg-slate-50/85 dark:bg-slate-800/40 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2.5">
                            <div className="flex items-center gap-2.5 min-w-0">
                              {group.imageUrl ? (
                                <img
                                  src={group.imageUrl}
                                  alt=""
                                  className="w-9 h-9 rounded-lg object-cover border border-slate-200/80 dark:border-slate-700/70 bg-white shrink-0"
                                />
                              ) : (
                                <div className="w-9 h-9 rounded-lg bg-violet-500/10 dark:bg-violet-400/10 flex items-center justify-center shrink-0">
                                  <ShoppingBag className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                                </div>
                              )}
                              <div className="min-w-0">
                                <h3 className="text-[13px] font-bold text-slate-900 dark:text-slate-100 leading-snug line-clamp-2">
                                  {group.title}
                                </h3>
                                {group.subtitle && (
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                    {group.subtitle}
                                  </p>
                                )}
                              </div>
                            </div>
                            <span className="text-[11px] font-semibold text-violet-600 dark:text-violet-400 tabular-nums shrink-0">
                              {group.rows.length} file
                            </span>
                          </div>

                          {renderMobileDocsList(group.rows, true, true)}
                        </div>
                      ))}
                    </div>

                    {/* Desktop List (>=768px): unified container cleanly divided by product header strips */}
                    {viewMode === 'list' && (
                      <div className="hidden md:block divide-y divide-slate-200 dark:divide-slate-800">
                        {productGroups.map((group) => (
                          <div key={group.groupKey}>
                            <div className="px-4 py-2.5 bg-slate-50/90 dark:bg-slate-800/45 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3">
                              <div className="flex items-center gap-3 min-w-0">
                                {group.imageUrl ? (
                                  <img
                                    src={group.imageUrl}
                                    alt=""
                                    className="w-9 h-9 rounded-lg object-cover border border-slate-200/80 dark:border-slate-700/70 bg-white shrink-0"
                                  />
                                ) : (
                                  <div className="w-9 h-9 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/70 flex items-center justify-center shrink-0">
                                    <ShoppingBag className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <h3 className="text-[13px] font-bold text-slate-900 dark:text-slate-100 truncate">
                                    {group.title}
                                  </h3>
                                  {group.subtitle && (
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                      {group.subtitle}
                                    </p>
                                  )}
                                </div>
                              </div>
                              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                                {group.rows.length} file
                              </span>
                            </div>

                            {renderDesktopDocsList(group.rows, true)}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Desktop Grid: clean product subheaders above crisp card grids */}
                    {viewMode === 'grid' && (
                      <div className="hidden md:block p-4 bg-slate-50/60 dark:bg-slate-950/35 space-y-6">
                        {productGroups.map((group) => (
                          <div key={group.groupKey} className="space-y-3">
                            <div className="flex items-center justify-between gap-3 px-1">
                              <div className="flex items-center gap-2.5 min-w-0">
                                {group.imageUrl ? (
                                  <img
                                    src={group.imageUrl}
                                    alt=""
                                    className="w-8 h-8 rounded-lg object-cover border border-slate-200 dark:border-slate-800 bg-white shrink-0"
                                  />
                                ) : (
                                  <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                                    <ShoppingBag className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                                    {group.title}
                                  </h3>
                                  {group.subtitle && (
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                      {group.subtitle}
                                    </p>
                                  )}
                                </div>
                              </div>
                              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                                {group.rows.length} file
                              </span>
                            </div>

                            {renderDocsGrid(group.rows, true)}
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  renderFlatDocCollection(productRows, false)
                )}
              </div>
            )}
          </section>
        );

        const lavoroSection = showDocsSection && baseLavoroRows.length > 0 && (
          <section
            ref={(el) => {
              domainSectionRefs.current.lavoro = el;
            }}
            className="bg-white dark:bg-slate-900/75 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs dark:shadow-none"
          >
            {renderDomainHeader({
              sectionId: 'lavoro',
              icon: <Briefcase className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />,
              iconSurfaceClass: 'bg-indigo-500/10 dark:bg-indigo-400/10',
              title: 'Cedolini & CU',
              count: lavoroRows.length,
              subtitle: 'Buste paga e Certificazioni Uniche (CU / ex CUD)',
              onFilterOnly: () => {
                setOriginFilter('lavoro');
                setProductFilter('all');
                setExpiryOnlyFilter(false);
                if (activeTab === 'ricerche') setActiveTab('all');
              },
            })}
            {!isSectionCollapsed('lavoro') && (
              <div id="documents-domain-section-lavoro">
                <div className="px-3.5 md:px-4 bg-white dark:bg-slate-900/50 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-x-5 gap-y-1">
                  <div
                    role="tablist"
                    aria-label="Filtra per intestatario"
                    className="flex items-center gap-5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden -mb-px"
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
                          onClick={() => setLavoroHolderFilter(tab.id)}
                          className={`relative min-h-[42px] inline-flex items-baseline gap-1.5 py-2.5 text-[13px] border-b-2 transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                            active
                              ? `${tab.underlineClass} font-semibold text-slate-900 dark:text-slate-100`
                              : 'border-transparent font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                          }`}
                        >
                          <span>{tab.label}</span>
                          <span
                            className={`text-[11px] font-medium ${
                              active
                                ? 'text-slate-500 dark:text-slate-400'
                                : 'text-slate-400 dark:text-slate-500'
                            }`}
                          >
                            {tab.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center gap-3.5 shrink-0 py-1.5 max-w-full">
                    <div
                      role="group"
                      aria-label="Filtra per tipologia"
                      className="inline-flex items-center gap-3 text-xs"
                    >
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
                            onClick={() => setLavoroKindFilter(opt.id)}
                            className={`inline-flex items-baseline gap-1 py-1 border-b-[1.5px] transition-colors whitespace-nowrap tabular-nums ${
                              active
                                ? 'border-indigo-600 dark:border-indigo-400 text-indigo-700 dark:text-indigo-300 font-semibold'
                                : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 font-medium'
                            }`}
                          >
                            <span>{opt.label}</span>
                            {opt.id !== 'all' && (
                              <span
                                className={`text-[10.5px] font-medium ${
                                  active
                                    ? 'text-indigo-500 dark:text-indigo-400'
                                    : 'text-slate-400 dark:text-slate-500'
                                }`}
                              >
                                {opt.count}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {lavoroRows.length > 1 && (
                      <>
                        <span
                          aria-hidden="true"
                          className="hidden sm:block w-px h-4 bg-slate-200 dark:bg-slate-700/80"
                        />
                        <SplitSortControl
                          value={lavoroSortBy}
                          direction={lavoroSortDirection}
                          options={
                            [
                              { key: 'date_desc', label: 'Data', defaultDir: 'desc', ascLabel: 'Meno recenti', descLabel: 'Più recenti' },
                              { key: 'pinned_name', label: 'Preferiti e Nome', defaultDir: 'asc', ascLabel: 'Preferiti · A → Z', descLabel: 'Preferiti · Z → A' },
                              { key: 'name_asc', label: 'Nome', defaultDir: 'asc', ascLabel: 'A → Z', descLabel: 'Z → A' },
                            ] satisfies SplitSortOption<DocumentSortBy>[]
                          }
                          onChangeKey={(key) => {
                            setLavoroSortBy(key);
                            setLavoroSortDirection(key === 'date_desc' ? 'desc' : 'asc');
                          }}
                          onToggleDirection={() =>
                            setLavoroSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'))
                          }
                          ariaLabel="Ordina cedolini e CU"
                          size="sm"
                          arrowClassName="text-indigo-600 dark:text-indigo-400"
                        />
                      </>
                    )}
                  </div>
                </div>

                {lavoroRows.length > 0 ? (
                  renderFlatDocCollection(lavoroRows, true)
                ) : (
                  <div className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    Nessun{' '}
                    {lavoroKindFilter === 'cu'
                      ? 'CU'
                      : lavoroKindFilter === 'cedolini'
                        ? 'cedolino'
                        : 'cedolino o CU'}{' '}
                    per{' '}
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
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

        const identitaSection = showDocsSection && identitaRows.length > 0 && (
          <section
            ref={(el) => {
              domainSectionRefs.current.identita = el;
            }}
            className="bg-white dark:bg-slate-900/75 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs dark:shadow-none"
          >
            {renderDomainHeader({
              sectionId: 'identita',
              icon: <UserCheck className="w-4 h-4 text-teal-600 dark:text-teal-400" />,
              iconSurfaceClass: 'bg-teal-500/10 dark:bg-teal-400/10',
              title: 'Identità & Anagrafe',
              count: identitaRows.length,
              subtitle: 'Certificati anagrafici, ANPR, carta d’identità, passaporto e tessera sanitaria',
              onFilterOnly: () => {
                setOriginFilter('identita');
                setProductFilter('all');
                setExpiryOnlyFilter(false);
                if (activeTab === 'ricerche') setActiveTab('all');
              },
            })}
            {!isSectionCollapsed('identita') && (
              <div id="documents-domain-section-identita">
                {identitaRows.length > 1 && (
                  <div className="px-3.5 md:px-4 py-2.5 bg-slate-50/75 dark:bg-slate-900/50 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                      {identitaRows.length} documenti
                    </span>
                    <div className="flex flex-wrap items-center gap-2 shrink-0 max-w-full">
                      {renderSectionSortControl()}
                    </div>
                  </div>
                )}
                {renderFlatDocCollection(identitaRows, true)}
              </div>
            )}
          </section>
        );

        const carSection = showDocsSection && carRows.length > 0 && (
          <section
            ref={(el) => {
              domainSectionRefs.current.auto = el;
            }}
            className="bg-white dark:bg-slate-900/75 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs dark:shadow-none"
          >
            {renderDomainHeader({
              sectionId: 'auto',
              icon: <Car className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
              iconSurfaceClass: 'bg-emerald-500/10 dark:bg-emerald-400/10',
              title: `Auto · ${carPlate}`,
              count: carRows.length,
              subtitle: 'Polizza, certificato, attestato di rischio, libretto e scadenze',
              onFilterOnly: () => {
                setOriginFilter('macchina');
                setProductFilter('all');
                setExpiryOnlyFilter(false);
                if (activeTab === 'ricerche') setActiveTab('all');
              },
            })}
            {!isSectionCollapsed('auto') && (
              <div id="documents-domain-section-auto">
                {carRows.length > 1 && (
                  <div className="px-3.5 md:px-4 py-2.5 bg-slate-50/75 dark:bg-slate-900/50 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                      {carRows.length} documenti
                    </span>
                    <div className="flex flex-wrap items-center gap-2 shrink-0 max-w-full">
                      {renderSectionSortControl()}
                    </div>
                  </div>
                )}
                {renderFlatDocCollection(carRows, true)}
              </div>
            )}
          </section>
        );

        const periodiciSection = showRecurringSection && (
          <section
            ref={(el) => {
              domainSectionRefs.current.periodici = el;
            }}
            className="bg-white dark:bg-slate-900/75 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs dark:shadow-none"
          >
            {renderDomainHeader({
              sectionId: 'periodici',
              icon: <CalendarClock className="w-4 h-4 text-brand-600 dark:text-brand-400" />,
              iconSurfaceClass: 'bg-brand-500/10 dark:bg-brand-400/10',
              title: 'Documenti Periodici & Portali',
              count: recurringTemplates.length,
              subtitle:
                'ISEE, giacenza media Poste/banche, INPS, fondo pensione, 730 e ANPR',
              onFilterOnly: () => {
                setOriginFilter('periodici');
                setProductFilter('all');
                setExpiryOnlyFilter(false);
                setActiveTab('all');
              },
            })}
            {!isSectionCollapsed('periodici') && (
              <RecurringDocumentsSection
                documents={documents}
                config={effectiveRecurringConfig}
                vaultMeta={vaultMeta}
                readOnly={readOnly}
                onSaveConfig={handleSaveRecurringConfig}
                onUploadForTemplate={openUploadForRecurringTemplate}
                onOpenLavoroSection={() => {
                  setDomainSectionCollapsed('lavoro', false);
                  setOriginFilter('lavoro');
                  setProductFilter('all');
                  setExpiryOnlyFilter(false);
                  setActiveTab('all');
                }}
                onPreviewDocument={(doc) => {
                  const row = allUnifiedDocumentRows.find((r) => r.doc.id === doc.id);
                  if (row) {
                    openDocumentPreview(row);
                    return;
                  }
                  setPreviewTarget({
                    title: doc.title,
                    subtitle: `${doc.provider} · ${doc.category}`,
                    attachmentKey: readOnly ? undefined : doc.attachmentKey,
                    cloudUrl: doc.cloudUrl,
                    fileName: resolveDocumentDisplayFileName(doc.fileName, doc.title),
                    mimeType: doc.fileMime,
                    sharePayload: buildDocumentSharePayload(doc),
                    readOnly,
                    isPayslip: isCedolinoDocument({
                      title: doc.title,
                      provider: doc.provider,
                      referenceCode: doc.referenceCode,
                      fileName: doc.fileName,
                      notes: doc.notes,
                    }),
                    documentKind:
                      getOfficialCareerDocKind({
                        title: doc.title,
                        provider: doc.provider,
                        referenceCode: doc.referenceCode,
                        fileName: doc.fileName,
                        notes: doc.notes,
                      }) === 'cu_cud'
                        ? 'cu_cud'
                        : undefined,
                  });
                }}
                onDownloadDocument={(doc) =>
                  void handleDownloadItem(buildDocumentSharePayload(doc), doc.id)
                }
                onEditDocument={(doc) => openEditForm(doc)}
                unencryptedSensitiveDocIds={unencryptedSensitiveDocIds}
              />
            )}
          </section>
        );

        const sectionMetaMap: Record<
          DomainSectionId,
          {
            visible: boolean;
            title: string;
            count: number;
            icon: React.ReactNode;
            iconSurfaceClass: string;
            element: React.ReactNode;
          }
        > = {
          periodici: {
            visible: Boolean(periodiciSection),
            title: 'Documenti Periodici & Portali',
            count: recurringDueCount > 0 ? recurringDueCount : recurringTemplates.length,
            icon: <CalendarClock className="w-4 h-4 text-brand-600 dark:text-brand-400" />,
            iconSurfaceClass: 'bg-brand-500/10 dark:bg-brand-400/10',
            element: periodiciSection,
          },
          casa: {
            visible: Boolean(houseSection),
            title: 'Casa & Mutuo',
            count: houseRows.length,
            icon: <Building2 className="w-4 h-4 text-sky-600 dark:text-sky-400" />,
            iconSurfaceClass: 'bg-sky-500/10 dark:bg-sky-400/10',
            element: houseSection,
          },
          lavoro: {
            visible: Boolean(lavoroSection),
            title: 'Cedolini & CU',
            count: lavoroRows.length,
            icon: <Briefcase className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />,
            iconSurfaceClass: 'bg-indigo-500/10 dark:bg-indigo-400/10',
            element: lavoroSection,
          },
          identita: {
            visible: Boolean(identitaSection),
            title: 'Identità & Anagrafe',
            count: identitaRows.length,
            icon: <UserCheck className="w-4 h-4 text-teal-600 dark:text-teal-400" />,
            iconSurfaceClass: 'bg-teal-500/10 dark:bg-teal-400/10',
            element: identitaSection,
          },
          prodotti: {
            visible: Boolean(productsSection),
            title: 'Prodotti & Elettrodomestici',
            count: productRows.length,
            icon: <ShoppingBag className="w-4 h-4 text-violet-600 dark:text-violet-400" />,
            iconSurfaceClass: 'bg-violet-500/10 dark:bg-violet-400/10',
            element: productsSection,
          },
          auto: {
            visible: Boolean(carSection),
            title: `Auto · ${carPlate}`,
            count: carRows.length,
            icon: <Car className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
            iconSurfaceClass: 'bg-emerald-500/10 dark:bg-emerald-400/10',
            element: carSection,
          },
          bollette: {
            visible: Boolean(billsSection),
            title: 'Bollette & GSE',
            count: allBillsForSharing.length,
            icon: <Receipt className="w-4 h-4 text-amber-600 dark:text-amber-400" />,
            iconSurfaceClass: 'bg-amber-500/10 dark:bg-amber-400/10',
            element: billsSection,
          },
        };

        const orderedVisibleSectionIds = sectionOrder.filter((id) => sectionMetaMap[id].visible);
        visibleSectionIdsRef.current = orderedVisibleSectionIds;

        return (
          <>
            <div className="space-y-4 md:space-y-6">
              {orderedVisibleSectionIds.map((secId) => (
                <React.Fragment key={secId}>{sectionMetaMap[secId].element}</React.Fragment>
              ))}
            </div>

            {sectionDragState && (
              <div className="fixed inset-0 z-[85] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs select-none touch-none">
                <div className="w-full max-w-md space-y-3">
                  <div className="text-center text-xs font-semibold text-white/90 px-2">
                    Sposta su o giù e rilascia per salvare l’ordine delle sezioni
                  </div>
                  <div className="space-y-2.5">
                    {orderedVisibleSectionIds.map((secId, visIdx) => {
                      const meta = sectionMetaMap[secId];
                      const isDragging = secId === sectionDragState.sectionId;
                      const pitch = dragSlotPitchRef.current || 72;
                      const rawOffset = isDragging
                        ? sectionDragState.currentY -
                          sectionDragState.startY -
                          (visIdx - dragInitialIndexRef.current) * pitch
                        : 0;
                      const clampedOffset = Math.max(-260, Math.min(260, rawOffset));
                      return (
                        <div
                          key={`drag-slot-${secId}`}
                          ref={(el) => {
                            dragSlotRefs.current[secId] = el;
                          }}
                          style={
                            isDragging
                              ? { transform: `translate3d(0, ${clampedOffset}px, 0) scale(1.02)` }
                              : undefined
                          }
                          className={`rounded-2xl border px-4 py-3.5 flex items-center justify-between gap-3 transition-shadow ${
                            isDragging
                              ? 'relative z-20 bg-white dark:bg-slate-900 border-brand-500 ring-2 ring-brand-500/40 shadow-2xl'
                              : 'bg-white/95 dark:bg-slate-900/95 border-slate-200 dark:border-slate-800 opacity-85 transition-transform duration-150'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${meta.iconSurfaceClass}`}
                            >
                              {meta.icon}
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                                {meta.title}{' '}
                                <span className="font-mono text-xs font-normal text-slate-500 dark:text-slate-400 tabular-nums">
                                  ({meta.count})
                                </span>
                              </div>
                            </div>
                          </div>
                          <GripVertical
                            className={`w-4 h-4 shrink-0 ${
                              isDragging
                                ? 'text-brand-600 dark:text-brand-400'
                                : 'text-slate-300 dark:text-slate-600'
                            }`}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </>
        );
      })()}
      </div>

      {/* ==================== ADD / EDIT MODAL (Responsive Sheet on Mobile, Dialog on Desktop) ==================== */}
      {showForm && !readOnly && (() => {
        const isCedolinoForm =
          parseRecurringDocumentRef(preservedInternalRef) === 'cedolino' ||
          isCedolinoDocument({
            referenceCode: preservedInternalRef || referenceCode,
            title,
            fileName: pendingFile?.name || editingDoc?.fileName,
            notes,
            provider,
          });
        const parsedFormDate = parseItalianDateParts(issueDate);
        const titleLowerNorm = title
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase();
        const titleYearMatch = titleLowerNorm.match(/\b(20[1-3]\d)\b/);
        let titleMonthNum: number | null = null;
        for (let i = 0; i < ITALIAN_MONTHS.length; i++) {
          if (new RegExp(`\\b${ITALIAN_MONTHS[i].toLowerCase()}\\b`).test(titleLowerNorm)) {
            titleMonthNum = i + 1;
            break;
          }
        }
        const formCedolinoMonth =
          titleMonthNum ?? parsedFormDate?.month ?? new Date().getMonth() + 1;
        const formCedolinoYear =
          (titleYearMatch ? Number(titleYearMatch[1]) : null) ??
          parsedFormDate?.year ??
          new Date().getFullYear();
        const currentCalYear = new Date().getFullYear();
        const cedolinoYearOptions = Array.from(
          { length: Math.max(12, currentCalYear + 2 - 2016) },
          (_, idx) => currentCalYear + 1 - idx
        );
        const linkedProduct =
          !isCedolinoForm && linkedResearchId
            ? researchesMap.get(linkedResearchId)
            : undefined;
        const hasExistingAttachedFile = Boolean(
          editingDoc?.fileName && !removeCurrentAttachment
        );
        const existingLocalMeta =
          editingDoc?.attachmentKey ? vaultMeta[editingDoc.attachmentKey] : undefined;
        const existingSharePayload = editingDoc
          ? buildDocumentSharePayload(editingDoc)
          : null;
        const canPreviewExisting = Boolean(
          editingDoc &&
            !removeCurrentAttachment &&
            (existingLocalMeta || editingDoc.fileName || editingDoc.cloudUrl)
        );
        const qProd = productPickerQuery.trim().toLowerCase();
        const filteredPickerProducts = researches
          .filter((res) => {
            if (!qProd) return true;
            const roomLbl = res.room ? getResearchRoomLabel(res.room) : '';
            return [res.title, res.brand, res.model, roomLbl]
              .filter(Boolean)
              .some((f) => String(f).toLowerCase().includes(qProd));
          })
          .slice(0, 8);

        const nowFormDt = new Date();
        const formTodayIso = `${nowFormDt.getFullYear()}-${String(nowFormDt.getMonth() + 1).padStart(2, '0')}-${String(nowFormDt.getDate()).padStart(2, '0')}`;
        const linkedReminderObj =
          !isCedolinoForm && linkedReminderId
            ? reminders.find((r) => r.id === linkedReminderId)
            : undefined;
        const qRem = reminderPickerQuery.trim().toLowerCase();
        const sortedRemindersForPicker = [...reminders]
          .map((rem) => ({
            rem,
            lifecycle: computeReminderLifecycle(rem, formTodayIso, carProfile?.currentKm),
          }))
          .sort((a, b) => {
            if (Boolean(a.rem.completed) !== Boolean(b.rem.completed)) {
              return a.rem.completed ? 1 : -1;
            }
            if (Boolean(a.rem.isQuick) !== Boolean(b.rem.isQuick)) {
              return a.rem.isQuick ? 1 : -1;
            }
            return a.lifecycle.dueDateIso.localeCompare(b.lifecycle.dueDateIso);
          });
        const filteredPickerReminders = sortedRemindersForPicker
          .filter(({ rem }) => {
            if (!qRem) return true;
            const catMeta = REMINDER_CATEGORY_META[rem.category];
            return [rem.title, catMeta?.label, catMeta?.shortLabel, rem.vehiclePlate, rem.notes]
              .filter(Boolean)
              .some((f) => String(f).toLowerCase().includes(qRem));
          })
          .slice(0, 10);

        const formCedolinoHolder: CedolinoHolder | null = isCedolinoForm
          ? parseCedolinoHolderFromRef(preservedInternalRef) ??
            getCedolinoHolder({
              referenceCode: preservedInternalRef || referenceCode,
              title,
              fileName: pendingFile?.name || editingDoc?.fileName,
              notes,
              provider,
            })
          : null;
        const formCedolinoHolderLabel = formatCedolinoHolderLabel(formCedolinoHolder);

        const handleCedolinoPeriodChange = (nextMonth: number, nextYear: number) => {
          const day =
            parsedFormDate?.day &&
            parsedFormDate.month === nextMonth &&
            parsedFormDate.year === nextYear
              ? String(parsedFormDate.day).padStart(2, '0')
              : '01';
          setIssueDate(`${day}/${String(nextMonth).padStart(2, '0')}/${nextYear}`);
          setTitle(
            formatCedolinoTitle({
              month: nextMonth,
              year: nextYear,
              holder: formCedolinoHolder,
            })
          );
          setExpiryDate('');
        };

        const handleCedolinoHolderChange = (nextHolder: CedolinoHolder | null) => {
          setPreservedInternalRef(buildRecurringDocumentRef('cedolino', nextHolder));
          if (nextHolder) {
            const nextCfgProvider = cedolinoHolderConfigs[nextHolder].provider;
            const otherHolder: CedolinoHolder = nextHolder === 'maurizio' ? 'roberta' : 'maurizio';
            const otherCfgProvider = cedolinoHolderConfigs[otherHolder].provider;
            const cur = provider.trim();
            if (
              !cur ||
              cur === 'Casa' ||
              cur === 'Datore di Lavoro' ||
              cur === otherCfgProvider
            ) {
              setProvider(nextCfgProvider);
            }
          }
          setTitle((prev) =>
            applyCedolinoHolderToTitle(
              prev ||
                formatCedolinoTitle({
                  month: formCedolinoMonth,
                  year: formCedolinoYear,
                  holder: nextHolder,
                }),
              nextHolder
            )
          );
        };

        const catStyle = CATEGORY_ICON_STYLE[category] || CATEGORY_ICON_STYLE.Altro;
        const CatIcon = catStyle.icon;
        const activeFileName = pendingFile
          ? pendingFile.name
          : hasExistingAttachedFile
            ? resolveDocumentDisplayFileName(
                existingLocalMeta?.fileName,
                resolveDocumentDisplayFileName(editingDoc?.fileName, editingDoc?.title, 'Documento allegato'),
                'Documento allegato'
              )
            : '';
        const activeFileSize = pendingFile
          ? formatFileSize(pendingFile.size)
          : existingLocalMeta?.size
            ? formatFileSize(existingLocalMeta.size)
            : editingDoc?.fileSize
              ? formatFileSize(editingDoc.fileSize)
              : '';
        const isCurrentFilePdf = Boolean(
          (pendingFile &&
            (pendingFile.type === 'application/pdf' || /\.pdf$/i.test(pendingFile.name))) ||
            (!pendingFile &&
              hasExistingAttachedFile &&
              editingDoc &&
              isPdfDocumentCandidate(editingDoc, existingLocalMeta))
        );
        const isCurrentFileEncrypted = Boolean(
          pendingFile
            ? docEncrypted || isCedolinoForm
            : editingDoc?.encrypted || existingLocalMeta?.encrypted
        );
        const fileStatusParts = [
          activeFileSize,
          pendingFile
            ? localOnlySave
              ? 'Solo dispositivo'
              : 'Pronto per il salvataggio'
            : existingLocalMeta
              ? formatStorageStatusLabel(existingLocalMeta)
              : null,
          isCurrentFileEncrypted ? 'Cifrato AES-256' : null,
        ].filter(Boolean);

        const issueIsoValue = italianDateToIsoInput(issueDate);
        const expiryIsoValue = italianDateToIsoInput(expiryDate);
        const hasLegacyIssueText = Boolean(issueDate.trim() && !issueIsoValue);
        const hasLegacyExpiryText = Boolean(expiryDate.trim() && !expiryIsoValue);
        const hasAnyFileAttached = Boolean(pendingFile || hasExistingAttachedFile);

        return (
          <SwipeableSheet
            asForm
            mobileBreakpoint="md"
            disabled={saving}
            onSubmit={handleSubmit}
            onDismiss={() => {
              setShowForm(false);
              resetForm();
            }}
            backdropClassName="fixed inset-0 z-[85] flex items-end md:items-center justify-center bg-stone-950/65 backdrop-blur-xs md:p-4 animate-sheet-backdrop-in"
            sheetClassName="w-full md:max-w-2xl max-h-[min(94vh,100%)] flex flex-col bg-slate-100/95 dark:bg-spesa-canvas border-t md:border border-slate-200 dark:border-spesa-border-strong rounded-t-3xl md:rounded-2xl shadow-2xl overflow-hidden animate-sheet-slide-up"
            ariaLabel={editingDoc ? 'Modifica dettagli o file' : 'Nuovo Documento'}
          >
              {/* Header */}
              <div className="bg-white dark:bg-spesa-card border-b border-slate-200/80 dark:border-spesa-border shrink-0">
                <div className="md:hidden pt-2.5 pb-0.5 flex justify-center">
                  <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-spesa-strong" />
                </div>
                <div className="px-4 py-3 md:px-5 md:py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-base font-bold text-slate-900 dark:text-stone-100 truncate tracking-tight">
                      {editingDoc
                        ? isCedolinoForm
                          ? 'Modifica cedolino'
                          : 'Modifica documento'
                        : isCedolinoForm
                          ? 'Nuovo cedolino'
                          : 'Nuovo documento'}
                    </h2>
                    {editingDoc && (
                      <p className="text-xs text-slate-500 dark:text-stone-400 truncate mt-0.5">
                        {editingDoc.title}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPinned((prev) => !prev)}
                      aria-pressed={pinned}
                      aria-label={pinned ? 'Rimuovi dai preferiti' : 'Aggiungi ai preferiti'}
                      title={pinned ? 'Nei preferiti' : 'Aggiungi ai preferiti'}
                      className={`w-11 h-11 md:w-9 md:h-9 rounded-full flex items-center justify-center border transition-colors ${
                        pinned
                          ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-300 dark:border-amber-500/40 text-amber-600 dark:text-amber-400'
                          : 'bg-slate-100/80 dark:bg-spesa-subtle/80 border-transparent text-slate-500 dark:text-stone-400 hover:bg-slate-200/80 dark:hover:bg-spesa-subtle'
                      }`}
                    >
                      <Star
                        className={`w-4 h-4 ${
                          pinned ? 'fill-amber-400 text-amber-500 dark:text-amber-400' : ''
                        }`}
                      />
                    </button>
                    <button
                      type="button"
                      aria-label="Chiudi"
                      onClick={() => {
                        setShowForm(false);
                        resetForm();
                      }}
                      className="w-11 h-11 md:w-9 md:h-9 rounded-full bg-slate-100/80 dark:bg-spesa-subtle/80 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-stone-400 dark:hover:text-stone-100 transition-colors"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto px-4 py-4 md:px-5 space-y-4">
                {isCedolinoForm && (
                  <div className="rounded-2xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-500/30 px-3.5 py-3 flex items-start gap-2.5 text-xs text-emerald-900 dark:text-emerald-200">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="font-semibold">
                        Cedolino · Cifratura E2EE automatica
                      </div>
                      <div className="text-[11px] text-emerald-800/90 dark:text-emerald-300/90 mt-0.5 leading-relaxed">
                        Salvato in Periodici → Cedolini{formCedolinoHolderLabel ? ` · ${formCedolinoHolderLabel}` : ''} ({formCedolinoYear} · {ITALIAN_MONTHS[formCedolinoMonth - 1]}).
                      </div>
                    </div>
                  </div>
                )}

                {/* 1. FILE HERO CARD */}
                <div className="space-y-1.5">
                  <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-stone-400">
                    File allegato
                  </div>
                  <div className="bg-white dark:bg-spesa-card border border-slate-200/80 dark:border-spesa-border-strong rounded-2xl overflow-hidden shadow-xs">
                    <input
                      ref={formFileInputRef}
                      type="file"
                      onChange={(e) => {
                        setRemoveCurrentAttachment(false);
                        void handleFormFileSelected(e.target.files?.[0] || null);
                      }}
                      className="hidden"
                    />

                    {hasAnyFileAttached ? (
                      <>
                        <div className="p-3.5 flex items-center gap-3">
                          <div
                            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                              isCurrentFileEncrypted
                                ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                                : isCurrentFilePdf
                                  ? 'bg-brand-500/12 text-brand-600 dark:text-brand-400'
                                  : 'bg-sky-500/12 text-sky-600 dark:text-sky-400'
                            }`}
                          >
                            {isCurrentFileEncrypted ? (
                              <ShieldCheck className="w-5 h-5" />
                            ) : isCurrentFilePdf ? (
                              <FileText className="w-5 h-5" />
                            ) : (
                              <Paperclip className="w-5 h-5" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-semibold text-slate-900 dark:text-stone-100 truncate">
                              {activeFileName}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-stone-400 truncate mt-0.5 tabular-nums">
                              {fileStatusParts.length > 0
                                ? fileStatusParts.join(' · ')
                                : 'Allegato pronto'}
                            </div>
                          </div>
                          {hasExistingAttachedFile && !pendingFile && (
                            <button
                              type="button"
                              aria-label="Rimuovi file allegato"
                              title="Rimuovi allegato"
                              onClick={() => setRemoveCurrentAttachment(true)}
                              className="w-10 h-10 rounded-xl flex items-center justify-center text-rose-500 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/15 shrink-0 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>

                        {/* Integrated action strip */}
                        <div className="grid grid-flow-col auto-cols-fr divide-x divide-slate-100 dark:divide-spesa-border border-t border-slate-100 dark:border-spesa-border bg-slate-50/60 dark:bg-spesa-canvas/55">
                          {!pendingFile && editingDoc && canPreviewExisting && existingSharePayload && (
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewTarget({
                                  title: editingDoc.title,
                                  subtitle: `${editingDoc.provider} · ${editingDoc.category}`,
                                  attachmentKey: editingDoc.attachmentKey,
                                  cloudUrl: editingDoc.cloudUrl,
                                  fileName: resolveDocumentDisplayFileName(
                                    existingLocalMeta?.fileName,
                                    resolveDocumentDisplayFileName(editingDoc.fileName, editingDoc.title),
                                    editingDoc.title
                                  ),
                                  mimeType: editingDoc.fileMime,
                                  sharePayload: existingSharePayload,
                                  isPayslip: isCedolinoDocument({
                                    title: editingDoc.title,
                                    provider: editingDoc.provider,
                                    referenceCode: editingDoc.referenceCode,
                                    fileName: editingDoc.fileName,
                                    notes: editingDoc.notes,
                                  }),
                                  documentKind:
                                    getOfficialCareerDocKind({
                                      title: editingDoc.title,
                                      provider: editingDoc.provider,
                                      referenceCode: editingDoc.referenceCode,
                                      fileName: editingDoc.fileName,
                                      notes: editingDoc.notes,
                                    }) === 'cu_cud'
                                      ? 'cu_cud'
                                      : undefined,
                                })
                              }
                              className="min-h-[46px] md:min-h-[40px] px-2 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400 shrink-0" />
                              <span className="truncate">Visualizza</span>
                            </button>
                          )}
                          {!pendingFile && editingDoc && canPreviewExisting && existingSharePayload && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleDownloadItem(existingSharePayload, editingDoc.id)
                              }
                              className="min-h-[46px] md:min-h-[40px] px-2 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 transition-colors"
                            >
                              <Download className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                              <span className="truncate">Scarica</span>
                            </button>
                          )}
                          {!isCedolinoForm &&
                            isCurrentFilePdf &&
                            (pendingFile
                              ? pendingFileMultilang
                              : Boolean(editingDoc && multilingualPdfMap[editingDoc.id])) && (
                            <button
                              type="button"
                              onClick={() => {
                                if (pendingFile) {
                                  setTrimPdfModal({
                                    target: {
                                      title: title.trim() || pendingFile.name,
                                      fileName: pendingFile.name,
                                      file: pendingFile,
                                    },
                                    isPendingFormFile: true,
                                  });
                                } else if (editingDoc) {
                                  openPdfTrimForDocument(editingDoc, editingDoc.attachmentKey);
                                }
                              }}
                              className="min-h-[46px] md:min-h-[40px] px-2 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-brand-700 dark:text-brand-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 transition-colors"
                            >
                              <Scissors className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">Solo IT</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => formFileInputRef.current?.click()}
                            className="min-h-[46px] md:min-h-[40px] px-2 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-brand-700 dark:text-brand-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 transition-colors"
                          >
                            <Upload className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">Sostituisci</span>
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="p-3.5 space-y-2">
                        <button
                          type="button"
                          onClick={() => formFileInputRef.current?.click()}
                          className="w-full min-h-[76px] rounded-xl border border-dashed border-slate-300 dark:border-spesa-border-strong bg-slate-50/70 dark:bg-spesa-canvas/65 hover:bg-slate-100/80 dark:hover:bg-spesa-subtle/70 px-4 py-3 flex items-center gap-3 text-left transition-colors"
                        >
                          <div className="w-10 h-10 rounded-xl bg-brand-500/12 text-brand-600 dark:text-brand-400 flex items-center justify-center shrink-0">
                            <FileUp className="w-5 h-5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                              {isCedolinoForm ? 'Carica PDF del cedolino' : 'Allega PDF, foto o documento'}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-stone-400 mt-0.5 truncate">
                              {removeCurrentAttachment
                                ? 'Allegato rimosso (tocca per sceglierne un altro)'
                                : vaultStorageStatus?.configured
                                  ? 'Sincronizzato su tutti i tuoi dispositivi'
                                  : 'Archivio cloud o solo su questo dispositivo'}
                            </div>
                          </div>
                        </button>
                        {removeCurrentAttachment && (
                          <button
                            type="button"
                            onClick={() => setRemoveCurrentAttachment(false)}
                            className="min-h-[40px] w-full rounded-xl bg-slate-100 dark:bg-spesa-subtle text-xs font-semibold text-slate-700 dark:text-stone-200 hover:bg-slate-200/80 dark:hover:bg-spesa-subtle/80 transition-colors"
                          >
                            Ripristina file precedente
                          </button>
                        )}
                      </div>
                    )}

                    {/* Modern iOS toggles for new pending file */}
                    {pendingFile && (
                      <div className="divide-y divide-slate-100 dark:divide-spesa-border border-t border-slate-100 dark:border-spesa-border">
                        {isCedolinoForm ? (
                          <div className="px-3.5 py-3 flex items-center gap-2.5 text-xs text-emerald-700 dark:text-emerald-300">
                            <ShieldCheck className="w-4 h-4 shrink-0" />
                            <span className="font-medium leading-snug">
                              Cifratura End-to-End AES-256 attiva di default per tutti i cedolini.
                            </span>
                          </div>
                        ) : (
                          <button
                            type="button"
                            role="switch"
                            aria-checked={docEncrypted}
                            onClick={() => {
                              setDocEncrypted((prev) => !prev);
                              setDocEncryptedManual(true);
                            }}
                            className="w-full px-3.5 py-3 min-h-[52px] flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                          >
                            <div className="min-w-0 flex items-start gap-2.5">
                              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                                  Proteggi con cifratura E2EE (AES-256)
                                </div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                                  {autoSensitiveDetected && docEncrypted
                                    ? 'Attivata in automatico: documento sensibile rilevato'
                                    : 'Consigliato per documenti personali, fiscali o contratti'}
                                </div>
                              </div>
                            </div>
                            <span
                              aria-hidden="true"
                              className={`relative inline-flex h-6 w-11 shrink-0 rounded-full p-0.5 transition-colors ${
                                docEncrypted
                                  ? 'bg-emerald-500 dark:bg-emerald-500'
                                  : 'bg-slate-300 dark:bg-slate-700'
                              }`}
                            >
                              <span
                                className={`inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                                  docEncrypted ? 'translate-x-5' : 'translate-x-0'
                                }`}
                              />
                            </span>
                          </button>
                        )}

                        <button
                          type="button"
                          role="switch"
                          aria-checked={localOnlySave}
                          onClick={() => setLocalOnlySave((prev) => !prev)}
                          className="w-full px-3.5 py-3 min-h-[48px] flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <div className="min-w-0 flex items-center gap-2.5">
                            <HardDrive className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                                Salva solo su questo telefono
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                0 byte su cloud
                              </div>
                            </div>
                          </div>
                          <span
                            aria-hidden="true"
                            className={`relative inline-flex h-6 w-11 shrink-0 rounded-full p-0.5 transition-colors ${
                              localOnlySave
                                ? 'bg-brand-600 dark:bg-brand-400'
                                : 'bg-slate-300 dark:bg-slate-700'
                            }`}
                          >
                            <span
                              className={`inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                                localOnlySave ? 'translate-x-5' : 'translate-x-0'
                              }`}
                            />
                          </span>
                        </button>
                      </div>
                    )}

                    {/* Collapsible external URL row */}
                    {(!isCedolinoForm || cloudUrl.trim()) && (
                      <div className="border-t border-slate-100 dark:border-spesa-border">
                        {linkSectionOpen ? (
                          <div className="px-3.5 py-2.5 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <label className="text-[11px] font-medium text-slate-500 dark:text-stone-400">
                                Link esterno / URL sorgente
                              </label>
                              {!cloudUrl.trim() && (
                                <button
                                  type="button"
                                  onClick={() => setLinkSectionOpen(false)}
                                  className="text-xs font-medium text-slate-400 hover:text-slate-700 dark:hover:text-stone-200 px-1.5 py-0.5"
                                >
                                  Nascondi
                                </button>
                              )}
                            </div>
                            <input
                              type="url"
                              value={cloudUrl}
                              onChange={(e) => setCloudUrl(e.target.value)}
                              placeholder="https://..."
                              className="w-full min-h-[40px] md:min-h-[34px] px-2.5 py-1.5 text-base md:text-xs bg-slate-50 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 focus:outline-none focus:border-brand-500"
                            />
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setLinkSectionOpen(true)}
                            className="w-full min-h-[44px] md:min-h-[38px] px-3.5 flex items-center gap-2 text-xs font-semibold text-brand-700 dark:text-brand-300 hover:bg-slate-50/70 dark:hover:bg-spesa-subtle/40 transition-colors"
                          >
                            <Link2 className="w-3.5 h-3.5 shrink-0" />
                            <span>Aggiungi link esterno / Cloud</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* 2. ESSENTIAL FIELDS */}
                {isCedolinoForm ? (
                  <div className="space-y-1.5">
                    <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-stone-400">
                      Dati cedolino
                    </div>
                    <div className="bg-white dark:bg-spesa-card border border-slate-200/80 dark:border-spesa-border-strong rounded-2xl divide-y divide-slate-100 dark:divide-spesa-border shadow-xs overflow-hidden">
                      <div className="grid grid-cols-2 divide-x divide-slate-100 dark:divide-spesa-border">
                        <div className="px-3.5 py-2.5">
                          <label className="block text-[11px] font-medium text-slate-500 dark:text-stone-400">
                            Mese *
                          </label>
                          <select
                            value={formCedolinoMonth}
                            onChange={(e) =>
                              handleCedolinoPeriodChange(Number(e.target.value), formCedolinoYear)
                            }
                            className="w-full min-h-[36px] mt-0.5 bg-transparent text-base md:text-xs font-medium text-slate-900 dark:text-stone-100 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none"
                          >
                            {ITALIAN_MONTHS.map((mName, idx) => (
                              <option key={mName} value={idx + 1}>
                                {mName}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="px-3.5 py-2.5">
                          <label className="block text-[11px] font-medium text-slate-500 dark:text-stone-400">
                            Anno *
                          </label>
                          <select
                            value={formCedolinoYear}
                            onChange={(e) =>
                              handleCedolinoPeriodChange(formCedolinoMonth, Number(e.target.value))
                            }
                            className="w-full min-h-[36px] mt-0.5 bg-transparent text-base md:text-xs font-medium text-slate-900 dark:text-stone-100 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none"
                          >
                            {cedolinoYearOptions.map((yr) => (
                              <option key={yr} value={yr}>
                                {yr}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="px-3.5 py-3 space-y-2">
                        <label className="block text-[11px] font-medium text-slate-500 dark:text-stone-400">
                          Intestatario *
                        </label>
                        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-spesa-subtle/75 border border-slate-200/70 dark:border-spesa-border">
                          {([
                            { id: 'maurizio' as const, label: 'Maurizio' },
                            { id: 'roberta' as const, label: 'Roberta' },
                            { id: null, label: 'Altro' },
                          ]).map((opt) => {
                            const active = formCedolinoHolder === opt.id;
                            return (
                              <button
                                key={opt.id || 'none'}
                                type="button"
                                onClick={() => handleCedolinoHolderChange(opt.id)}
                                className={`min-h-[38px] md:min-h-[32px] px-2 rounded-lg text-xs font-semibold transition-all ${
                                  active
                                    ? opt.id === 'roberta'
                                      ? 'bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-300 shadow-xs'
                                      : opt.id === 'maurizio'
                                        ? 'bg-white dark:bg-slate-800 text-sky-600 dark:text-sky-300 shadow-xs'
                                        : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="px-3.5 py-2.5">
                        <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          Titolo cedolino *
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={80}
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                          placeholder="Es. Cedolino Febbraio 2026"
                          className="w-full min-h-[36px] mt-0.5 bg-transparent text-base md:text-xs font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
                        />
                      </div>

                      <div className="px-3.5 py-2.5">
                        <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          Datore di lavoro / Portale
                        </label>
                        <input
                          type="text"
                          maxLength={80}
                          value={provider}
                          onChange={(e) => setProvider(e.target.value)}
                          placeholder="Es. Azienda, NoiPA, Zucchetti..."
                          className="w-full min-h-[36px] mt-0.5 bg-transparent text-base md:text-xs font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
                        />
                      </div>

                      <div className="px-3.5 py-2.5">
                        <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          Note (opzionali)
                        </label>
                        <textarea
                          rows={2}
                          maxLength={180}
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          placeholder="Eventuali annotazioni..."
                          className="w-full mt-1 bg-transparent text-base md:text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none resize-none"
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Dettagli principali */}
                    <div className="space-y-1.5">
                      <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-stone-400">
                        Dettagli principali
                      </div>
                      <div className="bg-white dark:bg-spesa-card border border-slate-200/80 dark:border-spesa-border-strong rounded-2xl divide-y divide-slate-100 dark:divide-spesa-border shadow-xs overflow-hidden">
                        <div className="px-3.5 py-2.5">
                          <label className="block text-[11px] font-medium text-slate-500 dark:text-stone-400">
                            Titolo documento *
                          </label>
                          <input
                            type="text"
                            required
                            maxLength={80}
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="Es. Manuale Lavatrice Bosch / Polizza Casa"
                            className="w-full min-h-[36px] mt-0.5 bg-transparent text-base md:text-xs font-medium text-slate-900 dark:text-stone-100 placeholder:text-slate-400 focus:outline-none"
                          />
                        </div>

                        <div className="px-3.5 py-2.5 flex items-center gap-3">
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${catStyle.surfaceBg}`}
                          >
                            <CatIcon className={`w-4 h-4 ${catStyle.iconColor}`} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <label className="block text-[11px] font-medium text-slate-500 dark:text-stone-400">
                              Categoria *
                            </label>
                            <select
                              value={category}
                              onChange={(e) =>
                                setCategory(e.target.value as HomeDocumentCategory)
                              }
                              className="w-full min-h-[34px] mt-0.5 bg-transparent text-base md:text-xs font-medium text-slate-900 dark:text-stone-100 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none"
                            >
                              {DOCUMENT_CATEGORIES.map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        {!linkedResearchId && (
                          <div className="px-3.5 py-2.5 flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              <FolderOpen className="w-4 h-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <label className="block text-[11px] font-medium text-slate-500 dark:text-stone-400">
                                Sezione archivio
                              </label>
                              <select
                                value={sectionOverride}
                                onChange={(e) =>
                                  setSectionOverride(e.target.value as ManualDocumentSection)
                                }
                                className="w-full min-h-[34px] mt-0.5 bg-transparent text-base md:text-xs font-medium text-slate-900 dark:text-stone-100 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none"
                              >
                                {MANUAL_SECTION_OPTIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                        )}

                        <div className="px-3.5 py-2.5">
                          <label className="block text-[11px] font-medium text-slate-500 dark:text-stone-400">
                            Marca / Ente / Fornitore
                          </label>
                          <input
                            type="text"
                            maxLength={80}
                            value={provider}
                            onChange={(e) => setProvider(e.target.value)}
                            placeholder="Es. Bosch, WindTre, Intesa, Comune..."
                            className="w-full min-h-[36px] mt-0.5 bg-transparent text-base md:text-xs font-medium text-slate-900 dark:text-stone-100 placeholder:text-slate-400 focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Date, Codice & Note */}
                    <div className="space-y-1.5">
                      <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-stone-400">
                        Date, codice &amp; note
                      </div>
                      <div className="bg-white dark:bg-spesa-card border border-slate-200/80 dark:border-spesa-border-strong rounded-2xl divide-y divide-slate-100 dark:divide-spesa-border shadow-xs overflow-hidden">
                        <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 dark:divide-spesa-border">
                          <div className="px-3.5 py-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                Data documento
                              </label>
                              {issueDate.trim() && (
                                <button
                                  type="button"
                                  aria-label="Svuota data documento"
                                  onClick={() => setIssueDate('')}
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
                                value={issueDate}
                                onChange={(e) => setIssueDate(e.target.value)}
                                placeholder="GG/MM/AAAA"
                                className="w-full min-h-[38px] mt-0.5 bg-transparent font-mono text-base md:text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
                              />
                            ) : (
                              <input
                                type="date"
                                value={issueIsoValue}
                                onChange={(e) =>
                                  setIssueDate(isoInputToItalianDate(e.target.value))
                                }
                                className="w-full min-h-[38px] mt-0.5 bg-transparent font-mono text-base md:text-xs text-slate-900 dark:text-slate-100 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none"
                              />
                            )}
                          </div>

                          <div className="px-3.5 py-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                Scadenza / Rinnovo
                              </label>
                              {expiryDate.trim() && (
                                <button
                                  type="button"
                                  aria-label="Svuota scadenza"
                                  onClick={() => setExpiryDate('')}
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
                                value={expiryDate}
                                onChange={(e) => setExpiryDate(e.target.value)}
                                placeholder="GG/MM/AAAA"
                                className="w-full min-h-[38px] mt-0.5 bg-transparent font-mono text-base md:text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
                              />
                            ) : (
                              <input
                                type="date"
                                value={expiryIsoValue}
                                onChange={(e) =>
                                  setExpiryDate(isoInputToItalianDate(e.target.value))
                                }
                                className="w-full min-h-[38px] mt-0.5 bg-transparent font-mono text-base md:text-xs text-slate-900 dark:text-slate-100 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none"
                              />
                            )}
                          </div>
                        </div>

                        <div className="px-3.5 py-2.5">
                          <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            Codice / N° Pratica
                          </label>
                          <input
                            type="text"
                            maxLength={80}
                            value={referenceCode}
                            onChange={(e) => setReferenceCode(e.target.value)}
                            placeholder="Polizza, pratica o seriale"
                            className="w-full min-h-[36px] mt-0.5 bg-transparent font-mono text-base md:text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
                          />
                        </div>

                        <div className="px-3.5 py-2.5">
                          <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            Note / Dati utili
                          </label>
                          <textarea
                            rows={2}
                            maxLength={180}
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            placeholder="Annotazioni rapide, IBAN, credenziali, posizione..."
                            className="w-full mt-1 bg-transparent text-base md:text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none resize-none"
                          />
                        </div>
                      </div>
                    </div>
                  </>
                )}

                {parseRecurringDocumentRef(preservedInternalRef) && !linkedResearchId && !isCedolinoForm && (
                  <div className="px-3.5 py-3 rounded-2xl bg-brand-50/80 dark:bg-brand-950/35 border border-brand-200/80 dark:border-brand-500/30 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 text-brand-800 dark:text-brand-200 min-w-0">
                      <CalendarClock className="w-4 h-4 text-brand-600 dark:text-brand-400 shrink-0" />
                      <span className="truncate font-medium">
                        Collegato a Documenti Periodici
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPreservedInternalRef('')}
                      className="min-h-[36px] px-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline shrink-0"
                    >
                      Scollega
                    </button>
                  </div>
                )}

                {/* 4. SCALABLE PRODUCT ASSOCIATION (OPTIONAL & SEARCHABLE) */}
                {researches.length > 0 && !isCedolinoForm && (
                  <div className="space-y-1.5">
                    <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-stone-400">
                      Prodotto collegato
                    </div>
                    <div className="bg-white dark:bg-spesa-card border border-slate-200/80 dark:border-spesa-border-strong rounded-2xl overflow-hidden shadow-xs">
                      {linkedProduct ? (
                        <div className="p-3.5 space-y-3">
                          <div className="flex items-center gap-3">
                            {linkedProduct.imageUrl ? (
                              <img
                                src={linkedProduct.imageUrl}
                                alt=""
                                className="w-10 h-10 rounded-xl object-cover border border-slate-200 dark:border-spesa-border bg-white shrink-0"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-xl bg-violet-500/10 flex items-center justify-center shrink-0">
                                <ShoppingBag className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="text-sm font-semibold text-slate-900 dark:text-stone-100 truncate">
                                {linkedProduct.title}
                              </div>
                              <div className="text-xs text-slate-500 dark:text-stone-400 truncate">
                                Prodotto associato
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-spesa-border">
                            <select
                              aria-label="Tipo allegato prodotto"
                              value={linkedDocType}
                              onChange={(e) =>
                                setLinkedDocType(e.target.value as ArticleAttachmentType)
                              }
                              className="flex-1 min-w-[160px] min-h-[44px] md:min-h-[36px] px-3 text-base md:text-xs bg-slate-50 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border-strong rounded-xl text-slate-800 dark:text-stone-200 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-brand-500"
                            >
                              {PRODUCT_LINK_TYPE_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => setProductPickerOpen((prev) => !prev)}
                              className="min-h-[44px] md:min-h-[36px] px-3.5 text-xs font-semibold rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-spesa-subtle/80"
                            >
                              Cambia
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setLinkedResearchId('');
                                setProductPickerOpen(false);
                                setProductPickerQuery('');
                              }}
                              className="min-h-[44px] md:min-h-[36px] px-3 text-xs font-semibold rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                            >
                              Scollega
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setProductPickerOpen((prev) => !prev)}
                          className="w-full min-h-[50px] px-3.5 flex items-center justify-between gap-2 text-left hover:bg-slate-50/70 dark:hover:bg-spesa-subtle/40 transition-colors"
                        >
                          <div className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-stone-200 font-medium">
                            <ShoppingBag className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0" />
                            <span>Collega a un prodotto casa</span>
                          </div>
                          <span className="text-xs font-semibold text-brand-700 dark:text-brand-300">
                            {productPickerOpen ? 'Chiudi' : 'Scegli'}
                          </span>
                        </button>
                      )}

                      {productPickerOpen && (
                        <div className="p-3 border-t border-slate-100 dark:border-spesa-border bg-slate-50/70 dark:bg-spesa-canvas/60 space-y-2">
                          <div className="relative">
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              type="text"
                              value={productPickerQuery}
                              onChange={(e) => setProductPickerQuery(e.target.value)}
                              placeholder={`Cerca tra ${researches.length} prodotti (nome, marca, stanza)...`}
                              className="w-full min-h-[44px] md:min-h-[36px] pl-8 pr-8 text-base md:text-xs bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 focus:outline-none focus:border-brand-500"
                            />
                            {productPickerQuery && (
                              <button
                                type="button"
                                aria-label="Svuota ricerca prodotto"
                                onClick={() => setProductPickerQuery('')}
                                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-stone-200"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                          <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-spesa-border rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card">
                            {filteredPickerProducts.length === 0 ? (
                              <div className="px-3 py-3 text-xs text-slate-500">
                                Nessun prodotto trovato per &ldquo;{productPickerQuery}&rdquo;.
                              </div>
                            ) : (
                              filteredPickerProducts.map((res) => {
                                const roomLbl = res.room ? getResearchRoomLabel(res.room) : '';
                                const sub = [
                                  res.brand,
                                  res.model,
                                  roomLbl && roomLbl !== 'Nessuna stanza' ? roomLbl : '',
                                ]
                                  .filter(Boolean)
                                  .join(' · ');
                                return (
                                  <button
                                    key={res.id}
                                    type="button"
                                    onClick={() => {
                                      setLinkedResearchId(res.id);
                                      setPreservedInternalRef('');
                                      setProductPickerOpen(false);
                                      setProductPickerQuery('');
                                    }}
                                    className={`w-full min-h-[48px] px-3 py-2 text-left flex items-center gap-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors ${
                                      linkedResearchId === res.id
                                        ? 'bg-brand-50/70 dark:bg-brand-500/10'
                                        : ''
                                    }`}
                                  >
                                    {res.imageUrl ? (
                                      <img
                                        src={res.imageUrl}
                                        alt=""
                                        className="w-8 h-8 rounded-lg object-cover border border-slate-200 dark:border-slate-800 bg-white shrink-0"
                                      />
                                    ) : (
                                      <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                                        <ShoppingBag className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
                                      </div>
                                    )}
                                    <div className="min-w-0 flex-1">
                                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                                        {res.title}
                                      </div>
                                      {sub && (
                                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                          {sub}
                                        </div>
                                      )}
                                    </div>
                                  </button>
                                );
                              })
                            )}
                          </div>
                          {researches.length > 8 && !qProd && (
                            <p className="text-[11px] text-slate-400 dark:text-slate-500 px-1">
                              Mostrati i primi 8 di {researches.length} prodotti: digita per filtrare.
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}
                {/* 5. PROMEMORIA COLLEGATO (OPZIONALE & RICERCABILE) */}
                {!isCedolinoForm && (
                  <div ref={reminderPickerSectionRef} className="space-y-1.5">
                    <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-stone-400">
                      Promemoria collegato
                    </div>
                    <div className="bg-white dark:bg-spesa-card border border-slate-200/80 dark:border-spesa-border-strong rounded-2xl overflow-hidden shadow-xs">
                      {linkedReminderObj ? (
                        (() => {
                          const catMeta = REMINDER_CATEGORY_META[linkedReminderObj.category];
                          const lc = computeReminderLifecycle(
                            linkedReminderObj,
                            formTodayIso,
                            carProfile?.currentKm
                          );
                          const statusTxt = linkedReminderObj.completed
                            ? 'Completato'
                            : linkedReminderObj.isQuick
                              ? `Rapido · ${formatIsoToItDate(lc.dueDateIso)}`
                              : `Scad. ${formatIsoToItDate(lc.dueDateIso)}`;
                          return (
                            <div className="p-3.5 space-y-3">
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-amber-500/12 flex items-center justify-center shrink-0">
                                  <Bell className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="text-sm font-semibold text-slate-900 dark:text-stone-100 truncate">
                                    {linkedReminderObj.title}
                                  </div>
                                  <div className="text-xs text-slate-500 dark:text-stone-400 truncate tabular-nums">
                                    {[
                                      catMeta?.shortLabel || linkedReminderObj.category,
                                      statusTxt,
                                      linkedReminderObj.vehiclePlate || '',
                                    ]
                                      .filter(Boolean)
                                      .join(' · ')}
                                  </div>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-spesa-border">
                                <span className="text-[11px] text-slate-500 dark:text-stone-400">
                                  Visibile negli allegati del promemoria
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setReminderPickerOpen((prev) => !prev)}
                                    className="min-h-[44px] md:min-h-[36px] px-3.5 text-xs font-semibold rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-spesa-subtle/80"
                                  >
                                    Cambia
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setLinkedReminderId('');
                                      if (/^ART:/i.test(preservedInternalRef)) {
                                        setPreservedInternalRef('');
                                      }
                                      setReminderPickerOpen(false);
                                      setReminderPickerQuery('');
                                    }}
                                    className="min-h-[44px] md:min-h-[36px] px-3 text-xs font-semibold rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                                  >
                                    Scollega
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })()
                      ) : (
                        <button
                          type="button"
                          onClick={() => setReminderPickerOpen((prev) => !prev)}
                          className="w-full min-h-[50px] px-3.5 flex items-center justify-between gap-2 text-left hover:bg-slate-50/70 dark:hover:bg-spesa-subtle/40 transition-colors"
                        >
                          <div className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-stone-200 font-medium">
                            <Bell className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                            <span>Collega a un promemoria</span>
                          </div>
                          <span className="text-xs font-semibold text-brand-700 dark:text-brand-300">
                            {reminderPickerOpen ? 'Chiudi' : 'Scegli'}
                          </span>
                        </button>
                      )}

                      {reminderPickerOpen && (
                        <div className="p-3 border-t border-slate-100 dark:border-spesa-border bg-slate-50/70 dark:bg-spesa-canvas/60 space-y-2">
                          {reminders.length === 0 ? (
                            <div className="px-3 py-3 text-xs text-slate-500 dark:text-stone-400">
                              Nessun promemoria disponibile. Creane uno prima nella pagina Promemoria.
                            </div>
                          ) : (
                            <>
                              <div className="relative">
                                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                  type="text"
                                  value={reminderPickerQuery}
                                  onChange={(e) => setReminderPickerQuery(e.target.value)}
                                  placeholder={`Cerca tra ${reminders.length} promemoria (titolo, categoria, note)...`}
                                  className="w-full min-h-[44px] md:min-h-[36px] pl-8 pr-8 text-base md:text-xs bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 focus:outline-none focus:border-brand-500"
                                />
                                {reminderPickerQuery && (
                                  <button
                                    type="button"
                                    aria-label="Svuota ricerca promemoria"
                                    onClick={() => setReminderPickerQuery('')}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-stone-200"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                              <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-spesa-border rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card">
                                {filteredPickerReminders.length === 0 ? (
                                  <div className="px-3 py-3 text-xs text-slate-500">
                                    Nessun promemoria trovato per &ldquo;{reminderPickerQuery}&rdquo;.
                                  </div>
                                ) : (
                                  filteredPickerReminders.map(({ rem, lifecycle }) => {
                                    const catMeta = REMINDER_CATEGORY_META[rem.category];
                                    const sub = [
                                      catMeta?.shortLabel || rem.category,
                                      rem.completed
                                        ? 'Completato'
                                        : rem.isQuick
                                          ? `Rapido · ${formatIsoToItDate(lifecycle.dueDateIso)}`
                                          : `Scad. ${formatIsoToItDate(lifecycle.dueDateIso)}`,
                                      rem.vehiclePlate || '',
                                    ]
                                      .filter(Boolean)
                                      .join(' · ');
                                    return (
                                      <button
                                        key={rem.id}
                                        type="button"
                                        onClick={() => {
                                          setLinkedReminderId(rem.id);
                                          if (/^ART:/i.test(preservedInternalRef)) {
                                            setPreservedInternalRef('');
                                          }
                                          setReminderPickerOpen(false);
                                          setReminderPickerQuery('');
                                        }}
                                        className={`w-full min-h-[48px] px-3 py-2 text-left flex items-center gap-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors ${
                                          linkedReminderId === rem.id
                                            ? 'bg-amber-50/70 dark:bg-amber-500/10'
                                            : ''
                                        }`}
                                      >
                                        <div className="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center shrink-0">
                                          <Bell className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                                        </div>
                                        <div className="min-w-0 flex-1">
                                          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                                            {rem.title}
                                          </div>
                                          {sub && (
                                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                                              {sub}
                                            </div>
                                          )}
                                        </div>
                                      </button>
                                    );
                                  })
                                )}
                              </div>
                              {reminders.length > 10 && !qRem && (
                                <p className="text-[11px] text-slate-400 dark:text-slate-500 px-1">
                                  Mostrati i primi 10 di {reminders.length} promemoria: digita per filtrare.
                                </p>
                              )}
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Sticky Footer */}
              <div className="px-4 py-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] md:px-5 md:py-3.5 border-t border-slate-200/80 dark:border-spesa-border bg-white/95 dark:bg-spesa-card/95 backdrop-blur-sm flex items-center justify-end gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    resetForm();
                  }}
                  className="min-h-[48px] md:min-h-[38px] px-4 py-2 text-sm md:text-xs font-semibold text-slate-700 dark:text-stone-300 bg-slate-100 hover:bg-slate-200/80 dark:bg-spesa-subtle dark:hover:bg-spesa-subtle/80 rounded-xl transition-colors"
                >
                  Annulla
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[48px] md:min-h-[38px] flex-1 md:flex-none px-6 py-2.5 md:py-2 text-sm md:text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 dark:text-slate-950 dark:bg-brand-400 dark:hover:bg-brand-300 rounded-xl shadow-xs disabled:opacity-60 transition-colors"
                >
                  {saving ? 'Salvataggio...' : editingDoc ? 'Salva modifiche' : 'Salva documento'}
                </button>
              </div>
          </SwipeableSheet>
        );
      })()}

      {/* ==================== MOBILE STORAGE & OFFLINE BOTTOM SHEET (<768px) ==================== */}
      {mobileStorageSheetOpen && (
        <SwipeableSheet
          mobileBreakpoint="md"
          onDismiss={() => setMobileStorageSheetOpen(false)}
          backdropClassName="fixed inset-0 z-[85] md:hidden flex items-end bg-stone-950/60 backdrop-blur-xs animate-sheet-backdrop-in"
          sheetClassName="w-full max-h-[min(85vh,100%)] overflow-y-auto bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong rounded-t-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 shadow-2xl animate-sheet-slide-up"
          ariaLabel="Storage e Cache Offline"
        >
            <div className="w-10 h-1.5 bg-slate-300 dark:bg-spesa-strong rounded-full mx-auto -mt-1" />

            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-stone-100">
                Storage &amp; Cache Offline
              </h2>
              <button
                type="button"
                aria-label="Chiudi stato storage"
                onClick={() => setMobileStorageSheetOpen(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-500 dark:text-stone-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-spesa-border text-sm">
              <div className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-slate-700 dark:text-stone-200">
                  <Database className="w-4 h-4 text-brand-600 dark:text-brand-400 shrink-0" />
                  <span>File salvati offline</span>
                </div>
                <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-stone-100">
                  {vaultStats.cachedCount} / {vaultStats.totalFiles}
                </span>
              </div>

              {!readOnly && vaultStorageStatus && (
                <div className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-slate-700 dark:text-slate-200">
                    <HardDrive
                      className={`w-4 h-4 shrink-0 ${
                        vaultStorageStatus.configured
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-400'
                      }`}
                    />
                    <span>Archivio sincronizzato</span>
                  </div>
                  <span className="font-semibold text-xs text-slate-800 dark:text-slate-100 tabular-nums">
                    {vaultStorageStatus.configured
                      ? vaultStorageStatus.providerLabel
                      : 'Attivo'}
                  </span>
                </div>
              )}
            </div>

            {precacheProgress && precacheProgress.total > 0 && (
              <div className="text-xs text-brand-700 dark:text-brand-300 tabular-nums">
                Scarico {precacheProgress.completed}/{precacheProgress.total}:{' '}
                {precacheProgress.currentFileName}
              </div>
            )}

            {!readOnly && (vaultStats.totalFiles > 0 || unencryptedSensitiveRows.length > 0) && (
              <div className="space-y-2 pt-1">
                {unencryptedSensitiveRows.length > 0 && (
                  <button
                    type="button"
                    disabled={batchEncrypting}
                    onClick={() => {
                      setMobileStorageSheetOpen(false);
                      void handleEncryptSensitiveDocuments();
                    }}
                    className="min-h-[48px] w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-2xl bg-amber-50 text-amber-800 border border-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30 disabled:opacity-55"
                  >
                    {batchEncrypting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Shield className="w-4 h-4" />
                    )}
                    <span>
                      {batchEncrypting
                        ? 'Cifratura in corso...'
                        : `Cifra ${unencryptedSensitiveRows.length} documenti sensibili (AES-256)`}
                    </span>
                  </button>
                )}

                {vaultStats.totalFiles > 0 && (
                  <button
                    type="button"
                    disabled={precachingAll || (quotaExceeded && vaultStats.missingOffline > 0)}
                    onClick={() => void handlePrecacheAllOffline()}
                    className="min-h-[48px] w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-2xl bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300 disabled:opacity-55"
                  >
                    {precachingAll ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Download className="w-4 h-4" />
                    )}
                    <span>
                      {precachingAll
                        ? `Scarico ${precacheProgress?.completed || 0}/${precacheProgress?.total || 0}...`
                        : vaultStats.missingOffline === 0
                          ? 'Tutti i file già salvati offline'
                          : `Salva ${vaultStats.missingOffline} file offline`}
                    </span>
                  </button>
                )}

                {vaultStorageStatus?.configured && vaultStats.legacyFirestoreCount > 0 && (
                  <button
                    type="button"
                    disabled={migratingStorage}
                    onClick={() => void handleMigrateLegacyStorage()}
                    className="min-h-[48px] w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-2xl bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 disabled:opacity-55"
                  >
                    {migratingStorage ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <HardDrive className="w-4 h-4" />
                    )}
                    <span>
                      {migratingStorage && migrationProgress
                        ? `Sposto ${migrationProgress.done}/${migrationProgress.total}...`
                        : `Sposta ${vaultStats.legacyFirestoreCount} PDF su ${vaultStorageStatus.providerLabel}`}
                    </span>
                  </button>
                )}
              </div>
            )}
        </SwipeableSheet>
      )}

      {/* ==================== MOBILE QUICK ACTION BOTTOM SHEET (<768px) ==================== */}
      {mobileActionTarget && (
        <SwipeableSheet
          mobileBreakpoint="md"
          onDismiss={() => setMobileActionTarget(null)}
          backdropClassName="fixed inset-0 z-[85] md:hidden flex items-end bg-stone-950/60 backdrop-blur-xs animate-sheet-backdrop-in"
          sheetClassName="w-full max-h-[min(85vh,100%)] overflow-y-auto bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong rounded-t-3xl p-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-1.5 shadow-2xl animate-sheet-slide-up"
          ariaLabel="Azioni documento"
        >
            <div className="w-10 h-1.5 bg-slate-300 dark:bg-spesa-strong rounded-full mx-auto mb-2" />

            {mobileActionTarget.kind === 'doc' ? (
              (() => {
                const { row } = mobileActionTarget;
                const { doc, fileKey, sharePayload, editable, deletable } = row;
                const localFile = fileKey ? vaultMeta[fileKey] : undefined;
                const canOpen = Boolean(
                  (!readOnly && (localFile || doc.fileName || doc.attachmentKey)) || doc.cloudUrl
                );
                const isPdf = isPdfDocumentCandidate(doc, localFile);
                return (
                  <>
                    <div className="px-2 pb-2.5 border-b border-slate-100 dark:border-spesa-border">
                      <div className="text-sm font-bold text-slate-900 dark:text-stone-100 truncate">
                        {doc.title}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-stone-400 truncate mt-0.5">
                        {doc.provider} · {doc.category}
                      </div>
                    </div>

                    {canOpen && (
                      <button
                        type="button"
                        onClick={() => {
                          setMobileActionTarget(null);
                          openDocumentPreview(row);
                        }}
                        className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-semibold text-brand-700 dark:text-brand-300 hover:bg-slate-100 dark:hover:bg-spesa-subtle"
                      >
                        <Eye className="w-4 h-4 shrink-0" />
                        <span>{isPdf ? 'Visualizza PDF' : 'Visualizza documento'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setMobileActionTarget(null);
                        void handleDownloadItem(sharePayload, row.rowKey);
                      }}
                      className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-slate-800 dark:text-stone-100 hover:bg-slate-100 dark:hover:bg-spesa-subtle"
                    >
                      <Download className="w-4 h-4 shrink-0 text-slate-500 dark:text-stone-400" />
                      <span>
                        {isPdf && !readOnly ? 'Scarica PDF sul telefono' : 'Scarica sul telefono'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setMobileActionTarget(null);
                        setShareItem(sharePayload);
                      }}
                      className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-slate-800 dark:text-stone-100 hover:bg-slate-100 dark:hover:bg-spesa-subtle"
                    >
                      <Share2 className="w-4 h-4 shrink-0 text-slate-500 dark:text-stone-400" />
                      <span>Condividi</span>
                    </button>

                    {row.origin.key === 'macchina' && onOpenCar && (
                      <button
                        type="button"
                        onClick={() => {
                          setMobileActionTarget(null);
                          onOpenCar();
                        }}
                        className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-500/10"
                      >
                        <Car className="w-4 h-4 shrink-0" />
                        <span>Apri scheda Auto {carPlate}</span>
                      </button>
                    )}

                    {row.origin.key === 'ricerche' && onOpenResearches && (
                      <button
                        type="button"
                        onClick={() => {
                          setMobileActionTarget(null);
                          onOpenResearches();
                        }}
                        className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-violet-700 dark:text-violet-300 hover:bg-violet-50 dark:hover:bg-violet-500/10"
                      >
                        <ShoppingBag className="w-4 h-4 shrink-0" />
                        <span>Apri in Prodotti</span>
                      </button>
                    )}

                    {linkedReminderByDocId.has(doc.id) && onOpenReminders && (
                      <button
                        type="button"
                        onClick={() => {
                          setMobileActionTarget(null);
                          onOpenReminders(linkedReminderByDocId.get(doc.id)?.id);
                        }}
                        className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-500/10"
                      >
                        <Bell className="w-4 h-4 shrink-0" />
                        <span>Apri in Promemoria</span>
                      </button>
                    )}

                    {!readOnly && editable && !isCedolinoDocument(doc) && (
                      <button
                        type="button"
                        onClick={() => {
                          setMobileActionTarget(null);
                          openEditForm(doc, { openReminderPicker: true });
                        }}
                        className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-500/10"
                      >
                        <Bell className="w-4 h-4 shrink-0" />
                        <span>
                          {linkedReminderByDocId.has(doc.id)
                            ? 'Cambia / scollega promemoria'
                            : 'Collega a promemoria'}
                        </span>
                      </button>
                    )}

                    {!readOnly &&
                      editable &&
                      isPdfDocumentCandidate(doc, localFile) &&
                      !isCedolinoDocument(doc) &&
                      Boolean(multilingualPdfMap[doc.id]) && (
                      <button
                        type="button"
                        onClick={() => {
                          setMobileActionTarget(null);
                          openPdfTrimForDocument(doc, fileKey);
                        }}
                        className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-brand-700 dark:text-brand-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Scissors className="w-4 h-4 shrink-0" />
                        <span>Estrai solo Italiano + copertina (PDF)</span>
                      </button>
                    )}

                    {!readOnly && editable && (
                      <button
                        type="button"
                        onClick={() => {
                          setMobileActionTarget(null);
                          void handleTogglePinned(doc);
                        }}
                        className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-slate-800 dark:text-stone-100 hover:bg-slate-100 dark:hover:bg-spesa-subtle"
                      >
                        <Star
                          className={`w-4 h-4 shrink-0 ${
                            doc.pinned ? 'fill-amber-500 text-amber-500' : 'text-slate-500 dark:text-stone-400'
                          }`}
                        />
                        <span>{doc.pinned ? 'Rimuovi dai preferiti' : 'Aggiungi ai preferiti'}</span>
                      </button>
                    )}

                    {!readOnly && editable && (
                      <button
                        type="button"
                        onClick={() => {
                          setMobileActionTarget(null);
                          openEditForm(doc);
                        }}
                        className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-slate-800 dark:text-stone-100 hover:bg-slate-100 dark:hover:bg-spesa-subtle"
                      >
                        <Pencil className="w-4 h-4 shrink-0 text-slate-500 dark:text-stone-400" />
                        <span>Modifica dettagli / file</span>
                      </button>
                    )}

                    {!readOnly && deletable && (
                      <button
                        type="button"
                        onClick={() => {
                          setMobileActionTarget(null);
                          setPendingDelete({ type: 'document', doc });
                        }}
                        className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                      >
                        <Trash2 className="w-4 h-4 shrink-0" />
                        <span>Elimina documento</span>
                      </button>
                    )}
                  </>
                );
              })()
            ) : (
              (() => {
                const { bill } = mobileActionTarget;
                const localFile = bill.fileKey ? vaultMeta[bill.fileKey] : undefined;
                const canOpen = !readOnly && Boolean(localFile);
                const canDelete = canDeleteUnifiedBill(bill);
                return (
                  <>
                    <div className="px-2 pb-2.5 border-b border-slate-100 dark:border-spesa-border">
                      <div className="text-sm font-bold text-slate-900 dark:text-stone-100 truncate">
                        {bill.displayTitle}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-stone-400 truncate mt-0.5 tabular-nums">
                        {bill.subtitleParts.join(' · ')}
                      </div>
                    </div>

                    {canOpen && (
                      <button
                        type="button"
                        onClick={() => {
                          setMobileActionTarget(null);
                          openBillPreview(bill);
                        }}
                        className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-semibold text-brand-700 dark:text-brand-300 hover:bg-slate-100 dark:hover:bg-spesa-subtle"
                      >
                        <Eye className="w-4 h-4 shrink-0" />
                        <span>Visualizza PDF</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setMobileActionTarget(null);
                        void handleDownloadItem(bill.payload, bill.id);
                      }}
                      className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-slate-800 dark:text-stone-100 hover:bg-slate-100 dark:hover:bg-spesa-subtle"
                    >
                      <Download className="w-4 h-4 shrink-0 text-slate-500 dark:text-stone-400" />
                      <span>
                        {canOpen && !readOnly ? 'Scarica PDF sul telefono' : 'Scarica riepilogo'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setMobileActionTarget(null);
                        setShareItem(bill.payload);
                      }}
                      className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-slate-800 dark:text-stone-100 hover:bg-slate-100 dark:hover:bg-spesa-subtle"
                    >
                      <Share2 className="w-4 h-4 shrink-0 text-slate-500 dark:text-stone-400" />
                      <span>Condividi</span>
                    </button>

                    {onOpenBills && (
                      <button
                        type="button"
                        onClick={() => {
                          setMobileActionTarget(null);
                          onOpenBills();
                        }}
                        className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-500/10"
                      >
                        <Receipt className="w-4 h-4 shrink-0" />
                        <span>Apri in Bollette</span>
                      </button>
                    )}

                    {!readOnly && bill.fileKey && !localFile && (
                      <button
                        type="button"
                        onClick={() => {
                          setMobileActionTarget(null);
                          setAttachingBillKey(bill.fileKey);
                          billAttachInputRef.current?.click();
                        }}
                        className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-slate-800 dark:text-stone-100 hover:bg-slate-100 dark:hover:bg-spesa-subtle"
                      >
                        <FileUp className="w-4 h-4 shrink-0 text-brand-600 dark:text-brand-400" />
                        <span>Allega PDF originale</span>
                      </button>
                    )}

                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => {
                          setMobileActionTarget(null);
                          setPendingDelete({ type: 'bill', item: bill });
                        }}
                        className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                      >
                        <Trash2 className="w-4 h-4 shrink-0" />
                        <span>Elimina</span>
                      </button>
                    )}
                  </>
                );
              })()
            )}

            <button
              type="button"
              onClick={() => setMobileActionTarget(null)}
              className="min-h-[44px] w-full rounded-xl bg-slate-100 dark:bg-spesa-subtle text-xs font-semibold text-slate-700 dark:text-stone-200 mt-1"
            >
              Annulla
            </button>
        </SwipeableSheet>
      )}

      {shareItem && (
        <ShareSheetModal
          item={shareItem}
          readOnly={readOnly}
          onClose={() => setShareItem(null)}
        />
      )}

      <DocumentPreviewModal
        target={previewTarget}
        onClose={() => setPreviewTarget(null)}
      />

      <PdfItalianTrimModal
        target={trimPdfModal?.target || null}
        onClose={() => setTrimPdfModal(null)}
        onSaveTrimmedFile={handleSaveTrimmedDocument}
      />

      {pendingDelete && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center bg-stone-950/60 dark:bg-black/75 backdrop-blur-sm p-4 safe-sheet-backdrop">
          <div className="w-full max-w-md max-h-full overflow-y-auto bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong rounded-2xl shadow-2xl p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-slate-900 dark:text-stone-100">
                  {pendingDelete.type === 'document'
                    ? `Eliminare "${pendingDelete.doc.title}"?`
                    : `Eliminare "${pendingDelete.item.displayTitle}"?`}
                </h3>
                <p className="text-xs text-slate-600 dark:text-stone-300 leading-relaxed">
                  {pendingDelete.type === 'document'
                    ? 'Verrà rimosso sia dall’archivio su Firebase (e dalla eventuale pagina collegata) sia il file allegato.'
                    : 'Verrà rimossa sia dalla pagina Bollette che dall’archivio Documenti insieme all’eventuale PDF allegato.'}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-spesa-border">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setPendingDelete(null)}
                className="min-h-[44px] md:min-h-0 px-4 py-2 text-xs font-medium text-slate-700 dark:text-stone-200 bg-slate-100 hover:bg-slate-200 dark:bg-spesa-subtle dark:hover:bg-spesa-subtle/80 rounded-xl"
              >
                Annulla
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void confirmDelete()}
                className="min-h-[44px] md:min-h-0 px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-xl"
              >
                {deleting ? 'Eliminazione...' : 'Elimina'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
