import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Award,
  BadgePercent,
  BarChart3,
  BookOpen,
  Briefcase,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Euro,
  ExternalLink,
  Eye,
  FileText,
  FileUp,
  Gift,
  GraduationCap,
  GripVertical,
  HeartPulse,
  HelpCircle,
  Landmark,
  Layers,
  Loader2,
  Lock,
  Pencil,
  PieChart as PieChartIcon,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  TrendingUp,
  Utensils,
  X,
} from 'lucide-react';
import {
  HomeDocumentRecord,
  WorkCareerProfile,
  WorkHealthClaimRecord,
  WorkHealthPolicyInfo,
  WorkHolderId,
  WorkLockableProfileField,
  WorkPayslipEntry,
  WorkPayslipLineItem,
  WorkProfileFieldLock,
  WorkRalHistoryItem,
  WorkWelfareConfig,
  WorkWelfareEntry,
} from '../types/home';
import { useReorderableSections } from '../hooks/useReorderableSections';
import {
  detectPayslipHolderFromText,
  extractMonthAndYearFromDoc,
  formatCedolinoHolderLabel,
  getCedolinoHolder,
  getOfficialCareerDocKind,
  isCorruptedPayslipCompanyLabel,
  ITALIAN_MONTHS,
  OfficialCareerDocKind,
} from '../utils/recurringDocuments';
import {
  canEncryptVaultFilesNow,
  createGoogleAccountVaultSetup,
  getVaultCryptoState,
  VaultE2eeConfig,
  waitForPendingAccountAutoUnlock,
} from '../utils/vaultCrypto';
import {
  computeLockedProfileFromPayslips,
  computeWorkCareerAnalytics,
  formatContractTypeLabel,
  formatPayslipPeriodLabel,
} from '../utils/workCareerStore';
import {
  explainPayslipLineItem,
  PAYSLIP_GLOSSARY_CATEGORY_LABELS,
  PAYSLIP_GLOSSARY_ENTRIES,
  PayslipGlossaryCategory,
} from '../utils/payslipGlossary';
import {
  getAppSettings,
  subscribeAppSettings,
  updateAppSettings,
} from '../utils/appSettings';
import { triggerHaptic } from '../utils/haptics';
import { AccessUnlockBanner } from './AccessUnlockBanner';
import { PayslipInteractiveModal, PayslipInteractiveTarget } from './PayslipInteractiveModal';
import { DragOverlaySectionMeta, SectionDragOverlay } from './SectionDragOverlay';
import { SplitSortControl, SplitSortOption } from './SplitSortControl';
import { SwipeableSheet } from './SwipeableSheet';
import { WorkCareerMobileView } from './WorkCareerMobileView';
import { WorkHealthCuContribution, WorkHealthSection } from './WorkHealthSection';
import { defaultWorkHealthPolicy, WORK_HEALTH_OPEN_STATUSES } from '../utils/workHealthStore';
import { WorkBenefitsSection } from './WorkBenefitsSection';
import { WorkWelfareSection } from './WorkWelfareSection';
import { defaultWorkWelfareConfig } from '../utils/workWelfareStore';

interface WorkCareerViewProps {
  profiles: Record<WorkHolderId, WorkCareerProfile>;
  profileLocks?: Record<WorkHolderId, Partial<Record<WorkLockableProfileField, WorkProfileFieldLock>>>;
  payslips: WorkPayslipEntry[];
  cedolinoDocuments: HomeDocumentRecord[];
  officialCareerDocuments?: HomeDocumentRecord[];
  ownerUid: string | null;
  userEmail?: string | null;
  readOnly?: boolean;
  onSignIn?: () => void;
  onSaveProfile: (profile: WorkCareerProfile) => Promise<void>;
  onUpsertPayslip: (
    entry: Omit<WorkPayslipEntry, 'id'>,
    existingId?: string,
    options?: { fromPdfParser?: boolean }
  ) => Promise<void>;
  onDeleteEntry: (id: string) => Promise<void>;
  onDeleteSourceDocument?: (docId: string) => Promise<void>;
  onSaveVaultE2eeConfig?: (cfg: VaultE2eeConfig) => Promise<void>;
  onUploadOfficialCareerDocument?: (
    file: File,
    preferredHolder: WorkHolderId
  ) => Promise<{
    kindLabel: string;
    holder: WorkHolderId;
    highlights: string[];
    docTitle: string;
    syncedToWork?: boolean;
    docKind?: OfficialCareerDocKind | 'cedolino';
    docId?: string;
  }>;
  onOpenDocuments?: () => void;
  healthPolicies?: Record<WorkHolderId, WorkHealthPolicyInfo>;
  healthClaims?: WorkHealthClaimRecord[];
  onSaveHealthPolicy?: (policy: WorkHealthPolicyInfo) => Promise<void>;
  onUpsertHealthClaim?: (
    claim: Omit<WorkHealthClaimRecord, 'id'>,
    existingId?: string
  ) => Promise<void>;
  welfareConfigs?: Record<WorkHolderId, WorkWelfareConfig>;
  welfareEntries?: WorkWelfareEntry[];
  onSaveWelfareConfig?: (config: WorkWelfareConfig) => Promise<void>;
  onUpsertWelfareEntry?: (
    entry: Omit<WorkWelfareEntry, 'id'>,
    existingId?: string
  ) => Promise<void>;
  onDeleteWelfareEntry?: (id: string) => Promise<void>;
}

type WorkSectionId =
  | 'kpi_crescita'
  | 'crescita_netto'
  | 'andamento_mensile'
  | 'buoni_pasto'
  | 'sanita_metasalute'
  | 'welfare_epassi'
  | 'benefits_sconti'
  | 'scuola_compensi'
  | 'crescita_annuale'
  | 'radiografia_busta'
  | 'proiezione_pensione'
  | 'scenari_pensione'
  | 'elenco_dati';

type WorkPayslipSortKey = 'period' | 'net_pay';

const WORK_PAYSLIP_SORT_OPTIONS: readonly SplitSortOption<WorkPayslipSortKey>[] = [
  {
    key: 'period',
    label: 'Ordine (Periodo)',
    shortLabel: 'Ordine',
    defaultDir: 'desc',
    ascLabel: 'Dal più vecchio al più recente',
    descLabel: 'Dal più recente al più vecchio',
  },
  {
    key: 'net_pay',
    label: 'Compenso cedolino (Netto)',
    shortLabel: 'Compenso',
    defaultDir: 'desc',
    ascLabel: 'Dal compenso più basso al più alto',
    descLabel: 'Dal compenso più alto al più basso',
  },
];

const DEFAULT_WORK_SECTION_ORDER: readonly WorkSectionId[] = [
  'kpi_crescita',
  'crescita_netto',
  'andamento_mensile',
  'buoni_pasto',
  'sanita_metasalute',
  'welfare_epassi',
  'benefits_sconti',
  'scuola_compensi',
  'crescita_annuale',
  'radiografia_busta',
  'proiezione_pensione',
  'scenari_pensione',
  'elenco_dati',
];

const COLLAPSED_SECTIONS_STORAGE_KEY = 'myhome_lavoro_collapsed_sections_v1';

function formatEur(val: number | null | undefined, decimals = 0): string {
  if (typeof val !== 'number' || !Number.isFinite(val)) return '—';
  return new Intl.NumberFormat('it-IT', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(val);
}

function formatPct(val: number | null | undefined, signed = false): string {
  if (typeof val !== 'number' || !Number.isFinite(val)) return '—';
  const sign = signed && val > 0 ? '+' : '';
  return `${sign}${val.toFixed(1).replace('.', ',')}%`;
}

function formatYearsMonths(decimalYears: number): string {
  const years = Math.floor(decimalYears);
  const months = Math.round((decimalYears - years) * 12);
  if (months === 12) return `${years + 1} anni`;
  return months > 0 ? `${years}a ${months}m` : `${years} anni`;
}

export function WorkCareerView({
  profiles,
  profileLocks,
  payslips,
  cedolinoDocuments,
  officialCareerDocuments = [],
  ownerUid,
  readOnly = false,
  onSignIn,
  onSaveProfile,
  onUpsertPayslip,
  onDeleteEntry,
  onDeleteSourceDocument,
  onSaveVaultE2eeConfig,
  onUploadOfficialCareerDocument,
  onOpenDocuments,
  healthPolicies,
  healthClaims = [],
  onSaveHealthPolicy,
  onUpsertHealthClaim,
  welfareConfigs,
  welfareEntries = [],
  onSaveWelfareConfig,
  onUpsertWelfareEntry,
  onDeleteWelfareEntry,
}: WorkCareerViewProps) {
  const [activeHolder, setActiveHolder] = useState<WorkHolderId>('maurizio');
  const [selectedWorkYear, setSelectedWorkYear] = useState<'all' | number>('all');
  const [selectedMonthlyYear, setSelectedMonthlyYear] = useState<'all' | number>('all');
  const [selectedTicketYear, setSelectedTicketYear] = useState<'all' | number>('all');
  const [selectedBreakdownPeriod, setSelectedBreakdownPeriod] = useState<
    'latest' | 'all' | number | `cu_${number}`
  >('latest');
  const [netGrowthMode, setNetGrowthMode] = useState<'monthly' | 'annual'>('monthly');
  const [netTrendExcludeSpecial, setNetTrendExcludeSpecial] = useState(true);
  const [payslipSort, setPayslipSort] = useState<{
    key: WorkPayslipSortKey;
    dir: 'asc' | 'desc';
  }>(() => {
    const s = getAppSettings();
    return { key: s.workPayslipSortKey, dir: s.workPayslipSortDir };
  });
  const payslipSortRef = useRef(payslipSort);
  payslipSortRef.current = payslipSort;
  const [dataTab, setDataTab] = useState<'cedolini' | 'cu_docs' | 'ral'>('cedolini');
  const [notice, setNotice] = useState<{ tone: 'ok' | 'info' | 'warn'; text: string } | null>(
    null
  );

  // What-if live simulation overrides (null = use saved profile)
  const [whatIfSalaryGrowth, setWhatIfSalaryGrowth] = useState<number | null>(null);
  const [whatIfFundYield, setWhatIfFundYield] = useState<number | null>(null);
  const [whatIfExtraPct, setWhatIfExtraPct] = useState<number | null>(null);
  const [whatIfTargetAge, setWhatIfTargetAge] = useState<number | null>(null);
  const [whatIfTfrMode, setWhatIfTfrMode] = useState<WorkCareerProfile['tfrDestination'] | null>(
    null
  );
  const [savingWhatIf, setSavingWhatIf] = useState(false);

  // Modals / Sheets
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profileDraft, setProfileDraft] = useState<WorkCareerProfile>(profiles[activeHolder]);
  const [savingProfile, setSavingProfile] = useState(false);

  const [showPayslipModal, setShowPayslipModal] = useState(false);
  const [editingPayslipId, setEditingPayslipId] = useState<string | null>(null);
  const [payYear, setPayYear] = useState<number>(new Date().getFullYear());
  const [payMonth, setPayMonth] = useState<number>(new Date().getMonth() + 1);
  const [paySpecialTag, setPaySpecialTag] = useState<'' | 'Tredicesima' | 'Quattordicesima'>('');
  const [payCompany, setPayCompany] = useState('');
  const [payNet, setPayNet] = useState('');
  const [payGross, setPayGross] = useState('');
  const [payIrpef, setPayIrpef] = useState('');
  const [payInps, setPayInps] = useState('');
  const [payTfr, setPayTfr] = useState('');
  const [payOvertime, setPayOvertime] = useState('');
  const [payMealVouchersCount, setPayMealVouchersCount] = useState('');
  const [payMealVouchersTotal, setPayMealVouchersTotal] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [savingPayslip, setSavingPayslip] = useState(false);

  const [pendingDeleteId, setPendingDeleteId] = useState<{
    id: string;
    label: string;
    sourceDocId?: string;
    deleteType?: 'payslip' | 'official_doc';
  } | null>(null);
  const [alsoDeleteSourceDoc, setAlsoDeleteSourceDoc] = useState(true);
  const [pendingDeleteRalYear, setPendingDeleteRalYear] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Direct official career & cedolino multi-PDF uploader
  const officialUploadInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadingOfficialDocs, setUploadingOfficialDocs] = useState(false);

  // Full payslip & CU inspection modals (Radiografia Completa)
  const [inspectingPayslipId, setInspectingPayslipId] = useState<string | null>(null);
  const [interactivePayslipEntryId, setInteractivePayslipEntryId] = useState<string | null>(null);
  const [inspectingCuDocId, setInspectingCuDocId] = useState<string | null>(null);
  const [interactiveCuDocId, setInteractiveCuDocId] = useState<string | null>(null);
  const [inspectNoteDraft, setInspectNoteDraft] = useState('');
  const [savingInspectNote, setSavingInspectNote] = useState(false);
  const [showLineExplanations, setShowLineExplanations] = useState(true);
  const [inspectLineFilter, setInspectLineFilter] = useState<
    'all' | 'competenza' | 'trattenuta' | 'ticket_info'
  >('all');
  const [inspectLineQuery, setInspectLineQuery] = useState('');

  // Payslip glossary sheet
  const [showGlossaryModal, setShowGlossaryModal] = useState(false);
  const [glossaryCategory, setGlossaryCategory] = useState<'all' | PayslipGlossaryCategory>('all');
  const [glossaryQuery, setGlossaryQuery] = useState('');

  // Reset what-if overrides & year filter when switching holder
  useEffect(() => {
    setWhatIfSalaryGrowth(null);
    setWhatIfFundYield(null);
    setWhatIfExtraPct(null);
    setWhatIfTargetAge(null);
    setWhatIfTfrMode(null);
    setSelectedWorkYear('all');
    setSelectedMonthlyYear('all');
    setSelectedTicketYear('all');
    setSelectedBreakdownPeriod('latest');
    setInspectingPayslipId(null);
    setInteractivePayslipEntryId(null);
    setInspectingCuDocId(null);
    setInteractiveCuDocId(null);
    setInspectLineQuery('');
  }, [activeHolder]);

  // Collapsible & reorderable section state
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>(
    () => getAppSettings().workCollapsedSections
  );
  const collapsedSectionsRef = useRef(collapsedSections);
  collapsedSectionsRef.current = collapsedSections;

  useEffect(() => {
    return subscribeAppSettings((next) => {
      if (
        next.workPayslipSortKey !== payslipSortRef.current.key ||
        next.workPayslipSortDir !== payslipSortRef.current.dir
      ) {
        setPayslipSort({
          key: next.workPayslipSortKey,
          dir: next.workPayslipSortDir,
        });
      }
      const prevCollapsed = collapsedSectionsRef.current;
      const nextCollapsed = next.workCollapsedSections;
      const prevKeys = Object.keys(prevCollapsed).filter((k) => prevCollapsed[k]);
      const nextKeys = Object.keys(nextCollapsed).filter((k) => nextCollapsed[k]);
      if (
        prevKeys.length !== nextKeys.length ||
        nextKeys.some((k) => !prevCollapsed[k])
      ) {
        setCollapsedSections(nextCollapsed);
      }
    });
  }, []);

  useEffect(() => {
    const s = getAppSettings();
    if (
      s.workPayslipSortKey !== payslipSort.key ||
      s.workPayslipSortDir !== payslipSort.dir
    ) {
      updateAppSettings({
        workPayslipSortKey: payslipSort.key,
        workPayslipSortDir: payslipSort.dir,
      });
    }
  }, [payslipSort]);

  const toggleSectionCollapse = (id: WorkSectionId) => {
    setCollapsedSections((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      if (!next[id]) {
        delete next[id];
      }
      try {
        window.localStorage.setItem(COLLAPSED_SECTIONS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota
      }
      updateAppSettings({ workCollapsedSections: next });
      return next;
    });
  };

  const {
    sectionOrder,
    dragState,
    dragInitialIndexRef,
    dragSlotPitch,
    setVisibleIds,
    getSectionRef,
    getDragSlotRef,
    getHeaderHoldProps,
    suppressClickRef,
  } = useReorderableSections<WorkSectionId>(
    'myhome_lavoro_section_order_v2',
    DEFAULT_WORK_SECTION_ORDER
  );

  const savedProfile = profiles[activeHolder];
  const activeProfileLocks = useMemo(
    () =>
      profileLocks?.[activeHolder] ||
      computeLockedProfileFromPayslips(savedProfile, payslips).lockedFields,
    [profileLocks, activeHolder, savedProfile, payslips]
  );
  const inspectingPayslip = useMemo(
    () => (inspectingPayslipId ? payslips.find((p) => p.id === inspectingPayslipId) || null : null),
    [inspectingPayslipId, payslips]
  );
  const cedolinoDocById = useMemo(() => {
    const map = new Map<string, HomeDocumentRecord>();
    for (const d of cedolinoDocuments) {
      map.set(d.id, d);
    }
    return map;
  }, [cedolinoDocuments]);
  const inspectingLinkedDoc = useMemo(
    () => (inspectingPayslip?.sourceDocId ? cedolinoDocById.get(inspectingPayslip.sourceDocId) || null : null),
    [inspectingPayslip, cedolinoDocById]
  );
  const interactivePayslipEntry = useMemo(
    () =>
      interactivePayslipEntryId
        ? payslips.find((p) => p.id === interactivePayslipEntryId) || null
        : null,
    [interactivePayslipEntryId, payslips]
  );
  const interactivePayslipDoc = useMemo(
    () =>
      interactivePayslipEntry?.sourceDocId
        ? cedolinoDocById.get(interactivePayslipEntry.sourceDocId) || null
        : null,
    [interactivePayslipEntry, cedolinoDocById]
  );
  const interactivePayslipTarget = useMemo<PayslipInteractiveTarget | null>(() => {
    if (!interactivePayslipEntry || !interactivePayslipDoc?.attachmentKey) return null;
    return {
      title: `${formatPayslipPeriodLabel(interactivePayslipEntry)} · ${formatCedolinoHolderLabel(
        interactivePayslipEntry.holder
      )}`,
      subtitle:
        interactivePayslipEntry.company || savedProfile.companyName || undefined,
      attachmentKey: interactivePayslipDoc.attachmentKey,
      fileName: interactivePayslipDoc.fileName || interactivePayslipDoc.title,
      readOnly,
    };
  }, [interactivePayslipEntry, interactivePayslipDoc, savedProfile.companyName, readOnly]);
  const officialDocById = useMemo(() => {
    const map = new Map<string, HomeDocumentRecord>();
    for (const d of officialCareerDocuments) {
      map.set(d.id, d);
    }
    return map;
  }, [officialCareerDocuments]);
  const isRalItemFromCu = (r: WorkRalHistoryItem): boolean => {
    if (/certificazione unica|\(cu\)|\bcud\b/i.test(r.notes || '')) return true;
    if (typeof r.taxableIrpefEur === 'number' || typeof r.irpefPaidEur === 'number') return true;
    if (r.sourceDocId) {
      const linked = officialDocById.get(r.sourceDocId);
      if (linked && getOfficialCareerDocKind(linked) === 'cu_cud') return true;
    }
    return false;
  };
  const findCuRalForDoc = (doc: HomeDocumentRecord | null | undefined): WorkRalHistoryItem | null => {
    if (!doc) return null;
    const direct = savedProfile.ralHistory.find((r) => r.sourceDocId === doc.id);
    if (direct) return direct;
    if (getOfficialCareerDocKind(doc) !== 'cu_cud') return null;
    const cuItems = savedProfile.ralHistory.filter(isRalItemFromCu);
    if (cuItems.length === 0) return null;
    const yrMatches = [doc.title, doc.fileName, doc.issueDate]
      .filter(Boolean)
      .join(' ')
      .match(/\b(20\d{2})\b/g)
      ?.map(Number) || [];
    for (const yr of yrMatches) {
      const exact = cuItems.find((r) => r.year === yr);
      if (exact) return exact;
      const prev = cuItems.find((r) => r.year === yr - 1);
      if (prev) return prev;
    }
    return cuItems.length === 1 ? cuItems[0] : null;
  };
  const inspectingCuDoc = useMemo(
    () => (inspectingCuDocId ? officialDocById.get(inspectingCuDocId) || null : null),
    [inspectingCuDocId, officialDocById]
  );
  const inspectingCuRal = useMemo(
    () => findCuRalForDoc(inspectingCuDoc),
    [inspectingCuDoc, savedProfile.ralHistory]
  );
  const interactiveCuDoc = useMemo(
    () => (interactiveCuDocId ? officialDocById.get(interactiveCuDocId) || null : null),
    [interactiveCuDocId, officialDocById]
  );
  const interactiveCuRal = useMemo(
    () => findCuRalForDoc(interactiveCuDoc),
    [interactiveCuDoc, savedProfile.ralHistory]
  );
  const interactiveCuTarget = useMemo<PayslipInteractiveTarget | null>(() => {
    if (!interactiveCuDoc?.attachmentKey) return null;
    return {
      title: interactiveCuDoc.title || 'Certificazione Unica (CU)',
      subtitle: [
        interactiveCuRal?.company || interactiveCuDoc.provider,
        interactiveCuRal ? `Anno redditi ${interactiveCuRal.year}` : undefined,
        formatCedolinoHolderLabel(activeHolder),
      ]
        .filter(Boolean)
        .join(' · '),
      attachmentKey: interactiveCuDoc.attachmentKey,
      fileName: interactiveCuDoc.fileName || interactiveCuDoc.title,
      readOnly,
    };
  }, [interactiveCuDoc, interactiveCuRal, activeHolder, readOnly]);
  const filteredGlossaryEntries = useMemo(() => {
    const q = glossaryQuery
      .trim()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    return PAYSLIP_GLOSSARY_ENTRIES.filter((entry) => {
      if (glossaryCategory !== 'all' && entry.category !== glossaryCategory) return false;
      if (!q) return true;
      const haystack = [entry.term, ...(entry.aliases || []), entry.shortMeaning, entry.detail]
        .join(' ')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [glossaryCategory, glossaryQuery]);
  const effectiveProfile = useMemo<WorkCareerProfile>(
    () => ({
      ...savedProfile,
      expectedSalaryGrowthPct:
        whatIfSalaryGrowth !== null ? whatIfSalaryGrowth : savedProfile.expectedSalaryGrowthPct,
      expectedFundYieldPct:
        whatIfFundYield !== null ? whatIfFundYield : savedProfile.expectedFundYieldPct,
      fondoPensioneExtraPct:
        whatIfExtraPct !== null ? whatIfExtraPct : savedProfile.fondoPensioneExtraPct,
      targetRetirementAge:
        whatIfTargetAge !== null ? whatIfTargetAge : savedProfile.targetRetirementAge,
      tfrDestination: whatIfTfrMode !== null ? whatIfTfrMode : savedProfile.tfrDestination,
    }),
    [
      savedProfile,
      whatIfSalaryGrowth,
      whatIfFundYield,
      whatIfExtraPct,
      whatIfTargetAge,
      whatIfTfrMode,
    ]
  );

  const hasWhatIfChanges =
    whatIfSalaryGrowth !== null ||
    whatIfFundYield !== null ||
    whatIfExtraPct !== null ||
    whatIfTargetAge !== null ||
    whatIfTfrMode !== null;

  const analytics = useMemo(
    () => computeWorkCareerAnalytics(effectiveProfile, payslips),
    [effectiveProfile, payslips]
  );

  const isTeacherPa = analytics.isTeacherPa;

  const holderHealthPolicy = useMemo<WorkHealthPolicyInfo>(
    () =>
      healthPolicies?.[activeHolder] ??
      defaultWorkHealthPolicy(activeHolder, effectiveProfile.companyName || savedProfile.companyName),
    [healthPolicies, activeHolder, effectiveProfile.companyName, savedProfile.companyName]
  );

  const holderHealthClaims = useMemo(
    () => healthClaims.filter((c) => c.holder === activeHolder),
    [healthClaims, activeHolder]
  );

  const holderWelfareConfig = useMemo<WorkWelfareConfig>(
    () =>
      welfareConfigs?.[activeHolder] ??
      defaultWorkWelfareConfig(activeHolder, effectiveProfile.companyName || savedProfile.companyName),
    [welfareConfigs, activeHolder, effectiveProfile.companyName, savedProfile.companyName]
  );

  const holderWelfareEntries = useMemo(
    () => welfareEntries.filter((e) => e.holder === activeHolder),
    [welfareEntries, activeHolder]
  );

  const healthCuContributions = useMemo<WorkHealthCuContribution[]>(() => {
    const out: WorkHealthCuContribution[] = [];
    for (const r of effectiveProfile.ralHistory ?? []) {
      if (typeof r.healthFundEur === 'number' && r.healthFundEur > 0) {
        out.push({ year: r.year, amountEur: r.healthFundEur });
      }
    }
    return out.sort((a, b) => b.year - a.year);
  }, [effectiveProfile.ralHistory]);

  const healthPayslipMentionCount = useMemo(() => {
    return payslips.filter(
      (p) =>
        p.holder === activeHolder &&
        p.lineItems?.some((li) =>
          /metasalute|fondo\s*est|cassa\s*sanit|quas/i.test(li.description)
        )
    ).length;
  }, [payslips, activeHolder]);

  const showHealthSection =
    !isTeacherPa ||
    holderHealthClaims.length > 0 ||
    Boolean(holderHealthPolicy.planName?.trim() || holderHealthPolicy.policyNumber?.trim());

  const showWelfareSection =
    !isTeacherPa ||
    holderWelfareEntries.length > 0 ||
    Boolean(holderWelfareConfig.updatedAtMs);

  const showBenefitsSection =
    !isTeacherPa ||
    Boolean(holderWelfareConfig.discountsPortalUrl || holderWelfareConfig.updatedAtMs);

  const visibleSectionOrder = useMemo(
    () =>
      sectionOrder.filter((secId) => {
        if (isTeacherPa && secId === 'buoni_pasto') return false;
        if (!isTeacherPa && secId === 'scuola_compensi') return false;
        if (secId === 'sanita_metasalute' && !showHealthSection) return false;
        if (secId === 'welfare_epassi' && !showWelfareSection) return false;
        if (secId === 'benefits_sconti' && !showBenefitsSection) return false;
        return true;
      }),
    [sectionOrder, isTeacherPa, showHealthSection, showWelfareSection, showBenefitsSection]
  );

  useEffect(() => {
    setVisibleIds(visibleSectionOrder);
  }, [visibleSectionOrder, setVisibleIds]);

  const holderPayslips = useMemo(
    () => payslips.filter((p) => p.holder === activeHolder),
    [payslips, activeHolder]
  );

  const holderCedolinoDocs = useMemo(() => {
    return cedolinoDocuments.filter((doc) => {
      const h = getCedolinoHolder(doc);
      // Match explicit holder or unassigned cedolini when viewing Maurizio (primary)
      if (h === activeHolder) return true;
      if (h === null && activeHolder === 'maurizio') return true;
      return false;
    });
  }, [cedolinoDocuments, activeHolder]);

  const compareOfficialCareerDocsByPeriod = (
    a: HomeDocumentRecord,
    b: HomeDocumentRecord,
    dirMult: number
  ): number => {
    const cuA = findCuRalForDoc(a);
    const cuB = findCuRalForDoc(b);
    const extA = extractMonthAndYearFromDoc(a);
    const extB = extractMonthAndYearFromDoc(b);
    const yearA = cuA?.year ?? extA.year ?? 0;
    const yearB = cuB?.year ?? extB.year ?? 0;
    const monthA = extA.month ?? 0;
    const monthB = extB.month ?? 0;
    const hasA = yearA > 0 || extA.sortMs > 0;
    const hasB = yearB > 0 || extB.sortMs > 0;
    if (hasA !== hasB) return hasA ? -1 : 1;
    if (yearA !== yearB) return (yearA - yearB) * dirMult;
    if (monthA !== monthB) return (monthA - monthB) * dirMult;
    if (extA.sortMs !== extB.sortMs) return (extA.sortMs - extB.sortMs) * dirMult;
    return (a.title || '').localeCompare(b.title || '', 'it') * dirMult;
  };

  const holderOfficialCareerDocs = useMemo(() => {
    const otherHolder: WorkHolderId = activeHolder === 'maurizio' ? 'roberta' : 'maurizio';
    const syncedHere = new Set(savedProfile.syncedCareerDocIds || []);
    const syncedOther = new Set(profiles[otherHolder]?.syncedCareerDocIds || []);
    return [...officialCareerDocuments]
      .filter((doc) => {
        if (syncedHere.has(doc.id)) return true;
        if (syncedOther.has(doc.id)) return false;
        const h = detectPayslipHolderFromText(
          [doc.title, doc.notes, doc.provider].filter(Boolean).join('\n'),
          doc.fileName || ''
        );
        if (h === activeHolder) return true;
        if (h === null && activeHolder === 'maurizio') return true;
        return false;
      })
      .sort((a, b) => compareOfficialCareerDocsByPeriod(a, b, -1));
  }, [
    officialCareerDocuments,
    activeHolder,
    savedProfile.syncedCareerDocIds,
    profiles,
    savedProfile.ralHistory,
  ]);

  const payslipBySourceDocId = useMemo(() => {
    const map = new Map<string, WorkPayslipEntry>();
    for (const p of holderPayslips) {
      if (p.sourceDocId) map.set(p.sourceDocId, p);
    }
    return map;
  }, [holderPayslips]);

  const availableMonthlyYears = useMemo(() => {
    const set = new Set<number>();
    for (const m of analytics.monthlySeries) set.add(m.year);
    return Array.from(set).sort((a, b) => b - a);
  }, [analytics.monthlySeries]);

  const getOfficialDocYear = (doc: HomeDocumentRecord): number | null => {
    const cu = findCuRalForDoc(doc);
    if (cu?.year) return cu.year;
    const issueMatch = (doc.issueDate || '').match(/\b(20\d{2})\b/);
    if (issueMatch) return Number(issueMatch[1]);
    const titleMatch = `${doc.title || ''} ${doc.fileName || ''}`.match(/\b(20\d{2})\b/);
    return titleMatch ? Number(titleMatch[1]) : null;
  };

  const availableWorkYears = useMemo(() => {
    const set = new Set<number>();
    for (const m of analytics.monthlySeries) set.add(m.year);
    for (const a of analytics.annualSeries) set.add(a.year);
    for (const d of holderOfficialCareerDocs) {
      const yr = getOfficialDocYear(d);
      if (yr) set.add(yr);
    }
    return Array.from(set).sort((a, b) => b - a);
  }, [analytics.monthlySeries, analytics.annualSeries, holderOfficialCareerDocs]);

  const handleSelectGlobalWorkYear = (nextYear: 'all' | number) => {
    triggerHaptic('selection');
    setSelectedWorkYear(nextYear);
    if (nextYear === 'all') {
      setSelectedMonthlyYear('all');
      setSelectedTicketYear('all');
      setSelectedBreakdownPeriod('latest');
      return;
    }
    setSelectedMonthlyYear(nextYear);
    setSelectedTicketYear(nextYear);
    const hasPayslipsInYear = analytics.monthlySeries.some((m) => m.year === nextYear);
    const hasCuInYear = analytics.annualSeries.some(
      (a) =>
        a.year === nextYear &&
        (a.ralSource === 'cu_cud' ||
          a.netSource === 'cu_cud' ||
          a.taxableIrpefEur !== undefined)
    );
    if (hasPayslipsInYear) {
      setSelectedBreakdownPeriod(nextYear);
    } else if (hasCuInYear) {
      setSelectedBreakdownPeriod(`cu_${nextYear}`);
    } else {
      setSelectedBreakdownPeriod(nextYear);
    }
  };

  const yearFilteredOfficialCareerDocs = useMemo(() => {
    const dirMult = payslipSort.dir === 'asc' ? 1 : -1;
    const filtered =
      selectedWorkYear === 'all'
        ? holderOfficialCareerDocs
        : holderOfficialCareerDocs.filter((doc) => getOfficialDocYear(doc) === selectedWorkYear);
    return [...filtered].sort((a, b) => {
      if (payslipSort.key === 'net_pay') {
        const cuA = findCuRalForDoc(a);
        const cuB = findCuRalForDoc(b);
        const valA = cuA?.netAnnualEur ?? cuA?.ralEur;
        const valB = cuB?.netAnnualEur ?? cuB?.ralEur;
        const hasValA = typeof valA === 'number' && Number.isFinite(valA);
        const hasValB = typeof valB === 'number' && Number.isFinite(valB);
        if (hasValA !== hasValB) return hasValA ? -1 : 1;
        if (hasValA && hasValB && Math.abs(valA - valB) > 0.001) {
          return (valA - valB) * dirMult;
        }
      }
      return compareOfficialCareerDocsByPeriod(a, b, dirMult);
    });
  }, [holderOfficialCareerDocs, selectedWorkYear, savedProfile.ralHistory, payslipSort]);

  const yearFilteredAnnualSeries = useMemo(() => {
    if (selectedWorkYear === 'all') return analytics.annualSeries;
    return analytics.annualSeries.filter((row) => row.year === selectedWorkYear);
  }, [analytics.annualSeries, selectedWorkYear]);

  const yearFilteredPayslipSeries = useMemo(() => {
    if (selectedWorkYear === 'all') return analytics.monthlySeries;
    return analytics.monthlySeries.filter((m) => m.year === selectedWorkYear);
  }, [analytics.monthlySeries, selectedWorkYear]);

  const sortedFilteredPayslipSeries = useMemo(() => {
    const dirMult = payslipSort.dir === 'asc' ? 1 : -1;
    const tagWeight = (t?: 'Tredicesima' | 'Quattordicesima' | null) =>
      t === 'Quattordicesima' ? 1 : t === 'Tredicesima' ? 2 : 0;

    return [...yearFilteredPayslipSeries].sort((a, b) => {
      if (payslipSort.key === 'net_pay') {
        const diff = a.netPayEur - b.netPayEur;
        if (Math.abs(diff) > 0.001) return diff * dirMult;
      }
      if (a.year !== b.year) return (a.year - b.year) * dirMult;
      if (a.month !== b.month) return (a.month - b.month) * dirMult;
      return (tagWeight(a.specialTag) - tagWeight(b.specialTag)) * dirMult;
    });
  }, [yearFilteredPayslipSeries, payslipSort]);

  const scopedYearKpis = useMemo(() => {
    if (selectedWorkYear === 'all') return null;
    const rows = yearFilteredPayslipSeries;
    const ordinary = rows.filter((m) => m.month <= 12 && !m.specialTag);
    const annRow = analytics.annualSeries.find((a) => a.year === selectedWorkYear) || null;
    const latestRow = rows[rows.length - 1] || null;
    const avgOrdNet =
      ordinary.length > 0
        ? Math.round((ordinary.reduce((s, m) => s + m.netPayEur, 0) / ordinary.length) * 100) / 100
        : annRow?.avgMonthlyNetEur ?? null;
    const sumNet = Math.round(rows.reduce((s, m) => s + m.netPayEur, 0) * 100) / 100;
    const ticketRows = rows.filter((m) => m.mealVouchersTotalEur > 0 || m.mealVouchersCount > 0);
    const sumTicketsEur =
      Math.round(rows.reduce((s, m) => s + m.mealVouchersTotalEur, 0) * 100) / 100;
    const sumTicketsCount = rows.reduce((s, m) => s + m.mealVouchersCount, 0);
    const latestTicket = ticketRows[ticketRows.length - 1] || null;
    const sumAccessoriScuola =
      Math.round(rows.reduce((s, m) => s + m.accessoriScuolaEur, 0) * 100) / 100;
    const latestAccessori =
      rows.length > 0 ? rows[rows.length - 1].accessoriScuolaEur : null;
    const latestRpd =
      [...rows].reverse().find((r) => r.rpdFixedEur > 0)?.rpdFixedEur ??
      analytics.latestRpdFixedEur;
    const sumTfrEur =
      rows.length > 0
        ? Math.round(rows.reduce((s, m) => s + m.tfrMonthEur, 0) * 100) / 100
        : annRow?.totalTfrAccruedEur ?? 0;

    return {
      year: selectedWorkYear,
      latestRow,
      avgOrdNet,
      sumNet,
      payslipCount: rows.length,
      annRow,
      sumTicketsEur,
      sumTicketsCount,
      latestTicket,
      sumAccessoriScuola,
      latestAccessori,
      latestRpd,
      sumTfrEur,
    };
  }, [selectedWorkYear, yearFilteredPayslipSeries, analytics]);

  const netGrowthAnalytics = useMemo(() => {
    const baseMonthlyAll = yearFilteredPayslipSeries;
    const hasSpecialMonthly = baseMonthlyAll.some(
      (m) => m.specialTag === 'Tredicesima' || m.specialTag === 'Quattordicesima' || m.month > 12
    );
    const filteredMonthly =
      netTrendExcludeSpecial && baseMonthlyAll.some((m) => m.month <= 12 && !m.specialTag)
        ? baseMonthlyAll.filter((m) => m.month <= 12 && !m.specialTag)
        : baseMonthlyAll;

    const firstMonthlyNet = filteredMonthly[0]?.netPayEur ?? null;
    const monthlyPoints = filteredMonthly.map((m) => {
      const deltaEur =
        firstMonthlyNet !== null
          ? Math.round((m.netPayEur - firstMonthlyNet) * 100) / 100
          : 0;
      const deltaPct =
        firstMonthlyNet && firstMonthlyNet > 0
          ? Math.round(((m.netPayEur - firstMonthlyNet) / firstMonthlyNet) * 1000) / 10
          : 0;
      return {
        ...m,
        deltaFromStartEur: deltaEur,
        deltaFromStartPct: deltaPct,
      };
    });

    const firstMonthly = monthlyPoints[0] || null;
    const lastMonthly = monthlyPoints[monthlyPoints.length - 1] || null;
    const monthlyGainEur =
      firstMonthly && lastMonthly
        ? Math.round((lastMonthly.netPayEur - firstMonthly.netPayEur) * 100) / 100
        : null;
    const monthlyGainPct =
      firstMonthly && lastMonthly && firstMonthly.netPayEur > 0
        ? Math.round(
            ((lastMonthly.netPayEur - firstMonthly.netPayEur) / firstMonthly.netPayEur) * 1000
          ) / 10
        : null;

    const validAnnual = analytics.annualSeries.filter((a) => a.netAnnualEur > 0);
    const firstAnnualNet = validAnnual[0]?.netAnnualEur ?? null;
    const annualPoints = validAnnual.map((a) => {
      const deltaEur =
        firstAnnualNet !== null
          ? Math.round((a.netAnnualEur - firstAnnualNet) * 100) / 100
          : 0;
      const deltaPct =
        firstAnnualNet && firstAnnualNet > 0
          ? Math.round(((a.netAnnualEur - firstAnnualNet) / firstAnnualNet) * 1000) / 10
          : 0;
      return {
        ...a,
        yearLabel: String(a.year),
        deltaFromStartEur: deltaEur,
        cumulativeNetPct: deltaPct,
      };
    });
    const firstAnnual = annualPoints[0] || null;
    const lastAnnual = annualPoints[annualPoints.length - 1] || null;
    const annualGainEur =
      firstAnnual && lastAnnual
        ? Math.round((lastAnnual.netAnnualEur - firstAnnual.netAnnualEur) * 100) / 100
        : null;
    const annualGainPct =
      firstAnnual && lastAnnual && firstAnnual.netAnnualEur > 0
        ? Math.round(
            ((lastAnnual.netAnnualEur - firstAnnual.netAnnualEur) / firstAnnual.netAnnualEur) * 1000
          ) / 10
        : null;

    return {
      hasSpecialMonthly,
      monthlyPoints,
      firstMonthly,
      lastMonthly,
      monthlyGainEur,
      monthlyGainPct,
      annualPoints,
      firstAnnual,
      lastAnnual,
      annualGainEur,
      annualGainPct,
    };
  }, [yearFilteredPayslipSeries, analytics.annualSeries, netTrendExcludeSpecial]);

  const effectiveMonthlyYear =
    selectedWorkYear !== 'all' ? selectedWorkYear : selectedMonthlyYear;
  const effectiveTicketYear =
    selectedWorkYear !== 'all' ? selectedWorkYear : selectedTicketYear;

  const filteredMonthlySeries = useMemo(() => {
    if (effectiveMonthlyYear === 'all') return analytics.monthlySeries;
    return analytics.monthlySeries.filter((m) => m.year === effectiveMonthlyYear);
  }, [analytics.monthlySeries, effectiveMonthlyYear]);

  const filteredTicketSeries = useMemo(() => {
    const base =
      effectiveTicketYear === 'all'
        ? analytics.monthlySeries
        : analytics.monthlySeries.filter((m) => m.year === effectiveTicketYear);
    return base.filter((m) => m.mealVouchersTotalEur > 0 || m.mealVouchersCount > 0 || !m.specialTag);
  }, [analytics.monthlySeries, effectiveTicketYear]);

  const hasAnyTicketData = useMemo(
    () => analytics.monthlySeries.some((m) => m.mealVouchersTotalEur > 0 || m.mealVouchersCount > 0),
    [analytics.monthlySeries]
  );

  const allTicketChartCount = useMemo(
    () =>
      analytics.monthlySeries.filter(
        (m) => m.mealVouchersTotalEur > 0 || m.mealVouchersCount > 0 || !m.specialTag
      ).length,
    [analytics.monthlySeries]
  );

  const ticketDisplayStats = useMemo(() => {
    const withTickets = filteredTicketSeries.filter(
      (m) => m.mealVouchersTotalEur > 0 || m.mealVouchersCount > 0
    );
    const latestSlice =
      withTickets.length > 0
        ? withTickets[withTickets.length - 1]
        : filteredTicketSeries[filteredTicketSeries.length - 1] || null;
    const periodTotalEur =
      Math.round(filteredTicketSeries.reduce((s, x) => s + x.mealVouchersTotalEur, 0) * 100) / 100;
    const periodCount = filteredTicketSeries.reduce((s, x) => s + x.mealVouchersCount, 0);
    const avgMonthEur =
      withTickets.length > 0
        ? Math.round((periodTotalEur / withTickets.length) * 100) / 100
        : 0;
    const targetYear =
      typeof effectiveTicketYear === 'number'
        ? effectiveTicketYear
        : analytics.monthlySeries[analytics.monthlySeries.length - 1]?.year ||
          new Date().getFullYear();
    const yearRows = analytics.monthlySeries.filter((m) => m.year === targetYear);
    const yearEur = Math.round(yearRows.reduce((s, x) => s + x.mealVouchersTotalEur, 0) * 100) / 100;
    const yearCount = yearRows.reduce((s, x) => s + x.mealVouchersCount, 0);

    return {
      latestSlice,
      targetYear,
      yearEur,
      yearCount,
      avgMonthEur,
      periodTotalEur,
      periodCount,
      monthsWithTicketsCount: withTickets.length,
    };
  }, [filteredTicketSeries, effectiveTicketYear, analytics.monthlySeries]);

  const adjacentInspectingPayslips = useMemo(() => {
    if (!inspectingPayslip) return { prev: null as WorkPayslipEntry | null, next: null as WorkPayslipEntry | null };
    const idx = analytics.monthlySeries.findIndex((m) => m.entryId === inspectingPayslip.id);
    if (idx < 0) return { prev: null, next: null };
    const prevId = idx > 0 ? analytics.monthlySeries[idx - 1].entryId : null;
    const nextId =
      idx < analytics.monthlySeries.length - 1 ? analytics.monthlySeries[idx + 1].entryId : null;
    return {
      prev: prevId ? payslips.find((p) => p.id === prevId) || null : null,
      next: nextId ? payslips.find((p) => p.id === nextId) || null : null,
    };
  }, [inspectingPayslip, analytics.monthlySeries, payslips]);

  const cuAnnualYears = useMemo(
    () =>
      analytics.annualSeries
        .filter(
          (a) =>
            a.ralSource === 'cu_cud' ||
            a.netSource === 'cu_cud' ||
            a.taxableIrpefEur !== undefined
        )
        .sort((a, b) => b.year - a.year),
    [analytics.annualSeries]
  );

  // Radiografia / Donut data for selected period
  const breakdownMetrics = useMemo(() => {
    const list = analytics.monthlySeries;

    // Explicit Certificazione Unica year selected (either alongside monthly payslips or alone)
    if (
      typeof selectedBreakdownPeriod === 'string' &&
      selectedBreakdownPeriod.startsWith('cu_')
    ) {
      const targetYear = Number(selectedBreakdownPeriod.slice(3));
      const ann = cuAnnualYears.find((a) => a.year === targetYear);
      if (ann) {
        const grossEur =
          ann.ralEur > 0
            ? ann.ralEur
            : Math.round(((ann.taxableIrpefEur || 0) + ann.totalInpsWorkerEur) * 100) / 100;
        const netEur = ann.netAnnualEur;
        const inpsWorkerEur =
          ann.totalInpsWorkerEur > 0
            ? ann.totalInpsWorkerEur
            : Math.round(grossEur * 0.0919 * 100) / 100;
        const irpefEur =
          ann.totalIrpefEur > 0
            ? ann.totalIrpefEur
            : Math.max(0, Math.round((grossEur - netEur - inpsWorkerEur) * 100) / 100);
        const inpsEmployerEur = Math.round(grossEur * 0.2381 * 100) / 100;
        const tfrEur = ann.totalTfrAccruedEur;
        return {
          titleLabel: `Certificazione Unica ${ann.year} (Anno intero)`,
          isCuCertified: true,
          cuYear: ann.year,
          cuTaxableIrpefEur: ann.taxableIrpefEur,
          cuWelfareBenefitEur: ann.welfareBenefitEur,
          cuHealthFundEur: ann.healthFundEur,
          netEur,
          irpefEur,
          inpsWorkerEur,
          tfrEur,
          ticketEur: 0,
          inpsEmployerEur,
          grossEur,
        };
      }
    }

    if (list.length === 0) {
      // Synthesize breakdown from latest CU (certified) or RAL estimate when no monthly payslips exist
      if (analytics.currentRalEur > 0 || cuAnnualYears.length > 0) {
        const latestAnn =
          cuAnnualYears[0] ||
          [...analytics.annualSeries].reverse().find((a) => a.ralEur > 0) ||
          analytics.annualSeries[analytics.annualSeries.length - 1];
        const isCu =
          latestAnn?.netSource === 'cu_cud' || latestAnn?.ralSource === 'cu_cud';
        const annualGross =
          latestAnn?.ralEur && latestAnn.ralEur > 0
            ? latestAnn.ralEur
            : analytics.currentRalEur;
        const annualNet = latestAnn?.netAnnualEur || Math.round(annualGross * 0.7);
        const inpsWorker =
          isCu && latestAnn.totalInpsWorkerEur > 0
            ? latestAnn.totalInpsWorkerEur
            : Math.round(annualGross * 0.0919);
        const irpef =
          isCu && latestAnn.totalIrpefEur > 0
            ? latestAnn.totalIrpefEur
            : Math.max(0, Math.round(annualGross - annualNet - inpsWorker));
        const inpsEmployer = Math.round(annualGross * 0.2381);
        const tfr =
          isCu
            ? latestAnn.totalTfrAccruedEur
            : latestAnn?.totalTfrAccruedEur || Math.round(annualGross * 0.0691);
        return {
          titleLabel: isCu
            ? `Certificazione Unica ${latestAnn.year} (Anno intero)`
            : `Stima su RAL ${formatEur(annualGross)}/anno`,
          isCuCertified: isCu,
          cuYear: isCu ? latestAnn.year : undefined,
          cuTaxableIrpefEur: isCu ? latestAnn.taxableIrpefEur : undefined,
          cuWelfareBenefitEur: isCu ? latestAnn.welfareBenefitEur : undefined,
          cuHealthFundEur: isCu ? latestAnn.healthFundEur : undefined,
          netEur: Math.round(annualNet * 100) / 100,
          irpefEur: Math.round(irpef * 100) / 100,
          inpsWorkerEur: Math.round(inpsWorker * 100) / 100,
          tfrEur: Math.round(tfr * 100) / 100,
          ticketEur: 0,
          inpsEmployerEur: Math.round(inpsEmployer * 100) / 100,
          grossEur: Math.round(annualGross * 100) / 100,
        };
      }
      return null;
    }

    let slice = list;
    let titleLabel = 'Media storica cedolini';
    if (selectedBreakdownPeriod === 'latest') {
      const last = list[list.length - 1];
      slice = [last];
      titleLabel = last.label;
    } else if (typeof selectedBreakdownPeriod === 'number') {
      const yrSlice = list.filter((m) => m.year === selectedBreakdownPeriod);
      if (yrSlice.length > 0) {
        slice = yrSlice;
        titleLabel = `Totale ${selectedBreakdownPeriod} (${yrSlice.length} cedolini)`;
      }
    } else {
      titleLabel = `Cumulativo (${list.length} cedolini)`;
    }

    const netEur = Math.round(slice.reduce((s, x) => s + x.netPayEur, 0) * 100) / 100;
    const irpefEur = Math.round(slice.reduce((s, x) => s + x.irpefPaidEur, 0) * 100) / 100;
    const inpsWorkerEur = Math.round(slice.reduce((s, x) => s + x.inpsWorkerEur, 0) * 100) / 100;
    const tfrEur = Math.round(slice.reduce((s, x) => s + x.tfrMonthEur, 0) * 100) / 100;
    const ticketEur = Math.round(slice.reduce((s, x) => s + x.mealVouchersTotalEur, 0) * 100) / 100;
    const grossEur = Math.round(slice.reduce((s, x) => s + x.grossPayEur, 0) * 100) / 100;
    const inpsEmployerEur = Math.round(grossEur * 0.2381 * 100) / 100;

    return {
      titleLabel,
      isCuCertified: false,
      cuYear: undefined as number | undefined,
      cuTaxableIrpefEur: undefined as number | undefined,
      cuWelfareBenefitEur: undefined as number | undefined,
      cuHealthFundEur: undefined as number | undefined,
      netEur,
      irpefEur,
      inpsWorkerEur,
      tfrEur,
      ticketEur,
      inpsEmployerEur,
      grossEur,
    };
  }, [analytics, selectedBreakdownPeriod, cuAnnualYears]);

  const breakdownPieData = useMemo(() => {
    if (!breakdownMetrics) return [];
    return [
      { name: 'Netto in tasca', value: breakdownMetrics.netEur, color: '#10b981' },
      { name: 'Tasse IRPEF', value: breakdownMetrics.irpefEur, color: '#f43f5e' },
      { name: 'Pensione INPS', value: breakdownMetrics.inpsWorkerEur, color: '#0ea5e9' },
    ].filter((d) => d.value > 0);
  }, [breakdownMetrics]);

  // Comparison chart: Current/Future Net Salary vs Pension Scenarios
  const scenarioComparisonChartData = useMemo(() => {
    const projectedLastNet =
      analytics.targetProjection?.projectedMonthlyNetEur ||
      analytics.avgMonthlyNet12mEur ||
      (analytics.currentRalEur > 0
        ? Math.round((analytics.currentRalEur * 0.7) / effectiveProfile.mensilitaCount)
        : 2000);
    const items: {
      name: string;
      shortName: string;
      Stipendio: number;
      InpsNetto: number;
      Integrativa: number;
      totale: number;
    }[] = [
      {
        name: 'Stipendio Finale',
        shortName: 'Stipendio',
        Stipendio: Math.round(projectedLastNet),
        InpsNetto: 0,
        Integrativa: 0,
        totale: Math.round(projectedLastNet),
      },
    ];
    for (const sc of analytics.scenarios) {
      const shortName =
        sc.id === 'anticipata'
          ? 'Anticipata'
          : sc.id === 'vecchiaia'
            ? 'Vecchiaia'
            : sc.label.replace(/\s*\(.*?\)/g, '').slice(0, 12);
      items.push({
        name: sc.label,
        shortName,
        Stipendio: 0,
        InpsNetto: Math.round(sc.monthlyInpsNetEur),
        Integrativa: Math.round(sc.monthlyIntegrativeNetEur),
        totale: Math.round(sc.monthlyTotalNetEur),
      });
    }
    return items;
  }, [analytics, effectiveProfile.mensilitaCount]);

  // ---------------------------------------------------------------------------
  // Handlers
  // ---------------------------------------------------------------------------

  function openInspectPayslipModal(entry: WorkPayslipEntry) {
    triggerHaptic('selection');
    setInspectingPayslipId(entry.id);
    setInspectNoteDraft(entry.notes || '');
    setInspectLineFilter('all');
    setInspectLineQuery('');
  }

  async function handleSaveInspectNote(e: React.FormEvent) {
    e.preventDefault();
    if (!inspectingPayslip || readOnly) return;
    setSavingInspectNote(true);
    try {
      const { id, ...rest } = inspectingPayslip;
      await onUpsertPayslip(
        {
          ...rest,
          notes: inspectNoteDraft.trim() || undefined,
        },
        id
      );
      triggerHaptic('success');
      setNotice({ tone: 'ok', text: 'Nota personale salvata sul cedolino.' });
    } finally {
      setSavingInspectNote(false);
    }
  }

  function openEditPayslipModal(entry: WorkPayslipEntry) {
    // Certified PDF payslips cannot be modified manually — open read-only Radiografia sheet instead
    if (entry.parsedFromPdf) {
      openInspectPayslipModal(entry);
      return;
    }
    triggerHaptic('selection');
    setEditingPayslipId(entry.id);
    setPayYear(entry.year);
    setPayMonth(entry.month);
    setPaySpecialTag(entry.specialTag || '');
    setPayCompany(entry.company || '');
    setPayNet(String(entry.netPayEur));
    setPayGross(entry.grossPayEur !== undefined ? String(entry.grossPayEur) : '');
    setPayIrpef(entry.irpefPaidEur !== undefined ? String(entry.irpefPaidEur) : '');
    setPayInps(entry.inpsWorkerEur !== undefined ? String(entry.inpsWorkerEur) : '');
    setPayTfr(entry.tfrMonthEur !== undefined ? String(entry.tfrMonthEur) : '');
    setPayOvertime(entry.overtimeEur !== undefined ? String(entry.overtimeEur) : '');
    setPayMealVouchersCount(
      entry.mealVouchersCount !== undefined ? String(entry.mealVouchersCount) : ''
    );
    setPayMealVouchersTotal(
      entry.mealVouchersTotalEur !== undefined ? String(entry.mealVouchersTotalEur) : ''
    );
    setPayNotes(entry.notes || '');
    setShowPayslipModal(true);
  }

  async function handleSubmitPayslip(e: React.FormEvent) {
    e.preventDefault();
    const netNum = Number(payNet.replace(',', '.'));
    if (!Number.isFinite(netNum) || netNum <= 0) {
      setNotice({ tone: 'warn', text: 'Inserisci un netto in busta valido.' });
      return;
    }
    const optNum = (raw: string): number | undefined => {
      const clean = raw.trim().replace(',', '.');
      if (!clean) return undefined;
      const n = Number(clean);
      return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : undefined;
    };
    const existing = editingPayslipId
      ? payslips.find((p) => p.id === editingPayslipId)
      : undefined;

    const vouchersCountNum = optNum(payMealVouchersCount);
    const vouchersTotalNum = optNum(payMealVouchersTotal);
    const vouchersUnitNum =
      vouchersCountNum && vouchersTotalNum && vouchersCountNum > 0
        ? Math.round((vouchersTotalNum / vouchersCountNum) * 100) / 100
        : undefined;

    setSavingPayslip(true);
    try {
      await onUpsertPayslip(
        {
          holder: existing?.holder || activeHolder,
          year: payYear,
          month: payMonth,
          specialTag: paySpecialTag || null,
          sourceDocId: existing?.sourceDocId,
          netPayEur: Math.round(netNum * 100) / 100,
          grossPayEur: optNum(payGross),
          irpefPaidEur: optNum(payIrpef),
          inpsWorkerEur: optNum(payInps),
          tfrMonthEur: optNum(payTfr),
          overtimeEur: optNum(payOvertime),
          mealVouchersCount: vouchersCountNum ? Math.round(vouchersCountNum) : undefined,
          mealVoucherUnitEur: vouchersUnitNum,
          mealVouchersTotalEur: vouchersTotalNum,
          company: payCompany.trim() || undefined,
          notes: payNotes.trim() || undefined,
          parsedFromPdf: existing?.parsedFromPdf,
        },
        editingPayslipId || undefined
      );
      setShowPayslipModal(false);
      triggerHaptic('success');
      setNotice({
        tone: 'ok',
        text: editingPayslipId ? 'Busta paga aggiornata.' : 'Busta paga aggiunta ai grafici.',
      });
    } finally {
      setSavingPayslip(false);
    }
  }

  async function processOfficialCareerFiles(files: File[]) {
    if (!onUploadOfficialCareerDocument || files.length === 0) return;
    setUploadingOfficialDocs(true);
    const successes: string[] = [];
    const partialWarnings: string[] = [];
    const errors: string[] = [];
    const uploadedHolders: WorkHolderId[] = [];
    let uploadedNonPayslipCount = 0;
    try {
      for (const file of files) {
        try {
          const res = await onUploadOfficialCareerDocument(file, activeHolder);
          uploadedHolders.push(res.holder);
          if (res.docKind && res.docKind !== 'cedolino') {
            uploadedNonPayslipCount += 1;
          }
          const detail =
            res.highlights.length > 0 ? ` (${res.highlights.slice(0, 3).join(' · ')})` : '';
          if (res.syncedToWork === false) {
            partialWarnings.push(`${res.docTitle}${detail}`);
          } else {
            successes.push(`${res.kindLabel}${detail}`);
          }
        } catch (err) {
          errors.push(
            err instanceof Error ? err.message : `Errore durante l'analisi di "${file.name}".`
          );
        }
      }
      if (uploadedNonPayslipCount > 0) {
        setDataTab('cu_docs');
      }
      let switchedToHolder: WorkHolderId | null = null;
      if (uploadedHolders.length > 0 && !uploadedHolders.includes(activeHolder)) {
        switchedToHolder = uploadedHolders[uploadedHolders.length - 1];
        setActiveHolder(switchedToHolder);
      }
      const switchSuffix = switchedToHolder
        ? ` · Scheda passata a ${switchedToHolder === 'roberta' ? 'Roberta' : 'Maurizio'}`
        : '';
      if (successes.length > 0) {
        triggerHaptic('success');
        const partialPart =
          partialWarnings.length > 0 ? ` · Solo archivio: ${partialWarnings.join(' | ')}` : '';
        const warnPart = errors.length > 0 ? ` · Avvisi: ${errors.join(' | ')}` : '';
        setNotice({
          tone: errors.length > 0 || partialWarnings.length > 0 ? 'info' : 'ok',
          text: `${
            successes.length === 1
              ? `Documento salvato e cifrato in Documenti → ${successes[0]}`
              : `${successes.length} documenti salvati e cifrati in Documenti: ${successes.join(' · ')}`
          }${switchSuffix}${partialPart}${warnPart}`,
        });
      } else if (partialWarnings.length > 0) {
        triggerHaptic('warning');
        const warnPart = errors.length > 0 ? ` · Errori: ${errors.join(' | ')}` : '';
        setNotice({
          tone: 'warn',
          text: `Archiviato in Documenti (${partialWarnings.join(' · ')})${switchSuffix}${warnPart}`,
        });
      } else if (errors.length > 0) {
        triggerHaptic('warning');
        setNotice({ tone: 'warn', text: errors.join(' · ') });
      }
    } finally {
      setUploadingOfficialDocs(false);
    }
  }

  function triggerOfficialCareerFilePicker() {
    if (readOnly) return;
    if (!onUploadOfficialCareerDocument) {
      onOpenDocuments?.();
      return;
    }
    officialUploadInputRef.current?.click();
  }

  async function handleOfficialFileInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const list = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    if (list.length === 0 || readOnly || !onUploadOfficialCareerDocument) return;

    await waitForPendingAccountAutoUnlock(ownerUid);
    if (!canEncryptVaultFilesNow(ownerUid)) {
      const snap = getVaultCryptoState();
      if (!snap.configured && ownerUid && onSaveVaultE2eeConfig) {
        try {
          const { config } = await createGoogleAccountVaultSetup({ uid: ownerUid });
          await onSaveVaultE2eeConfig(config);
        } catch {
          // proceed cleanly without blocking upload
        }
      }
    }
    await processOfficialCareerFiles(list);
  }

  async function handleConfirmDeleteRalYear() {
    if (pendingDeleteRalYear === null) return;
    setDeleting(true);
    try {
      const nextHistory = savedProfile.ralHistory.filter((r) => r.year !== pendingDeleteRalYear);
      await onSaveProfile({ ...savedProfile, ralHistory: nextHistory });
      triggerHaptic('success');
      setNotice({ tone: 'info', text: `Voce RAL ${pendingDeleteRalYear} rimossa.` });
      setPendingDeleteRalYear(null);
    } finally {
      setDeleting(false);
    }
  }

  function openProfileSettings() {
    setProfileDraft(savedProfile);
    setShowProfileModal(true);
  }

  useEffect(() => {
    if (!showProfileModal) return;
    setProfileDraft((prev) => ({
      ...prev,
      birthYear: savedProfile.birthYear,
      gender: savedProfile.gender,
      workStartYear: savedProfile.workStartYear,
      priorInpsMontanteEur: savedProfile.priorInpsMontanteEur,
      inpsTotalContributiveYears: savedProfile.inpsTotalContributiveYears,
      inpsMontanteRefDate: savedProfile.inpsMontanteRefDate,
      inpsSourceDocId: savedProfile.inpsSourceDocId,
      inpsSourceDocLabel: savedProfile.inpsSourceDocLabel,
      tfrDestination: savedProfile.tfrDestination,
      fondoPensioneName: savedProfile.fondoPensioneName,
      fondoPensioneBalanceEur: savedProfile.fondoPensioneBalanceEur,
      fondoPensioneExtraPct: savedProfile.fondoPensioneExtraPct,
      fondoSourceDocId: savedProfile.fondoSourceDocId,
      fondoSourceDocLabel: savedProfile.fondoSourceDocLabel,
      cuTfrAziendaEur: savedProfile.cuTfrAziendaEur,
      cuTfrRefYear: savedProfile.cuTfrRefYear,
      cuTfrSourceDocId: savedProfile.cuTfrSourceDocId,
      cuTfrSourceDocLabel: savedProfile.cuTfrSourceDocLabel,
      officialCareerSyncVersion: savedProfile.officialCareerSyncVersion,
      syncedCareerDocIds: savedProfile.syncedCareerDocIds,
      ralHistory: savedProfile.ralHistory,
    }));
  }, [
    showProfileModal,
    savedProfile.birthYear,
    savedProfile.gender,
    savedProfile.workStartYear,
    savedProfile.priorInpsMontanteEur,
    savedProfile.inpsTotalContributiveYears,
    savedProfile.inpsMontanteRefDate,
    savedProfile.inpsSourceDocId,
    savedProfile.inpsSourceDocLabel,
    savedProfile.tfrDestination,
    savedProfile.fondoPensioneName,
    savedProfile.fondoPensioneBalanceEur,
    savedProfile.fondoPensioneExtraPct,
    savedProfile.fondoSourceDocId,
    savedProfile.fondoSourceDocLabel,
    savedProfile.cuTfrAziendaEur,
    savedProfile.cuTfrRefYear,
    savedProfile.cuTfrSourceDocId,
    savedProfile.cuTfrSourceDocLabel,
    savedProfile.officialCareerSyncVersion,
    savedProfile.syncedCareerDocIds,
    savedProfile.ralHistory,
  ]);

  async function handleSubmitProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await onSaveProfile(profileDraft);
      setShowProfileModal(false);
      setWhatIfSalaryGrowth(null);
      setWhatIfFundYield(null);
      setWhatIfExtraPct(null);
      setWhatIfTargetAge(null);
      setWhatIfTfrMode(null);
      setNotice({ tone: 'ok', text: 'Profilo lavorativo e pensionistico salvato.' });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSaveWhatIfToProfile() {
    if (!hasWhatIfChanges) return;
    setSavingWhatIf(true);
    try {
      await onSaveProfile(effectiveProfile);
      setWhatIfSalaryGrowth(null);
      setWhatIfFundYield(null);
      setWhatIfExtraPct(null);
      setWhatIfTargetAge(null);
      setWhatIfTfrMode(null);
      setNotice({ tone: 'ok', text: 'Parametri di simulazione salvati nel profilo.' });
    } finally {
      setSavingWhatIf(false);
    }
  }

  async function handleConfirmDelete() {
    if (!pendingDeleteId) return;
    setDeleting(true);
    try {
      if (pendingDeleteId.deleteType === 'official_doc') {
        if (onDeleteSourceDocument) {
          await onDeleteSourceDocument(pendingDeleteId.id);
        }
        if (inspectingCuDocId === pendingDeleteId.id) setInspectingCuDocId(null);
        if (interactiveCuDocId === pendingDeleteId.id) setInteractiveCuDocId(null);
        setPendingDeleteId(null);
        setNotice({
          tone: 'info',
          text: 'Documento rimosso da Lavoro e da Documenti.',
        });
        return;
      }
      const srcDocId = pendingDeleteId.sourceDocId;
      const removeSource = Boolean(alsoDeleteSourceDoc && srcDocId && onDeleteSourceDocument);
      if (removeSource && srcDocId && onDeleteSourceDocument) {
        await onDeleteSourceDocument(srcDocId);
      } else {
        await onDeleteEntry(pendingDeleteId.id);
      }
      setPendingDeleteId(null);
      setNotice({
        tone: 'info',
        text: removeSource
          ? 'Busta paga rimossa da Lavoro e PDF originale eliminato da Documenti.'
          : 'Elemento rimosso dai grafici di Lavoro.',
      });
    } finally {
      setDeleting(false);
    }
  }

  // ---------------------------------------------------------------------------
  // Section metadata for Drag Overlay & Collapsible Headers
  // ---------------------------------------------------------------------------

  const sectionMetaMap = useMemo<Record<WorkSectionId, DragOverlaySectionMeta>>(
    () => ({
      kpi_crescita: {
        title: isTeacherPa
          ? 'Numeri Chiave: Stipendio, Accessori Scuola & Pensione'
          : 'Numeri Chiave: Stipendio, Ticket & Pensione',
        subtitle:
          selectedWorkYear !== 'all'
            ? `Anno ${selectedWorkYear} selezionato · ${analytics.totalContributiveYearsToday} anni contributi`
            : `${formatEur(analytics.currentRalEur)} lordo annuo · ${analytics.totalContributiveYearsToday} anni contributi`,
        icon: <Award className="w-4 h-4" />,
        iconSurfaceClass: 'bg-brand-500/15 text-brand-600 dark:text-brand-400',
      },
      crescita_netto: {
        title: 'Quanto è Aumentato il Tuo Stipendio Netto nel Tempo',
        subtitle:
          netGrowthAnalytics.monthlyGainEur !== null && netGrowthAnalytics.monthlyPoints.length >= 2
            ? `${netGrowthAnalytics.monthlyGainEur >= 0 ? '+' : ''}${formatEur(netGrowthAnalytics.monthlyGainEur, 0)}/mese (${formatPct(netGrowthAnalytics.monthlyGainPct, true)}) dal primo cedolino${selectedWorkYear !== 'all' ? ` · ${selectedWorkYear}` : ''}`
            : netGrowthAnalytics.annualGainEur !== null && netGrowthAnalytics.annualPoints.length >= 2
              ? `${netGrowthAnalytics.annualGainEur >= 0 ? '+' : ''}${formatEur(netGrowthAnalytics.annualGainEur, 0)}/anno (${formatPct(netGrowthAnalytics.annualGainPct, true)}) nel tempo`
              : 'Soldi netti in più in tasca mese dopo mese e anno dopo anno',
        count:
          netGrowthMode === 'annual'
            ? netGrowthAnalytics.annualPoints.length
            : netGrowthAnalytics.monthlyPoints.length,
        icon: <TrendingUp className="w-4 h-4" />,
        iconSurfaceClass: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
      },
      andamento_mensile: {
        title: isTeacherPa ? 'Andamento Mensile Stipendio NoiPA' : 'Andamento Mensile Stipendio',
        subtitle: isTeacherPa
          ? 'Netto in banca NoiPA, lordo e accessori scuola / arretrati'
          : 'Netto in banca, lordo e straordinari/premi',
        count: filteredMonthlySeries.length,
        icon: <BarChart3 className="w-4 h-4" />,
        iconSurfaceClass: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
      },
      buoni_pasto: {
        title: 'Ticket & Buoni Pasto (Esentasse)',
        subtitle:
          analytics.totalMealVouchersEur > 0
            ? `${formatEur(analytics.totalMealVouchersEur, 0)} accumulati (${analytics.totalMealVouchersCount} ticket)`
            : 'Soldi extra per spesa e pranzi + potere d’acquisto reale',
        count: analytics.totalMealVouchersCount > 0 ? analytics.totalMealVouchersCount : undefined,
        icon: <Utensils className="w-4 h-4" />,
        iconSurfaceClass: 'bg-orange-500/15 text-orange-600 dark:text-orange-400',
      },
      sanita_metasalute: {
        title: `Assicurazione Sanitaria · ${holderHealthPolicy.providerName || 'MétaSalute'}`,
        subtitle: (() => {
          const openCnt = holderHealthClaims.filter((c) =>
            WORK_HEALTH_OPEN_STATUSES.has(c.status)
          ).length;
          const parts = [
            holderHealthPolicy.companyName || effectiveProfile.companyName || '',
            holderHealthPolicy.planName || '',
            holderHealthClaims.length > 0
              ? `${holderHealthClaims.length} ${holderHealthClaims.length === 1 ? 'pratica' : 'pratiche'}${openCnt > 0 ? ` (${openCnt} ${openCnt === 1 ? 'aperta' : 'aperte'})` : ''}`
              : 'Polizza, voucher e rimborsi sanitari',
          ].filter(Boolean);
          return parts.join(' · ');
        })(),
        count: holderHealthClaims.length > 0 ? holderHealthClaims.length : undefined,
        icon: <HeartPulse className="w-4 h-4" />,
        iconSurfaceClass: 'bg-teal-500/15 text-teal-600 dark:text-teal-400',
      },
      welfare_epassi: {
        title: `Welfare Aziendale · ${holderWelfareConfig.welfareAppName || 'Epassi Italia'}`,
        subtitle: (() => {
          const credits = holderWelfareEntries
            .filter((e) => e.kind === 'credito')
            .reduce((s, e) => s + e.amountEur, 0);
          const usages = holderWelfareEntries
            .filter((e) => e.kind === 'utilizzo')
            .reduce((s, e) => s + e.amountEur, 0);
          const balance = Math.round((credits - usages) * 100) / 100;
          const parts = [
            holderWelfareConfig.companyName || effectiveProfile.companyName || '',
            holderWelfareEntries.length > 0
              ? `Saldo ${formatEur(balance, 2)}`
              : 'Accrediti welfare',
          ].filter(Boolean);
          return parts.join(' · ');
        })(),
        count: holderWelfareEntries.length > 0 ? holderWelfareEntries.length : undefined,
        icon: <Gift className="w-4 h-4" />,
        iconSurfaceClass: 'bg-violet-500/15 text-violet-600 dark:text-violet-400',
      },
      benefits_sconti: {
        title: `Benefits & Sconti · ${holderWelfareConfig.discountsAppName || 'Benefits'}`,
        subtitle: [
          holderWelfareConfig.companyName || effectiveProfile.companyName || '',
          'Convenzioni e sconti aziendali',
        ]
          .filter(Boolean)
          .join(' · '),
        icon: <BadgePercent className="w-4 h-4" />,
        iconSurfaceClass: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400',
      },
      scuola_compensi: {
        title: 'Compensi Accessori Scuola & Carta Docente',
        subtitle:
          analytics.totalAccessoriScuolaEur > 0
            ? `FIS, ore eccedenti, esami, R.P.D. · ${formatEur(analytics.totalAccessoriScuolaEur, 0)} rilevati`
            : 'R.P.D., F.I.S., ore eccedenti, esami e bonus 500 €/anno',
        count: analytics.totalAccessoriScuolaEur > 0 ? Math.round(analytics.totalAccessoriScuolaEur) : undefined,
        icon: <GraduationCap className="w-4 h-4" />,
        iconSurfaceClass: 'bg-teal-500/15 text-teal-600 dark:text-teal-400',
      },
      crescita_annuale: {
        title: 'Crescita Stipendio Anno per Anno',
        subtitle: 'Come salgono lordo annuo (RAL) e netto',
        count: yearFilteredAnnualSeries.length,
        icon: <TrendingUp className="w-4 h-4" />,
        iconSurfaceClass: 'bg-sky-500/15 text-sky-600 dark:text-sky-400',
      },
      radiografia_busta: {
        title: isTeacherPa
          ? 'Dove Vanno i Tuoi Soldi (Netto, Tasse & TFS)'
          : 'Dove Vanno i Tuoi Soldi (Netto, Tasse & Pensione)',
        subtitle: isTeacherPa
          ? 'Quanto resta in tasca rispetto a tasse, INPS ex-INPDAP e TFS/TFR'
          : 'Quanto resta in tasca rispetto a tasse, INPS e salvadanaio TFR',
        icon: <PieChartIcon className="w-4 h-4" />,
        iconSurfaceClass: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
      },
      proiezione_pensione: {
        title: isTeacherPa
          ? 'Salvadanaio Pensione INPS, TFS/TFR & Fondo Espero'
          : 'Salvadanaio Pensione INPS, TFR & Fondo',
        subtitle: `Simulazione fino a ${effectiveProfile.targetRetirementAge} anni`,
        icon: <Landmark className="w-4 h-4" />,
        iconSurfaceClass: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400',
      },
      scenari_pensione: {
        title: 'Confronto Scenari Pensione vs Stipendio',
        subtitle: isTeacherPa
          ? 'Uscita anticipata vs vecchiaia vs Fondo Espero'
          : 'Uscita anticipata vs vecchiaia vs fondo pensione',
        count: analytics.scenarios.length,
        icon: <Layers className="w-4 h-4" />,
        iconSurfaceClass: 'bg-violet-500/15 text-violet-600 dark:text-violet-400',
      },
      elenco_dati: {
        title: isTeacherPa
          ? 'Archivio Cedolini NoiPA, CU & Storico RAL'
          : 'Archivio Cedolini, CU/CUD & Storico RAL',
        subtitle: `${yearFilteredPayslipSeries.length} buste paga · ${yearFilteredOfficialCareerDocs.length} CU/INPS · ${yearFilteredAnnualSeries.length} anni carriera`,
        icon: <FileText className="w-4 h-4" />,
        iconSurfaceClass: 'bg-slate-500/15 text-slate-600 dark:text-slate-300',
      },
    }),
    [
      isTeacherPa,
      selectedWorkYear,
      analytics,
      netGrowthAnalytics,
      netGrowthMode,
      filteredMonthlySeries.length,
      yearFilteredAnnualSeries.length,
      effectiveProfile.targetRetirementAge,
      yearFilteredPayslipSeries.length,
      yearFilteredOfficialCareerDocs.length,
      holderHealthPolicy.providerName,
      holderHealthPolicy.companyName,
      holderHealthPolicy.planName,
      holderHealthClaims,
      effectiveProfile.companyName,
    ]
  );

  function renderSectionHeader(
    id: WorkSectionId,
    rightExtra?: React.ReactNode
  ): React.ReactNode {
    const meta = sectionMetaMap[id];
    const collapsed = Boolean(collapsedSections[id]);
    return (
      <div
        {...getHeaderHoldProps(id, visibleSectionOrder)}
        className="flex flex-wrap items-center justify-between gap-2 px-3.5 sm:px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 cursor-grab active:cursor-grabbing select-none"
      >
        <div className="flex items-center gap-2 min-w-0 flex-1 basis-[210px]">
          <button
            type="button"
            onClick={() => {
              if (!suppressClickRef.current) {
                triggerHaptic('selection');
                toggleSectionCollapse(id);
              }
            }}
            aria-expanded={!collapsed}
            className="min-h-[44px] sm:min-h-0 w-full inline-flex items-center gap-2 text-left min-w-0 group"
          >
            <span
              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                meta.iconSurfaceClass || 'bg-sky-500/10 text-sky-600'
              }`}
            >
              {meta.icon}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <h2 className="text-[13px] sm:text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug line-clamp-2 sm:truncate">
                  {meta.title}
                </h2>
                {meta.count !== undefined && (
                  <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                    ({meta.count})
                  </span>
                )}
                {collapsed ? (
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                )}
              </div>
              {meta.subtitle && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug line-clamp-2 sm:truncate">
                  {meta.subtitle}
                </p>
              )}
            </div>
          </button>
        </div>

        {(rightExtra || dragState) && (
          <div
            data-no-section-drag="true"
            className="flex items-center justify-end gap-2 ml-auto max-w-full"
          >
            {rightExtra}
            {dragState && (
              <span
                data-section-grip="true"
                title="Trascina per riordinare le sezioni"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-grab active:cursor-grabbing touch-none"
              >
                <GripVertical className="w-4 h-4" />
              </span>
            )}
          </div>
        )}
      </div>
    );
  }

  // Tooltip shared styles
  const tooltipContentStyle: React.CSSProperties = {
    backgroundColor: 'var(--chart-tooltip-bg)',
    border: '1px solid var(--chart-tooltip-border)',
    borderRadius: '10px',
    fontSize: '12px',
    color: 'var(--chart-tooltip-text)',
  };
  const barTooltipCursor = {
    fill: 'rgba(56, 189, 248, 0.08)',
    stroke: 'rgba(56, 189, 248, 0.32)',
    strokeWidth: 1,
    rx: 4,
    ry: 4,
  };

  const earlyProgressPct = Math.min(
    100,
    Math.round(
      (analytics.totalContributiveYearsToday / analytics.earlyRetirementRequiredYears) * 100
    )
  );
  const oldAgeRequiredYears = Math.max(20, 67 - (savedProfile.birthYear - savedProfile.workStartYear));
  const vecchiaiaProgressPct = Math.min(
    100,
    Math.round((analytics.totalContributiveYearsToday / Math.max(20, oldAgeRequiredYears)) * 100)
  );

  // ---------------------------------------------------------------------------
  // Render individual sections
  // ---------------------------------------------------------------------------

  const renderSection = (id: WorkSectionId) => {
    const collapsed = Boolean(collapsedSections[id]);

    if (id === 'kpi_crescita') {
      const targetProj = analytics.targetProjection;
      return (
        <section
          key={id}
          ref={getSectionRef(id)}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs dark:shadow-none overflow-hidden"
        >
          {renderSectionHeader(id)}
          {!collapsed && (
            <div className="p-3.5 sm:p-4 space-y-3.5 sm:space-y-4">
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-3">
                {/* KPI 1: Stipendio Netto */}
                <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-500/25 bg-emerald-50/60 dark:bg-emerald-500/5 p-3 sm:p-3.5 space-y-1">
                  <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300 gap-1">
                    <span className="truncate">
                      {scopedYearKpis
                        ? `Netto Medio ${scopedYearKpis.year}`
                        : (() => {
                            const latestPt =
                              analytics.monthlySeries[analytics.monthlySeries.length - 1];
                            if (latestPt?.specialTag === 'Tredicesima' || latestPt?.month === 13) {
                              return 'Netto (13ª)';
                            }
                            if (latestPt?.specialTag === 'Quattordicesima' || latestPt?.month === 14) {
                              return 'Netto (14ª)';
                            }
                            return 'Netto in Banca';
                          })()}
                    </span>
                    <Euro className="w-3.5 h-3.5 shrink-0" />
                  </div>
                  <div className="text-lg sm:text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {scopedYearKpis
                      ? scopedYearKpis.avgOrdNet !== null
                        ? formatEur(scopedYearKpis.avgOrdNet, 2)
                        : scopedYearKpis.annRow
                          ? formatEur(scopedYearKpis.annRow.avgMonthlyNetEur, 0)
                          : '—'
                      : analytics.latestMonthlyNetEur !== null
                        ? formatEur(analytics.latestMonthlyNetEur, 2)
                        : analytics.avgMonthlyNet12mEur !== null
                          ? formatEur(analytics.avgMonthlyNet12mEur, 0)
                          : '—'}
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-slate-600 dark:text-slate-400 flex flex-wrap items-center justify-between gap-1">
                    <span>
                      {scopedYearKpis ? (
                        <>
                          Tot. anno:{' '}
                          <strong className="font-mono text-slate-800 dark:text-slate-200">
                            {formatEur(
                              scopedYearKpis.sumNet > 0
                                ? scopedYearKpis.sumNet
                                : scopedYearKpis.annRow?.netAnnualEur,
                              0
                            )}
                          </strong>
                        </>
                      ) : (() => {
                        const latestAnnual = [...analytics.annualSeries]
                          .reverse()
                          .find((a) => a.ralEur > 0);
                        if (
                          analytics.latestMonthlyNetEur === null &&
                          latestAnnual?.netSource === 'cu_cud'
                        ) {
                          return (
                            <>
                              Da CU {latestAnnual.year}:{' '}
                              <strong className="font-mono text-slate-800 dark:text-slate-200">
                                {formatEur(latestAnnual.netAnnualEur, 0)}/a
                              </strong>
                            </>
                          );
                        }
                        return (
                          <>
                            Media ord.:{' '}
                            <strong className="font-mono text-slate-800 dark:text-slate-200">
                              {formatEur(analytics.avgMonthlyNet12mEur, 0)}
                            </strong>
                          </>
                        );
                      })()}
                    </span>
                    <span className="font-mono text-emerald-700 dark:text-emerald-300">
                      {scopedYearKpis
                        ? `${scopedYearKpis.payslipCount} ced.`
                        : `${effectiveProfile.mensilitaCount} mens.`}
                    </span>
                  </div>
                </div>

                {/* KPI 2: Buoni Pasto (Privato) vs Accessori & R.P.D. (Scuola PA) */}
                {isTeacherPa ? (
                  <div className="rounded-xl border border-teal-200/80 dark:border-teal-500/25 bg-teal-50/60 dark:bg-teal-500/5 p-3 sm:p-3.5 space-y-1">
                    <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-semibold uppercase tracking-wide text-teal-700 dark:text-teal-300">
                      <span className="truncate">
                        {scopedYearKpis ? `Accessori ${scopedYearKpis.year}` : 'Accessori & R.P.D.'}
                      </span>
                      <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                    </div>
                    <div className="text-lg sm:text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {scopedYearKpis
                        ? scopedYearKpis.sumAccessoriScuola > 0
                          ? formatEur(scopedYearKpis.sumAccessoriScuola, 0)
                          : scopedYearKpis.latestRpd
                            ? `${formatEur(scopedYearKpis.latestRpd, 2)}/m`
                            : '500 €/a'
                        : analytics.totalAccessoriScuolaEur > 0
                          ? formatEur(
                              analytics.latestAccessoriScuolaEur ??
                                analytics.currentYearAccessoriScuolaEur,
                              0
                            )
                          : analytics.latestRpdFixedEur
                            ? `${formatEur(analytics.latestRpdFixedEur, 2)}/m`
                            : '500 €/a'}
                    </div>
                    <div className="text-[10px] sm:text-[11px] text-slate-600 dark:text-slate-400 flex flex-wrap items-center justify-between gap-1">
                      <span className="truncate">
                        {(scopedYearKpis ? scopedYearKpis.latestRpd : analytics.latestRpdFixedEur)
                          ? `R.P.D. ${formatEur(
                              scopedYearKpis ? scopedYearKpis.latestRpd : analytics.latestRpdFixedEur,
                              2
                            )}/m`
                          : 'FIS · Ore ecc. · Esami'}
                      </span>
                      <span className="font-mono font-semibold text-teal-700 dark:text-teal-300">
                        {scopedYearKpis
                          ? `Carta Doc. ${formatEur(analytics.cartaDocenteAnnualEur, 0)}`
                          : analytics.currentYearAccessoriScuolaEur > 0
                            ? `Anno ${formatEur(analytics.currentYearAccessoriScuolaEur, 0)}`
                            : `Carta Doc. ${formatEur(analytics.cartaDocenteAnnualEur, 0)}`}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-orange-200/80 dark:border-orange-500/25 bg-orange-50/60 dark:bg-orange-500/5 p-3 sm:p-3.5 space-y-1">
                    <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-semibold uppercase tracking-wide text-orange-700 dark:text-orange-300">
                      <span className="truncate">
                        {scopedYearKpis ? `Buoni Pasto ${scopedYearKpis.year}` : 'Buoni Pasto'}
                      </span>
                      <Utensils className="w-3.5 h-3.5 shrink-0" />
                    </div>
                    <div className="text-lg sm:text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {scopedYearKpis
                        ? formatEur(scopedYearKpis.sumTicketsEur, 2)
                        : analytics.latestMealVouchersEur !== null
                          ? formatEur(analytics.latestMealVouchersEur, 2)
                          : '—'}
                    </div>
                    <div className="text-[10px] sm:text-[11px] text-slate-600 dark:text-slate-400 flex flex-wrap items-center justify-between gap-1">
                      <span>
                        {scopedYearKpis
                          ? `${scopedYearKpis.sumTicketsCount} ticket nell’anno`
                          : analytics.latestMealVouchersCount && analytics.latestMealVoucherUnitEur
                            ? `${analytics.latestMealVouchersCount} × ${formatEur(analytics.latestMealVoucherUnitEur, 0)}`
                            : 'Esenti tasse'}
                      </span>
                      {!scopedYearKpis && analytics.currentYearMealVouchersEur > 0 && (
                        <span className="font-mono font-semibold text-orange-700 dark:text-orange-300">
                          Anno {formatEur(analytics.currentYearMealVouchersEur, 0)}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {/* KPI 3: RAL & Crescita */}
                <div className="rounded-xl border border-sky-200/80 dark:border-sky-500/25 bg-sky-50/60 dark:bg-sky-500/5 p-3 sm:p-3.5 space-y-1">
                  <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-semibold uppercase tracking-wide text-sky-700 dark:text-sky-300">
                    <span className="truncate">
                      {scopedYearKpis
                        ? `Lordo Anno ${scopedYearKpis.year}`
                        : isTeacherPa
                          ? 'Lordo Annuo (MIM)'
                          : 'Lordo Annuo'}
                    </span>
                    <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                  </div>
                  <div className="text-lg sm:text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {scopedYearKpis
                      ? scopedYearKpis.annRow && scopedYearKpis.annRow.ralEur > 0
                        ? formatEur(scopedYearKpis.annRow.ralEur, 0)
                        : '—'
                      : analytics.currentRalEur > 0
                        ? formatEur(analytics.currentRalEur, 0)
                        : '—'}
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-slate-600 dark:text-slate-400 flex flex-wrap items-center justify-between gap-1">
                    <span className="truncate">
                      {scopedYearKpis
                        ? scopedYearKpis.annRow?.yoyRalDeltaEur !== null &&
                          scopedYearKpis.annRow?.yoyRalDeltaEur !== undefined
                          ? `${scopedYearKpis.annRow.yoyRalDeltaEur >= 0 ? '+' : ''}${formatEur(scopedYearKpis.annRow.yoyRalDeltaEur, 0)} vs anno prec.`
                          : `RAL anno ${scopedYearKpis.year}`
                        : analytics.totalRalGrowthPct !== null
                          ? `${analytics.totalRalGrowthEur >= 0 ? '+' : ''}${formatEur(analytics.totalRalGrowthEur, 0)} (${formatPct(analytics.totalRalGrowthPct, true)})`
                          : isTeacherPa
                            ? 'Stipendio statale'
                            : 'RAL annua'}
                    </span>
                    {scopedYearKpis ? (
                      scopedYearKpis.annRow?.yoyRalPct !== null &&
                      scopedYearKpis.annRow?.yoyRalPct !== undefined && (
                        <span className="font-mono text-sky-700 dark:text-sky-300">
                          {formatPct(scopedYearKpis.annRow.yoyRalPct, true)}
                        </span>
                      )
                    ) : (
                      analytics.ralCagrPct !== null && (
                        <span className="font-mono text-sky-700 dark:text-sky-300">
                          {formatPct(analytics.ralCagrPct, true)}/anno
                        </span>
                      )
                    )}
                  </div>
                </div>

                {/* KPI 4: Contributi & Salvadanaio TFR / TFS */}
                <div className="rounded-xl border border-amber-200/80 dark:border-amber-500/25 bg-amber-50/60 dark:bg-amber-500/5 p-3 sm:p-3.5 space-y-1">
                  <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                    <span className="truncate">
                      {scopedYearKpis
                        ? `${isTeacherPa ? 'TFS/TFR' : 'TFR'} ${scopedYearKpis.year}`
                        : isTeacherPa
                          ? analytics.inpsContributiveSource === 'documento_inps'
                            ? 'Anni Stato & TFS'
                            : 'Anni Ruolo (stima)'
                          : analytics.inpsContributiveSource === 'documento_inps'
                            ? 'Anni INPS & TFR'
                            : 'Anni (stima) & TFR'}
                    </span>
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                  </div>
                  <div className="text-lg sm:text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {analytics.totalContributiveYearsToday}{' '}
                    <span className="text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-400">
                      anni
                    </span>
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-slate-600 dark:text-slate-400 flex flex-wrap items-center justify-between gap-1">
                    <span>
                      +{formatEur(scopedYearKpis ? scopedYearKpis.sumTfrEur : analytics.estimatedAnnualTfrEur, 0)}
                      {scopedYearKpis ? ` (${scopedYearKpis.year})` : '/anno'}
                    </span>
                    <span className="font-mono text-amber-700 dark:text-amber-300 truncate">
                      {analytics.latestTfrFundTotalEur !== null
                        ? `${
                            isTeacherPa
                              ? 'TFS'
                              : analytics.tfrFundSource === 'cu_azienda'
                                ? 'TFR CU'
                                : 'TFR'
                          } ${formatEur(analytics.latestTfrFundTotalEur, 0)}`
                        : `INPS ${formatEur(analytics.estimatedAnnualInpsTotalEur, 0)}`}
                    </span>
                  </div>
                </div>

                {/* KPI 5: Stima Pensione Netta */}
                <div className="col-span-2 lg:col-span-1 rounded-xl border border-indigo-200/80 dark:border-indigo-500/25 bg-indigo-50/60 dark:bg-indigo-500/5 p-3 sm:p-3.5 space-y-1">
                  <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-semibold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">
                    <span className="truncate">Pensione @{effectiveProfile.targetRetirementAge}a</span>
                    <Landmark className="w-3.5 h-3.5 shrink-0" />
                  </div>
                  <div className="text-lg sm:text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {targetProj
                      ? `${formatEur(targetProj.estimatedMonthlyPensionTotalNetEur, 0)}/m`
                      : '—'}
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-slate-600 dark:text-slate-400 flex flex-wrap items-center justify-between gap-1">
                    <span>
                      INPS {formatEur(targetProj?.estimatedMonthlyPensionInpsNetEur, 0)} +{' '}
                      {formatEur(targetProj?.estimatedMonthlyIntegrativeEur, 0)}
                    </span>
                    <span className="font-mono font-semibold text-indigo-700 dark:text-indigo-300">
                      {targetProj ? `Copre ${targetProj.replacementRatePct}%` : '—'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Milestone progress bars */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3 pt-0.5">
                <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-3 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between text-xs gap-x-2 gap-y-0.5">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      Pensione Anticipata ({formatYearsMonths(analytics.earlyRetirementRequiredYears)})
                    </span>
                    <span className="font-mono text-[11px] text-slate-600 dark:text-slate-400 tabular-nums shrink-0">
                      {analytics.earlyRetirementYear} · {analytics.earlyRetirementAge}a ({earlyProgressPct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-brand-600 dark:bg-brand-400 transition-all"
                      style={{ width: `${earlyProgressPct}%` }}
                    />
                  </div>
                </div>

                <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-3 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between text-xs gap-x-2 gap-y-0.5">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      Pensione di Vecchiaia ({analytics.oldAgeRetirementAge} anni)
                    </span>
                    <span className="font-mono text-[11px] text-slate-600 dark:text-slate-400 tabular-nums shrink-0">
                      {analytics.oldAgeRetirementYear} · Salvadanaio{' '}
                      {formatEur(analytics.currentEstimatedInpsMontanteEur, 0)}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-indigo-600 dark:bg-indigo-400 transition-all"
                      style={{ width: `${vecchiaiaProgressPct}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Scuola PA Strip OR Private-sector Leave Counters */}
              {isTeacherPa &&
              (!analytics.latestLeaveBalances ||
                (analytics.latestLeaveBalances.rolResiduo === undefined &&
                  analytics.latestLeaveBalances.rolMaturate === undefined &&
                  analytics.latestLeaveBalances.exFestResiduo === undefined)) ? (
                <div className="rounded-xl bg-teal-50/70 dark:bg-teal-500/5 border border-teal-200/80 dark:border-teal-500/20 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-teal-900 dark:text-teal-200 flex items-center gap-1.5">
                    <GraduationCap className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                    <span>Docente di Ruolo · Ministero Istruzione e Merito (NoiPA)</span>
                  </span>
                  <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-3 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                    <span className="bg-white/80 dark:bg-slate-900/70 sm:bg-transparent px-2.5 py-1.5 sm:p-0 rounded-lg border border-teal-200/60 dark:border-slate-800 sm:border-0">
                      Carta Docente:{' '}
                      <strong className="text-teal-700 dark:text-teal-300">
                        {formatEur(analytics.cartaDocenteAnnualEur, 0)}/anno
                      </strong>
                    </span>
                    <span className="bg-white/80 dark:bg-slate-900/70 sm:bg-transparent px-2.5 py-1.5 sm:p-0 rounded-lg border border-teal-200/60 dark:border-slate-800 sm:border-0">
                      Gradoni Scuola:{' '}
                      <strong className="text-sky-700 dark:text-sky-300">
                        {savedProfile.currentLevel || 'Fasce 0·9·15·21·28·35a'}
                      </strong>
                    </span>
                    <span className="col-span-2 sm:col-span-1 bg-white/80 dark:bg-slate-900/70 sm:bg-transparent px-2.5 py-1.5 sm:p-0 rounded-lg border border-teal-200/60 dark:border-slate-800 sm:border-0">
                      Previdenza:{' '}
                      <strong className="text-indigo-700 dark:text-indigo-300">
                        {effectiveProfile.tfrDestination === 'fondo_pensione'
                          ? effectiveProfile.fondoPensioneName || 'Fondo Espero'
                          : 'TFS / TFR Statale INPS'}
                      </strong>
                    </span>
                  </div>
                </div>
              ) : (
                analytics.latestLeaveBalances &&
                (analytics.latestLeaveBalances.ferieResiduo !== undefined ||
                  analytics.latestLeaveBalances.ferieMaturate !== undefined ||
                  analytics.latestLeaveBalances.rolResiduo !== undefined ||
                  analytics.latestLeaveBalances.rolMaturate !== undefined ||
                  analytics.latestLeaveBalances.exFestResiduo !== undefined) && (
                  <div className="rounded-xl bg-sky-50/70 dark:bg-sky-500/5 border border-sky-200/80 dark:border-sky-500/20 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-sky-900 dark:text-sky-200 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                      <span>Vacanze & Permessi Pagati Rimasti</span>
                    </span>
                    <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-3 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                      {(analytics.latestLeaveBalances.ferieResiduo !== undefined ||
                        analytics.latestLeaveBalances.ferieMaturate !== undefined) && (
                        <span className="bg-white/80 dark:bg-slate-900/70 sm:bg-transparent px-2.5 py-1.5 sm:p-0 rounded-lg border border-sky-200/60 dark:border-slate-800 sm:border-0">
                          Vacanze (Ferie):{' '}
                          <strong className="text-sky-700 dark:text-sky-300">
                            {analytics.latestLeaveBalances.ferieResiduo ??
                              analytics.latestLeaveBalances.ferieMaturate ??
                              '—'}{' '}
                            {analytics.latestLeaveBalances.unit || ''}
                          </strong>
                        </span>
                      )}
                      {(analytics.latestLeaveBalances.rolResiduo !== undefined ||
                        analytics.latestLeaveBalances.rolMaturate !== undefined) && (
                        <span className="bg-white/80 dark:bg-slate-900/70 sm:bg-transparent px-2.5 py-1.5 sm:p-0 rounded-lg border border-sky-200/60 dark:border-slate-800 sm:border-0">
                          Permessi (P.A.R./ROL):{' '}
                          <strong className="text-emerald-700 dark:text-emerald-300">
                            {analytics.latestLeaveBalances.rolResiduo ??
                              analytics.latestLeaveBalances.rolMaturate ??
                              '—'}{' '}
                            {analytics.latestLeaveBalances.unit || ''}
                          </strong>
                        </span>
                      )}
                      {analytics.latestLeaveBalances.exFestResiduo !== undefined && (
                        <span className="bg-white/80 dark:bg-slate-900/70 sm:bg-transparent px-2.5 py-1.5 sm:p-0 rounded-lg border border-sky-200/60 dark:border-slate-800 sm:border-0">
                          Ex-Festività:{' '}
                          <strong className="text-amber-700 dark:text-amber-300">
                            {analytics.latestLeaveBalances.exFestResiduo}{' '}
                            {analytics.latestLeaveBalances.unit || ''}
                          </strong>
                        </span>
                      )}
                    </div>
                  </div>
                )
              )}
            </div>
          )}
        </section>
      );
    }

    if (id === 'crescita_netto') {
      const effectiveMode: 'monthly' | 'annual' =
        netGrowthMode === 'monthly' &&
        netGrowthAnalytics.monthlyPoints.length < 2 &&
        netGrowthAnalytics.annualPoints.length >= 2
          ? 'annual'
          : netGrowthMode;
      const isAnnual = effectiveMode === 'annual';
      const firstPt = isAnnual ? netGrowthAnalytics.firstAnnual : netGrowthAnalytics.firstMonthly;
      const lastPt = isAnnual ? netGrowthAnalytics.lastAnnual : netGrowthAnalytics.lastMonthly;
      const gainEur = isAnnual ? netGrowthAnalytics.annualGainEur : netGrowthAnalytics.monthlyGainEur;
      const gainPct = isAnnual ? netGrowthAnalytics.annualGainPct : netGrowthAnalytics.monthlyGainPct;
      const startVal = isAnnual
        ? netGrowthAnalytics.firstAnnual?.netAnnualEur ?? null
        : netGrowthAnalytics.firstMonthly?.netPayEur ?? null;
      const endVal = isAnnual
        ? netGrowthAnalytics.lastAnnual?.netAnnualEur ?? null
        : netGrowthAnalytics.lastMonthly?.netPayEur ?? null;
      const chartData = isAnnual
        ? netGrowthAnalytics.annualPoints.map((a) => ({
            xLabel: a.yearLabel,
            netValue: a.netAnnualEur,
            tooltipTitle: `Anno ${a.year}`,
            deltaFromStartEur: a.deltaFromStartEur,
            deltaPct: a.cumulativeNetPct,
          }))
        : netGrowthAnalytics.monthlyPoints.map((m) => ({
            xLabel: m.shortLabel,
            netValue: m.netPayEur,
            tooltipTitle: m.label,
            deltaFromStartEur: m.deltaFromStartEur,
            deltaPct: m.deltaFromStartPct,
          }));

      return (
        <section
          key={id}
          ref={getSectionRef(id)}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs dark:shadow-none overflow-hidden"
        >
          {renderSectionHeader(
            id,
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              {effectiveMode === 'monthly' && netGrowthAnalytics.hasSpecialMonthly && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setNetTrendExcludeSpecial((prev) => !prev);
                  }}
                  className={`min-h-[38px] sm:min-h-[30px] px-2.5 py-1 rounded-xl sm:rounded-lg text-[11px] font-semibold border transition-colors whitespace-nowrap ${
                    netTrendExcludeSpecial
                      ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
                      : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                  title="Esclude 13ª e 14ª dal grafico mensile così vedi solo i mesi normali"
                >
                  {netTrendExcludeSpecial ? 'Solo mesi normali' : 'Incl. 13ª/14ª'}
                </button>
              )}
              <div className="inline-flex rounded-xl sm:rounded-lg bg-slate-100 dark:bg-slate-800 p-1 sm:p-0.5 text-[11px] gap-0.5">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setNetGrowthMode('monthly');
                  }}
                  className={`min-h-[34px] sm:min-h-0 px-2.5 py-1 rounded-lg sm:rounded-md font-semibold transition-colors ${
                    effectiveMode === 'monthly'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Mensile
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setNetGrowthMode('annual');
                  }}
                  className={`min-h-[34px] sm:min-h-0 px-2.5 py-1 rounded-lg sm:rounded-md font-semibold transition-colors ${
                    effectiveMode === 'annual'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Annuo
                </button>
              </div>
            </div>
          )}
          {!collapsed && (
            <div className="p-3.5 sm:p-4 space-y-3.5">
              {chartData.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-5 text-center space-y-2.5">
                  <TrendingUp className="w-7 h-7 mx-auto text-emerald-500" />
                  <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    {selectedWorkYear !== 'all'
                      ? `Nessun cedolino nel ${selectedWorkYear} per mostrare la crescita mensile.`
                      : 'Carica almeno due cedolini PDF o due CU per vedere quanto è aumentato il tuo stipendio netto nel tempo.'}
                  </p>
                  {selectedWorkYear !== 'all' && (
                    <button
                      type="button"
                      onClick={() => handleSelectGlobalWorkYear('all')}
                      className="min-h-[40px] sm:min-h-[34px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-brand-600 text-white text-xs font-semibold"
                    >
                      Vedi tutta la storia
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {/* 3 Plain-Language KPI Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3 space-y-0.5">
                      <div className="text-[10px] uppercase tracking-wide font-semibold text-slate-500 dark:text-slate-400">
                        All’inizio (Partenza)
                      </div>
                      <div className="text-base sm:text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {formatEur(startVal, isAnnual ? 0 : 2)}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {isAnnual
                          ? firstPt
                            ? `Anno ${(firstPt as (typeof netGrowthAnalytics.annualPoints)[number]).year}`
                            : 'Primo anno'
                          : firstPt
                            ? (firstPt as (typeof netGrowthAnalytics.monthlyPoints)[number]).label
                            : 'Primo cedolino'}
                      </div>
                    </div>

                    <div className="rounded-xl border border-sky-200/80 dark:border-sky-500/25 bg-sky-50/60 dark:bg-sky-500/5 p-3 space-y-0.5">
                      <div className="text-[10px] uppercase tracking-wide font-semibold text-sky-700 dark:text-sky-300">
                        {isAnnual ? 'Ultimo Anno' : 'Ultimo Mese'}
                      </div>
                      <div className="text-base sm:text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {formatEur(endVal, isAnnual ? 0 : 2)}
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                        {isAnnual
                          ? lastPt
                            ? `Anno ${(lastPt as (typeof netGrowthAnalytics.annualPoints)[number]).year}`
                            : 'Ultimo anno'
                          : lastPt
                            ? (lastPt as (typeof netGrowthAnalytics.monthlyPoints)[number]).label
                            : 'Ultimo cedolino'}
                      </div>
                    </div>

                    <div
                      className={`rounded-xl border p-3 space-y-0.5 ${
                        (gainEur ?? 0) >= 0
                          ? 'border-emerald-200/80 dark:border-emerald-500/25 bg-emerald-50/60 dark:bg-emerald-500/5'
                          : 'border-rose-200/80 dark:border-rose-500/25 bg-rose-50/60 dark:bg-rose-500/5'
                      }`}
                    >
                      <div
                        className={`text-[10px] uppercase tracking-wide font-semibold ${
                          (gainEur ?? 0) >= 0
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : 'text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        {isAnnual ? 'Aumento Netto Annuo' : 'Aumento Netto Mensile'}
                      </div>
                      <div
                        className={`text-base sm:text-lg font-bold font-mono tabular-nums ${
                          (gainEur ?? 0) >= 0
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : 'text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        {gainEur !== null
                          ? `${gainEur >= 0 ? '+' : ''}${formatEur(gainEur, isAnnual ? 0 : 2)}`
                          : '—'}
                      </div>
                      <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400 flex items-center justify-between gap-2">
                        <span>
                          {gainPct !== null ? formatPct(gainPct, true) : 'Serve almeno 2 dati'}
                        </span>
                        {!isAnnual &&
                          netGrowthAnalytics.annualGainEur !== null &&
                          netGrowthAnalytics.annualPoints.length >= 2 && (
                            <span className="text-[10px] text-emerald-700 dark:text-emerald-300 truncate">
                              Annuo: {netGrowthAnalytics.annualGainEur >= 0 ? '+' : ''}
                              {formatEur(netGrowthAnalytics.annualGainEur, 0)}
                            </span>
                          )}
                      </div>
                    </div>
                  </div>

                  {selectedWorkYear !== 'all' && !isAnnual && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-brand-50/80 dark:bg-brand-500/10 border border-brand-200/80 dark:border-brand-500/25 px-3 py-2 text-[11px] text-brand-900 dark:text-brand-200">
                      <span>
                        Stai vedendo solo l’andamento dentro il <strong>{selectedWorkYear}</strong>.
                      </span>
                      <button
                        type="button"
                        onClick={() => handleSelectGlobalWorkYear('all')}
                        className="font-semibold underline underline-offset-2 hover:text-brand-700 dark:hover:text-brand-100"
                      >
                        Vedi tutta la storia
                      </button>
                    </div>
                  )}

                  {/* Net Growth AreaChart */}
                  <div className="h-[240px] sm:h-[290px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={chartData}
                        margin={{ top: 12, right: 10, left: 0, bottom: 8 }}
                      >
                        <defs>
                          <linearGradient id="netGrowthAreaGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#10b981" stopOpacity={0.34} />
                            <stop offset="95%" stopColor="#10b981" stopOpacity={0.03} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                        <XAxis
                          dataKey="xLabel"
                          minTickGap={14}
                          tick={{ fontSize: 10, fill: '#94a3b8' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          domain={['auto', 'auto']}
                          tick={{ fontSize: 10, fill: '#94a3b8' }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(v) =>
                            isAnnual
                              ? `€${Math.round(Number(v) / 1000)}k`
                              : `€${Math.round(Number(v))}`
                          }
                          width={50}
                        />
                        {startVal !== null && (
                          <ReferenceLine
                            y={startVal}
                            stroke="#64748b"
                            strokeDasharray="4 4"
                            label={{
                              value: `Partenza ${formatEur(startVal, 0)}`,
                              position: 'insideTopLeft',
                              fill: '#94a3b8',
                              fontSize: 10,
                            }}
                          />
                        )}
                        <Tooltip
                          contentStyle={tooltipContentStyle}
                          formatter={(value) => [
                            formatEur(Number(value), isAnnual ? 0 : 2),
                            isAnnual ? 'Netto Annuo in banca' : 'Netto in banca',
                          ]}
                          labelFormatter={(_lbl, payload) => {
                            const row = payload?.[0]?.payload as
                              | (typeof chartData)[number]
                              | undefined;
                            if (!row) return '';
                            const dEur = row.deltaFromStartEur ?? 0;
                            const dPct = row.deltaPct ?? 0;
                            return `${row.tooltipTitle} · ${dEur >= 0 ? '+' : ''}${formatEur(dEur, isAnnual ? 0 : 2)} (${formatPct(dPct, true)} vs inizio)`;
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="netValue"
                          stroke="#10b981"
                          strokeWidth={2.5}
                          fill="url(#netGrowthAreaGrad)"
                          dot={{ r: 3.5, fill: '#10b981', strokeWidth: 0 }}
                          activeDot={{ r: 5.5, fill: '#10b981', stroke: '#ffffff', strokeWidth: 2 }}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>

                  <p className="text-[11px] text-slate-600 dark:text-slate-400 bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 rounded-xl px-3.5 py-2 leading-relaxed">
                    <strong>Come leggerlo in 2 secondi:</strong> la linea grigia tratteggiata è lo
                    stipendio netto che prendevi all’inizio. Ogni volta che la curva verde sta sopra
                    quella riga, stai portando a casa più soldi veri in banca rispetto al punto di
                    partenza.
                  </p>
                </>
              )}
            </div>
          )}
        </section>
      );
    }

    if (id === 'andamento_mensile') {
      return (
        <section
          key={id}
          ref={getSectionRef(id)}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs dark:shadow-none overflow-hidden"
        >
          {renderSectionHeader(
            id,
            availableMonthlyYears.length > 0 && (
              <select
                aria-label="Filtra anno andamento mensile"
                value={effectiveMonthlyYear}
                onChange={(e) =>
                  handleSelectGlobalWorkYear(
                    e.target.value === 'all' ? 'all' : Number(e.target.value)
                  )
                }
                className="min-h-[40px] sm:min-h-[34px] text-base sm:text-xs px-2.5 py-1.5 sm:py-1 rounded-xl sm:rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-mono"
              >
                <option value="all">Tutti gli anni ({analytics.monthlySeries.length})</option>
                {availableMonthlyYears.map((yr) => (
                  <option key={yr} value={yr}>
                    Anno {yr}
                  </option>
                ))}
              </select>
            )
          )}
          {!collapsed && (
            <div className="p-3.5 sm:p-4">
              {filteredMonthlySeries.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-5 sm:p-6 text-center space-y-2.5">
                  <BarChart3 className="w-7 h-7 mx-auto text-slate-400" />
                  <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    {holderOfficialCareerDocs.length > 0
                      ? `Nessun cedolino mensile caricato per ${formatCedolinoHolderLabel(activeHolder)}, ma i dati da CU / INPS sono già attivi nei grafici.`
                      : `Nessun cedolino analizzato per ${formatCedolinoHolderLabel(activeHolder)}.`}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                    {holderOfficialCareerDocs.length > 0
                      ? 'Questo grafico mostra le singole mensilità dei cedolini (Gen–Dic + 13ª). Puoi già aprire e farti spiegare la tua Certificazione Unica (CU) qui sotto oppure caricare un cedolino PDF.'
                      : isTeacherPa
                        ? 'I cedolini NoiPA vengono letti automaticamente dal PDF: caricali qui sopra o in Documenti per vedere netto, R.P.D., accessori scuola (FIS/esami/arretrati) e tasse.'
                        : 'Le buste paga vengono lette automaticamente dai tuoi cedolini PDF: caricali qui sopra o in Documenti per vedere subito grafici, tasse e buoni pasto.'}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
                    {(() => {
                      const latestCuDoc = holderOfficialCareerDocs.find(
                        (d) => getOfficialCareerDocKind(d) === 'cu_cud'
                      );
                      return (
                        <>
                          {latestCuDoc && !readOnly && latestCuDoc.attachmentKey && (
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic('selection');
                                setInteractiveCuDocId(latestCuDoc.id);
                              }}
                              className="min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-600/12 dark:bg-brand-400/15 border border-brand-500/35 text-brand-700 dark:text-brand-300 text-xs font-bold"
                            >
                              <Sparkles className="w-3.5 h-3.5 shrink-0" />
                              <span>Spiega CU sul PDF</span>
                            </button>
                          )}
                          {latestCuDoc && (
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic('selection');
                                setInspectingCuDocId(latestCuDoc.id);
                              }}
                              className="min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-50 dark:bg-sky-500/15 border border-sky-200 dark:border-sky-500/25 text-sky-700 dark:text-sky-300 text-xs font-semibold"
                            >
                              <Eye className="w-3.5 h-3.5 shrink-0" />
                              <span>Vedi voci CU</span>
                            </button>
                          )}
                          {holderOfficialCareerDocs.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setDataTab('cu_docs');
                                document
                                  .getElementById('lavoro-elenco-dati')
                                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                              }}
                              className="min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold"
                            >
                              <FileText className="w-3.5 h-3.5 shrink-0" />
                              <span>Vedi CU & Documenti ({holderOfficialCareerDocs.length})</span>
                            </button>
                          )}
                        </>
                      );
                    })()}
                    {!readOnly && onUploadOfficialCareerDocument ? (
                      <button
                        type="button"
                        disabled={uploadingOfficialDocs}
                        onClick={triggerOfficialCareerFilePicker}
                        className="min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold"
                      >
                        <FileUp className="w-3.5 h-3.5 shrink-0" />
                        <span>Carica Cedolino PDF</span>
                      </button>
                    ) : (
                      onOpenDocuments && (
                        <button
                          type="button"
                          onClick={onOpenDocuments}
                          className="min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold"
                        >
                          <FileText className="w-3.5 h-3.5 shrink-0" />
                          <span>Carica Cedolino in Documenti</span>
                        </button>
                      )
                    )}
                  </div>
                </div>
              ) : (
                <div className="h-[260px] sm:h-[340px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      data={filteredMonthlySeries}
                      margin={{ top: 10, right: 8, left: 0, bottom: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                      <XAxis
                        dataKey="shortLabel"
                        minTickGap={14}
                        tick={{ fontSize: 10, fill: '#94a3b8' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 10, fill: '#94a3b8' }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) => `€${Math.round(Number(v))}`}
                        width={52}
                      />
                      <Tooltip
                        cursor={barTooltipCursor}
                        contentStyle={tooltipContentStyle}
                        formatter={(value, name) => [
                          formatEur(Number(value), 2),
                          name === 'netPayEur'
                            ? 'Netto in banca'
                            : name === 'grossPayEur'
                              ? 'Lordo guadagnato'
                              : name === 'overtimeEur'
                                ? isTeacherPa
                                  ? 'Accessori / Arretrati Scuola'
                                  : 'Straordinari / Premi'
                                : String(name),
                        ]}
                        labelFormatter={(_lbl, payload) => {
                          const p = payload?.[0]?.payload as
                            | (typeof filteredMonthlySeries)[number]
                            | undefined;
                          return p ? `${p.label}${p.company ? ` · ${p.company}` : ''}` : '';
                        }}
                      />
                      <Legend
                        wrapperStyle={{ fontSize: '11px' }}
                        formatter={(value) =>
                          value === 'netPayEur'
                            ? 'Netto in banca'
                            : value === 'grossPayEur'
                              ? 'Lordo guadagnato'
                              : value === 'overtimeEur'
                                ? isTeacherPa
                                  ? 'Accessori / Arretrati Scuola'
                                  : 'Straordinari / Premi'
                                : value
                        }
                      />
                      <Bar
                        dataKey="netPayEur"
                        fill="#10b981"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={36}
                      />
                      <Bar
                        dataKey="overtimeEur"
                        fill="#f59e0b"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={20}
                      />
                      <Line
                        type="monotone"
                        dataKey="grossPayEur"
                        stroke="#0ea5e9"
                        strokeWidth={2.5}
                        dot={{ r: 3.5, fill: '#0ea5e9' }}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          )}
        </section>
      );
    }

    if (id === 'buoni_pasto') {
      return (
        <section
          key={id}
          ref={getSectionRef(id)}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs dark:shadow-none overflow-hidden"
        >
          {renderSectionHeader(
            id,
            availableMonthlyYears.length > 0 && (
              <select
                aria-label="Filtra anno buoni pasto"
                value={effectiveTicketYear}
                onChange={(e) =>
                  handleSelectGlobalWorkYear(
                    e.target.value === 'all' ? 'all' : Number(e.target.value)
                  )
                }
                className="min-h-[40px] sm:min-h-[34px] text-base sm:text-xs px-2.5 py-1.5 sm:py-1 rounded-xl sm:rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-mono"
              >
                <option value="all">Tutti gli anni ({allTicketChartCount})</option>
                {availableMonthlyYears.map((yr) => (
                  <option key={yr} value={yr}>
                    Anno {yr}
                  </option>
                ))}
              </select>
            )
          )}
          {!collapsed && (
            <div className="p-3.5 sm:p-4 space-y-4">
              {!hasAnyTicketData ? (
                <div className="rounded-xl border border-dashed border-orange-300/80 dark:border-orange-500/30 bg-orange-50/40 dark:bg-orange-500/5 p-5 text-center space-y-2.5">
                  <Utensils className="w-7 h-7 mx-auto text-orange-500" />
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Nessun Buono Pasto / Ticket rilevato finora per{' '}
                    {formatCedolinoHolderLabel(activeHolder)}.
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 max-w-md mx-auto">
                    Appena carichi e sincronizzi i cedolini PDF in Documenti con la voce Ticket Pasto,
                    qui vedrai l’andamento mensile e il valore totale esente da tasse.
                  </p>
                </div>
              ) : (
                <>
                  {/* 4 Ticket Summary Pills */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="rounded-xl border border-orange-200/80 dark:border-orange-500/25 bg-orange-50/60 dark:bg-orange-500/5 p-3">
                      <div className="text-[10px] uppercase tracking-wide font-semibold text-orange-700 dark:text-orange-300">
                        Ultimo Mese{' '}
                        {ticketDisplayStats.latestSlice
                          ? `(${ticketDisplayStats.latestSlice.shortLabel})`
                          : ''}
                      </div>
                      <div className="text-base sm:text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                        {formatEur(ticketDisplayStats.latestSlice?.mealVouchersTotalEur ?? 0, 2)}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                        {ticketDisplayStats.latestSlice?.mealVouchersCount
                          ? `${ticketDisplayStats.latestSlice.mealVouchersCount} ticket`
                          : 'Ticket mese'}
                        {ticketDisplayStats.latestSlice?.mealVoucherUnitEur
                          ? ` × ${formatEur(ticketDisplayStats.latestSlice.mealVoucherUnitEur, 2)}`
                          : ''}
                      </div>
                    </div>

                    <div className="rounded-xl border border-amber-200/80 dark:border-amber-500/25 bg-amber-50/60 dark:bg-amber-500/5 p-3">
                      <div className="text-[10px] uppercase tracking-wide font-semibold text-amber-700 dark:text-amber-300">
                        Totale Anno {ticketDisplayStats.targetYear}
                      </div>
                      <div className="text-base sm:text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                        {formatEur(ticketDisplayStats.yearEur, 2)}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                        {ticketDisplayStats.yearCount} buoni nell’anno
                      </div>
                    </div>

                    <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-500/25 bg-emerald-50/60 dark:bg-emerald-500/5 p-3">
                      <div className="text-[10px] uppercase tracking-wide font-semibold text-emerald-700 dark:text-emerald-300">
                        Media Mese
                      </div>
                      <div className="text-base sm:text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                        {formatEur(ticketDisplayStats.avgMonthEur, 2)}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                        {ticketDisplayStats.monthsWithTicketsCount > 0
                          ? `Su ${ticketDisplayStats.monthsWithTicketsCount} mesi con ticket`
                          : 'Soldi extra per spesa'}
                      </div>
                    </div>

                    <div className="rounded-xl border border-violet-200/80 dark:border-violet-500/25 bg-violet-50/60 dark:bg-violet-500/5 p-3">
                      <div className="text-[10px] uppercase tracking-wide font-semibold text-violet-700 dark:text-violet-300">
                        {effectiveTicketYear === 'all' ? 'Totale Storico' : `Periodo ${effectiveTicketYear}`}
                      </div>
                      <div className="text-base sm:text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                        {formatEur(ticketDisplayStats.periodTotalEur, 2)}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                        {ticketDisplayStats.periodCount} ticket esentasse
                      </div>
                    </div>
                  </div>

                  {/* Two Charts: Monthly Ticket Value + Count, and Real Purchasing Power */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 p-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                        <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                          Buoni Pasto nel Mese (€ e Numero Ticket)
                        </h3>
                        <span className="text-[10px] font-mono text-orange-600 dark:text-orange-400">
                          0% tasse fino a 8 €/gg
                        </span>
                      </div>
                      <div className="h-[230px] sm:h-[260px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <ComposedChart
                            data={filteredTicketSeries}
                            margin={{ top: 8, right: 4, left: 0, bottom: 6 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                            <XAxis
                              dataKey="shortLabel"
                              minTickGap={14}
                              tick={{ fontSize: 10, fill: '#94a3b8' }}
                              axisLine={false}
                              tickLine={false}
                            />
                            <YAxis
                              yAxisId="eur"
                              tick={{ fontSize: 10, fill: '#94a3b8' }}
                              axisLine={false}
                              tickLine={false}
                              tickFormatter={(v) => `€${Math.round(Number(v))}`}
                              width={44}
                            />
                            <YAxis
                              yAxisId="cnt"
                              orientation="right"
                              tick={{ fontSize: 10, fill: '#8b5cf6' }}
                              axisLine={false}
                              tickLine={false}
                              tickFormatter={(v) => `${Math.round(Number(v))}`}
                              width={28}
                            />
                            <Tooltip
                              cursor={barTooltipCursor}
                              contentStyle={tooltipContentStyle}
                              formatter={(value, name) =>
                                name === 'mealVouchersCount'
                                  ? [`${Math.round(Number(value))} ticket`, 'N° Buoni Pasto']
                                  : [formatEur(Number(value), 2), 'Valore Buoni Pasto']
                              }
                              labelFormatter={(_lbl, payload) => {
                                const p = payload?.[0]?.payload as
                                  | (typeof filteredTicketSeries)[number]
                                  | undefined;
                                if (!p) return '';
                                return p.mealVoucherUnitEur
                                  ? `${p.label} · ${formatEur(p.mealVoucherUnitEur, 2)}/ticket`
                                  : p.label;
                              }}
                            />
                            <Legend
                              wrapperStyle={{ fontSize: '11px' }}
                              formatter={(v) =>
                                v === 'mealVouchersTotalEur' ? 'Valore (€)' : 'N° Ticket'
                              }
                            />
                            <Bar
                              yAxisId="eur"
                              dataKey="mealVouchersTotalEur"
                              fill="#f97316"
                              radius={[6, 6, 0, 0]}
                              maxBarSize={30}
                            />
                            <Line
                              yAxisId="cnt"
                              type="monotone"
                              dataKey="mealVouchersCount"
                              stroke="#8b5cf6"
                              strokeWidth={2.2}
                              dot={{ r: 3.5, fill: '#8b5cf6' }}
                            />
                          </ComposedChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 p-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                        <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                          Potere d’Acquisto Reale (Bonifico + Buoni Pasto)
                        </h3>
                        <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400">
                          Soldi veri mensili
                        </span>
                      </div>
                      <div className="h-[230px] sm:h-[260px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={filteredTicketSeries}
                            margin={{ top: 8, right: 6, left: 0, bottom: 6 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                            <XAxis
                              dataKey="shortLabel"
                              minTickGap={14}
                              tick={{ fontSize: 10, fill: '#94a3b8' }}
                              axisLine={false}
                              tickLine={false}
                            />
                            <YAxis
                              tick={{ fontSize: 10, fill: '#94a3b8' }}
                              axisLine={false}
                              tickLine={false}
                              tickFormatter={(v) => `€${Math.round(Number(v))}`}
                              width={50}
                            />
                            <Tooltip
                              cursor={barTooltipCursor}
                              contentStyle={tooltipContentStyle}
                              formatter={(value, name) => [
                                formatEur(Number(value), 2),
                                name === 'netPayEur'
                                  ? 'Bonifico in banca'
                                  : 'Buoni Pasto (Ticket)',
                              ]}
                              labelFormatter={(_lbl, payload) => {
                                const p = payload?.[0]?.payload as
                                  | (typeof filteredTicketSeries)[number]
                                  | undefined;
                                return p
                                  ? `${p.label} · Totale ${formatEur(p.totalPurchasingPowerEur, 2)}`
                                  : '';
                              }}
                            />
                            <Legend
                              wrapperStyle={{ fontSize: '11px' }}
                              formatter={(v) =>
                                v === 'netPayEur' ? 'Bonifico in banca' : 'Buoni Pasto (Esentasse)'
                              }
                            />
                            <Bar
                              dataKey="netPayEur"
                              stackId="power"
                              fill="#10b981"
                              maxBarSize={32}
                            />
                            <Bar
                              dataKey="mealVouchersTotalEur"
                              stackId="power"
                              fill="#f97316"
                              radius={[6, 6, 0, 0]}
                              maxBarSize={32}
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </div>

                  {(() => {
                    const refMonthEur = Math.round(
                      ticketDisplayStats.avgMonthEur ||
                        ticketDisplayStats.latestSlice?.mealVouchersTotalEur ||
                        147
                    );
                    const equivGrossEur = Math.round(refMonthEur * 1.43);
                    return (
                      <div className="rounded-xl bg-orange-50/70 dark:bg-orange-500/10 border border-orange-200/80 dark:border-orange-500/25 px-3.5 py-2.5 text-[11px] text-orange-950 dark:text-orange-200 leading-relaxed">
                        <strong>Perché i Ticket valgono di più di un normale aumento:</strong> i buoni
                        pasto elettronici fino a <strong>8,00 € al giorno</strong> non pagano tasse
                        IRPEF né contributi INPS. La tua media di <strong>{formatEur(refMonthEur, 0)} €/mese</strong> di
                        ticket in tasca ti dà lo stesso potere d’acquisto di circa{' '}
                        <strong>{formatEur(equivGrossEur, 0)} € lordi</strong> in più sullo stipendio!
                      </div>
                    );
                  })()}
                </>
              )}
            </div>
          )}
        </section>
      );
    }

    if (id === 'scuola_compensi') {
      const targetYear =
        typeof effectiveMonthlyYear === 'number'
          ? effectiveMonthlyYear
          : analytics.monthlySeries[analytics.monthlySeries.length - 1]?.year ||
            new Date().getFullYear();
      const seriesWithRpdOrAccessori = filteredMonthlySeries;
      return (
        <section
          key={id}
          ref={getSectionRef(id)}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs dark:shadow-none overflow-hidden"
        >
          {renderSectionHeader(
            id,
            availableMonthlyYears.length > 0 && (
              <select
                aria-label="Filtra anno compensi scuola"
                value={effectiveMonthlyYear}
                onChange={(e) =>
                  handleSelectGlobalWorkYear(
                    e.target.value === 'all' ? 'all' : Number(e.target.value)
                  )
                }
                className="min-h-[40px] sm:min-h-[34px] text-base sm:text-xs px-2.5 py-1.5 sm:py-1 rounded-xl sm:rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-mono"
              >
                <option value="all">Tutti gli anni ({analytics.monthlySeries.length})</option>
                {availableMonthlyYears.map((yr) => (
                  <option key={yr} value={yr}>
                    Anno {yr}
                  </option>
                ))}
              </select>
            )
          )}
          {!collapsed && (
            <div className="p-3.5 sm:p-4 space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="rounded-xl border border-teal-200/80 dark:border-teal-500/25 bg-teal-50/60 dark:bg-teal-500/5 p-3">
                  <div className="text-[10px] uppercase tracking-wide font-semibold text-teal-700 dark:text-teal-300">
                    R.P.D. Fissa Mensile
                  </div>
                  <div className="text-base sm:text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                    {analytics.latestRpdFixedEur
                      ? formatEur(analytics.latestRpdFixedEur, 2)
                      : 'Da cedolino NoiPA'}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    Retribuzione Prof. Docenti (12 mens., escl. 13ª)
                  </div>
                </div>

                <div className="rounded-xl border border-amber-200/80 dark:border-amber-500/25 bg-amber-50/60 dark:bg-amber-500/5 p-3">
                  <div className="text-[10px] uppercase tracking-wide font-semibold text-amber-700 dark:text-amber-300">
                    Accessori Anno {targetYear}
                  </div>
                  <div className="text-base sm:text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                    {formatEur(
                      typeof effectiveMonthlyYear === 'number' && scopedYearKpis
                        ? scopedYearKpis.sumAccessoriScuola
                        : analytics.currentYearAccessoriScuolaEur,
                      2
                    )}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    FIS, ore eccedenti, esami, arretrati CCNL
                  </div>
                </div>

                <div className="rounded-xl border border-sky-200/80 dark:border-sky-500/25 bg-sky-50/60 dark:bg-sky-500/5 p-3">
                  <div className="text-[10px] uppercase tracking-wide font-semibold text-sky-700 dark:text-sky-300">
                    Carta del Docente
                  </div>
                  <div className="text-base sm:text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                    {formatEur(analytics.cartaDocenteAnnualEur, 0)} / anno
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    Bonus formazione docenti di ruolo (esentasse)
                  </div>
                </div>

                <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-500/25 bg-indigo-50/60 dark:bg-indigo-500/5 p-3">
                  <div className="text-[10px] uppercase tracking-wide font-semibold text-indigo-700 dark:text-indigo-300">
                    Regime TFS & Previdenza
                  </div>
                  <div className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5 truncate">
                    {effectiveProfile.tfrDestination === 'fondo_pensione'
                      ? effectiveProfile.fondoPensioneName || 'Fondo Espero'
                      : 'TFS / TFR Statale INPS'}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    {effectiveProfile.tfrDestination === 'fondo_pensione'
                      ? 'Con contributo aggiuntivo +1% MIM'
                      : 'Gestione ex-INPDAP · Tesoreria Stato'}
                  </div>
                </div>
              </div>

              {seriesWithRpdOrAccessori.length > 0 && (
                <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                    <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      Quota R.P.D. Fissa & Compensi Accessori Scuola nel Mese (€)
                    </h3>
                    <span className="text-[10px] font-mono text-teal-600 dark:text-teal-400">
                      Cedolini NoiPA
                    </span>
                  </div>
                  <div className="h-[220px] sm:h-[250px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart
                        data={seriesWithRpdOrAccessori}
                        margin={{ top: 8, right: 8, left: 0, bottom: 6 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                        <XAxis
                          dataKey="shortLabel"
                          minTickGap={14}
                          tick={{ fontSize: 10, fill: '#94a3b8' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          tick={{ fontSize: 10, fill: '#94a3b8' }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(v) => `€${Math.round(Number(v))}`}
                          width={46}
                        />
                        <Tooltip
                          cursor={barTooltipCursor}
                          contentStyle={tooltipContentStyle}
                          formatter={(val, name) => [
                            formatEur(Number(val), 2),
                            name === 'rpdFixedEur'
                              ? 'R.P.D. Fissa Docenti'
                              : name === 'accessoriScuolaEur'
                                ? 'Accessori (FIS / Esami / Ore ecc.)'
                                : 'Netto in banca',
                          ]}
                        />
                        <Legend
                          wrapperStyle={{ fontSize: '11px' }}
                          formatter={(v) =>
                            v === 'rpdFixedEur'
                              ? 'R.P.D. Fissa'
                              : v === 'accessoriScuolaEur'
                                ? 'Accessori / Arretrati'
                                : 'Netto in banca'
                          }
                        />
                        <Bar
                          dataKey="rpdFixedEur"
                          stackId="scuola"
                          fill="#14b8a6"
                          maxBarSize={30}
                        />
                        <Bar
                          dataKey="accessoriScuolaEur"
                          stackId="scuola"
                          fill="#f59e0b"
                          radius={[6, 6, 0, 0]}
                          maxBarSize={30}
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              <div className="rounded-xl bg-teal-50/70 dark:bg-teal-500/10 border border-teal-200/80 dark:border-teal-500/25 px-3.5 py-2.5 text-[11px] text-teal-950 dark:text-teal-200 leading-relaxed">
                <strong>Specificità Scuola Media (NoiPA):</strong> a differenza del settore privato non
                ci sono buoni pasto, ma lo stipendio include la{' '}
                <strong>R.P.D. (Retribuzione Professionale Docenti)</strong> su 12 mesi, gli{' '}
                <strong>scatti automatici di fascia</strong> (0, 9, 15, 21, 28, 35 anni), la{' '}
                <strong>Carta del Docente da 500 €/anno</strong>, i compensi accessori del Fondo
                d’Istituto (<strong>FIS, ore eccedenti, esami</strong>) e l’opzione{' '}
                <strong>Fondo Espero</strong> con contributo statale +1%.
              </div>
            </div>
          )}
        </section>
      );
    }

    if (id === 'crescita_annuale') {
      return (
        <section
          key={id}
          ref={getSectionRef(id)}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs dark:shadow-none overflow-hidden"
        >
          {renderSectionHeader(id)}
          {!collapsed && (
            <div className="p-3.5 sm:p-4 space-y-4">
              {analytics.annualSeries.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center space-y-2">
                  <TrendingUp className="w-7 h-7 mx-auto text-slate-400" />
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Carica un cedolino PDF o la Certificazione Unica (CU) per vedere come cresce lo
                    stipendio anno dopo anno.
                  </p>
                </div>
              ) : (
                <>
                  <div className="h-[260px] sm:h-[340px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart
                        data={analytics.annualSeries}
                        margin={{ top: 10, right: 6, left: 0, bottom: 8 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                        <XAxis
                          dataKey="year"
                          tick={{ fontSize: 11, fill: '#94a3b8' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          yAxisId="eur"
                          tick={{ fontSize: 10, fill: '#94a3b8' }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(v) => `€${Math.round(Number(v) / 1000)}k`}
                          width={46}
                        />
                        <YAxis
                          yAxisId="pct"
                          orientation="right"
                          tick={{ fontSize: 10, fill: '#f59e0b' }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(v) => `${Number(v)}%`}
                          width={38}
                        />
                        <Tooltip
                          cursor={barTooltipCursor}
                          contentStyle={tooltipContentStyle}
                          formatter={(value, name) => {
                            if (name === 'yoyRalPct' || name === 'cumulativeRalPct') {
                              return [
                                formatPct(Number(value), true),
                                name === 'yoyRalPct'
                                  ? 'Crescita rispetto all’anno prima'
                                  : 'Crescita totale dall’inizio',
                              ];
                            }
                            return [
                              formatEur(Number(value), 0),
                              name === 'ralEur'
                                ? 'Lordo Annuo (RAL)'
                                : name === 'netAnnualEur'
                                  ? 'Netto Annuo in banca'
                                  : String(name),
                            ];
                          }}
                        />
                        <Legend
                          wrapperStyle={{ fontSize: '11px' }}
                          formatter={(value) =>
                            value === 'ralEur'
                              ? 'Lordo Annuo (RAL)'
                              : value === 'netAnnualEur'
                                ? 'Netto Annuo'
                                : value === 'yoyRalPct'
                                  ? 'Crescita % anno/anno'
                                  : value === 'cumulativeRalPct'
                                    ? 'Crescita totale %'
                                    : value
                          }
                        />
                        <Bar
                          yAxisId="eur"
                          dataKey="ralEur"
                          fill="#0ea5e9"
                          radius={[6, 6, 0, 0]}
                          maxBarSize={40}
                        />
                        <Bar
                          yAxisId="eur"
                          dataKey="netAnnualEur"
                          fill="#10b981"
                          radius={[6, 6, 0, 0]}
                          maxBarSize={40}
                        />
                        <Line
                          yAxisId="pct"
                          type="monotone"
                          dataKey="yoyRalPct"
                          stroke="#f59e0b"
                          strokeWidth={2.5}
                          dot={{ r: 4, fill: '#f59e0b' }}
                          connectNulls
                        />
                        <Line
                          yAxisId="pct"
                          type="monotone"
                          dataKey="cumulativeRalPct"
                          stroke="#a855f7"
                          strokeWidth={2}
                          strokeDasharray="4 4"
                          dot={{ r: 3, fill: '#a855f7' }}
                          connectNulls
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>

                  {/* Mobile Year Cards */}
                  <div className="md:hidden space-y-2.5">
                    {yearFilteredAnnualSeries.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-4 text-center text-xs text-slate-500 dark:text-slate-400">
                        Nessun riepilogo annuale per il {selectedWorkYear}.{' '}
                        <button
                          type="button"
                          onClick={() => handleSelectGlobalWorkYear('all')}
                          className="font-semibold text-brand-600 dark:text-brand-400 underline underline-offset-2"
                        >
                          Mostra tutti gli anni
                        </button>
                      </div>
                    ) : (
                      [...yearFilteredAnnualSeries].reverse().map((row) => (
                      <div
                        key={row.year}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-sm text-slate-900 dark:text-slate-100">
                              {row.year}
                            </span>
                            {row.isEstimated && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300">
                                stima su {row.payslipCount} mesi
                              </span>
                            )}
                          </div>
                          {row.yoyRalPct !== null && (
                            <span
                              className={`text-xs font-mono font-bold ${
                                row.yoyRalPct >= 0
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {formatPct(row.yoyRalPct, true)}
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div>
                            <div className="text-[10px] text-slate-500">Lordo Annuo</div>
                            <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                              {formatEur(row.ralEur, 0)}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-slate-500">
                              {row.netSource === 'cedolini'
                                ? 'Netto da cedolini'
                                : row.netSource === 'cu_cud'
                                  ? 'Netto da CU'
                                  : 'Netto stimato (RAL)'}
                            </div>
                            <div className="font-mono font-semibold text-emerald-700 dark:text-emerald-300">
                              {formatEur(row.netAnnualEur, 0)}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-slate-500">Media Mese</div>
                            <div className="font-mono text-slate-700 dark:text-slate-300">
                              {formatEur(row.avgMonthlyNetEur, 0)}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-slate-500">
                              {isTeacherPa
                                ? row.totalAccessoriScuolaEur > 0
                                  ? 'Accessori Scuola'
                                  : 'TFS / TFR Stato'
                                : row.totalMealVouchersEur > 0
                                  ? 'Buoni Pasto'
                                  : 'TFR Salvadanaio'}
                            </div>
                            <div className="font-mono text-amber-700 dark:text-amber-300">
                              {isTeacherPa
                                ? row.totalAccessoriScuolaEur > 0
                                  ? formatEur(row.totalAccessoriScuolaEur, 0)
                                  : formatEur(row.totalTfrAccruedEur, 0)
                                : row.totalMealVouchersEur > 0
                                  ? `${formatEur(row.totalMealVouchersEur, 0)} (${row.totalMealVouchersCount})`
                                  : formatEur(row.totalTfrAccruedEur, 0)}
                            </div>
                          </div>
                        </div>
                      </div>
                      ))
                    )}
                  </div>

                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
                          <th className="text-left py-2 pr-3">Anno</th>
                          <th className="text-right py-2 px-2">Lordo (RAL)</th>
                          <th className="text-right py-2 px-2">Netto Annuo</th>
                          <th className="text-right py-2 px-2">Media Mese</th>
                          <th className="text-right py-2 px-2">
                            {isTeacherPa ? 'Accessori Scuola' : 'Buoni Pasto'}
                          </th>
                          <th className="text-right py-2 px-2">Variazione (€)</th>
                          <th className="text-right py-2 px-2">Crescita %</th>
                          <th className="text-right py-2 pl-2">
                            {isTeacherPa ? 'TFS / TFR' : 'TFR Salvadanaio'}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                        {yearFilteredAnnualSeries.map((row) => (
                          <tr key={row.year} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                            <td className="py-2 pr-3 font-mono font-semibold text-slate-900 dark:text-slate-100">
                              {row.year}
                              {row.isEstimated && (
                                <span className="ml-1.5 text-[10px] font-sans font-normal text-amber-600 dark:text-amber-400">
                                  (stima su {row.payslipCount}m)
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                              {formatEur(row.ralEur, 0)}
                            </td>
                            <td className="py-2 px-2 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                              {formatEur(row.netAnnualEur, 0)}
                              {row.netSource === 'cu_cud' && row.payslipCount === 0 ? (
                                <span className="ml-1 text-[10px] font-sans font-normal text-sky-600 dark:text-sky-400">
                                  (CU)
                                </span>
                              ) : row.payslipCount === 0 ? (
                                <span className="ml-1 text-[10px] font-sans font-normal text-slate-400">
                                  (stima)
                                </span>
                              ) : null}
                            </td>
                            <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                              {formatEur(row.avgMonthlyNetEur, 0)}
                            </td>
                            <td className="py-2 px-2 text-right font-mono tabular-nums text-orange-600 dark:text-orange-400">
                              {isTeacherPa
                                ? row.totalAccessoriScuolaEur > 0
                                  ? formatEur(row.totalAccessoriScuolaEur, 0)
                                  : '—'
                                : row.totalMealVouchersEur > 0
                                  ? formatEur(row.totalMealVouchersEur, 0)
                                  : '—'}
                            </td>
                            <td
                              className={`py-2 px-2 text-right font-mono tabular-nums ${
                                (row.yoyRalDeltaEur ?? 0) > 0
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : (row.yoyRalDeltaEur ?? 0) < 0
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : 'text-slate-400'
                              }`}
                            >
                              {row.yoyRalDeltaEur !== null
                                ? `${row.yoyRalDeltaEur >= 0 ? '+' : ''}${formatEur(row.yoyRalDeltaEur, 0)}`
                                : '—'}
                            </td>
                            <td
                              className={`py-2 px-2 text-right font-mono font-semibold tabular-nums ${
                                (row.yoyRalPct ?? 0) > 0
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : (row.yoyRalPct ?? 0) < 0
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : 'text-slate-400'
                              }`}
                            >
                              {formatPct(row.yoyRalPct, true)}
                            </td>
                            <td className="py-2 pl-2 text-right font-mono tabular-nums text-amber-700 dark:text-amber-300">
                              {formatEur(row.totalTfrAccruedEur, 0)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}
        </section>
      );
    }

    if (id === 'radiografia_busta') {
      return (
        <section
          key={id}
          ref={getSectionRef(id)}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs dark:shadow-none overflow-hidden"
        >
          {renderSectionHeader(
            id,
            (analytics.monthlySeries.length > 0 || cuAnnualYears.length > 0) && (
              <select
                aria-label="Periodo radiografia busta paga o CU"
                value={
                  analytics.monthlySeries.length === 0 &&
                  cuAnnualYears.length > 0 &&
                  !(
                    typeof selectedBreakdownPeriod === 'string' &&
                    selectedBreakdownPeriod.startsWith('cu_')
                  )
                    ? `cu_${cuAnnualYears[0].year}`
                    : selectedBreakdownPeriod
                }
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === 'latest' || v === 'all') {
                    setSelectedBreakdownPeriod(v);
                  } else if (v.startsWith('cu_')) {
                    setSelectedBreakdownPeriod(`cu_${Number(v.slice(3))}`);
                  } else {
                    setSelectedBreakdownPeriod(Number(v));
                  }
                }}
                className="min-h-[40px] sm:min-h-[34px] text-xs px-2.5 py-1.5 sm:py-1 rounded-xl sm:rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-mono"
              >
                {analytics.monthlySeries.length > 0 && (
                  <>
                    <option value="latest">Ultimo cedolino</option>
                    <option value="all">Tutti i cedolini</option>
                    {availableMonthlyYears.map((yr) => (
                      <option key={yr} value={yr}>
                        Anno {yr}
                      </option>
                    ))}
                  </>
                )}
                {cuAnnualYears.map((a) => (
                  <option key={`cu_${a.year}`} value={`cu_${a.year}`}>
                    CU {a.year} (Anno intero)
                  </option>
                ))}
              </select>
            )
          )}
          {!collapsed && (
            <div className="p-3.5 sm:p-4">
              {!breakdownMetrics || breakdownPieData.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  Carica almeno un cedolino PDF o una CU per vedere come si divide il tuo stipendio
                  tra netto, tasse e pensione.
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                  <div className="lg:col-span-5 h-[230px] sm:h-[250px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={breakdownPieData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={56}
                          outerRadius={88}
                          paddingAngle={3}
                        >
                          {breakdownPieData.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={tooltipContentStyle}
                          formatter={(val, name) => [formatEur(Number(val), 2), String(name)]}
                        />
                        <Legend wrapperStyle={{ fontSize: '11px' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="lg:col-span-7 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                      <div>
                        Periodo:{' '}
                        <span className="text-slate-900 dark:text-slate-100">
                          {breakdownMetrics.titleLabel}
                        </span>
                      </div>
                      {breakdownMetrics.isCuCertified && (() => {
                        const matchedCuRal = savedProfile.ralHistory.find(
                          (r) => r.year === breakdownMetrics.cuYear && r.sourceDocId
                        );
                        const matchedCuDoc = matchedCuRal?.sourceDocId
                          ? officialDocById.get(matchedCuRal.sourceDocId)
                          : holderOfficialCareerDocs.find(
                              (d) =>
                                getOfficialCareerDocKind(d) === 'cu_cud' &&
                                (d.title.includes(String(breakdownMetrics.cuYear || '')) ||
                                  d.title.includes(
                                    String((breakdownMetrics.cuYear || 0) + 1)
                                  ))
                            );
                        return (
                          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono font-medium">
                            {typeof breakdownMetrics.cuTaxableIrpefEur === 'number' && (
                              <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                Imp. IRPEF {formatEur(breakdownMetrics.cuTaxableIrpefEur, 0)}
                              </span>
                            )}
                            {typeof breakdownMetrics.cuHealthFundEur === 'number' &&
                              breakdownMetrics.cuHealthFundEur > 0 && (
                                <span className="px-2 py-0.5 rounded bg-teal-50 dark:bg-teal-500/15 text-teal-700 dark:text-teal-300">
                                  Cassa san. {formatEur(breakdownMetrics.cuHealthFundEur, 0)}
                                </span>
                              )}
                            {typeof breakdownMetrics.cuWelfareBenefitEur === 'number' &&
                              breakdownMetrics.cuWelfareBenefitEur > 0 && (
                                <span className="px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300">
                                  Benefit {formatEur(breakdownMetrics.cuWelfareBenefitEur, 0)}
                                </span>
                              )}
                            {matchedCuDoc && (
                              <button
                                type="button"
                                onClick={() => setInspectingCuDocId(matchedCuDoc.id)}
                                className="font-sans px-2 py-0.5 rounded bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-500/25 font-semibold"
                              >
                                Vedi voci CU
                              </button>
                            )}
                            {matchedCuDoc?.attachmentKey && !readOnly && (
                              <button
                                type="button"
                                onClick={() => setInteractiveCuDocId(matchedCuDoc.id)}
                                className="font-sans inline-flex items-center gap-1 px-2 py-0.5 rounded bg-brand-600/12 dark:bg-brand-400/15 text-brand-700 dark:text-brand-300 hover:bg-brand-600/20 font-bold"
                              >
                                <Sparkles className="w-2.5 h-2.5" />
                                <span>Sul PDF</span>
                              </button>
                            )}
                          </div>
                        );
                      })()}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-500/25 bg-emerald-50/50 dark:bg-emerald-500/5 p-2.5">
                        <div className="text-[10px] uppercase tracking-wide text-emerald-700 dark:text-emerald-300 font-semibold">
                          Netto in tasca
                        </div>
                        <div className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                          {formatEur(breakdownMetrics.netEur, 2)}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                          {breakdownMetrics.grossEur > 0
                            ? `${Math.round((breakdownMetrics.netEur / breakdownMetrics.grossEur) * 100)}% del lordo`
                            : '—'}
                        </div>
                      </div>

                      <div className="rounded-xl border border-rose-200/80 dark:border-rose-500/25 bg-rose-50/50 dark:bg-rose-500/5 p-2.5">
                        <div className="text-[10px] uppercase tracking-wide text-rose-700 dark:text-rose-300 font-semibold">
                          Tasse IRPEF
                        </div>
                        <div className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                          {formatEur(breakdownMetrics.irpefEur, 2)}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                          {breakdownMetrics.grossEur > 0
                            ? `${Math.round((breakdownMetrics.irpefEur / breakdownMetrics.grossEur) * 100)}% allo Stato`
                            : '—'}
                        </div>
                      </div>

                      <div className="rounded-xl border border-sky-200/80 dark:border-sky-500/25 bg-sky-50/50 dark:bg-sky-500/5 p-2.5">
                        <div className="text-[10px] uppercase tracking-wide text-sky-700 dark:text-sky-300 font-semibold">
                          Pensione INPS tua
                        </div>
                        <div className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                          {formatEur(breakdownMetrics.inpsWorkerEur, 2)}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                          Nel tuo salvadanaio
                        </div>
                      </div>

                      <div className="rounded-xl border border-amber-200/80 dark:border-amber-500/25 bg-amber-50/50 dark:bg-amber-500/5 p-2.5">
                        <div className="text-[10px] uppercase tracking-wide text-amber-700 dark:text-amber-300 font-semibold">
                          {isTeacherPa ? 'Accantonamento TFS / TFR' : 'Salvadanaio TFR'}
                        </div>
                        <div className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                          +{formatEur(breakdownMetrics.tfrEur, 2)}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                          {isTeacherPa ? 'Indennità di buonuscita' : 'Liquidazione futura'}
                        </div>
                      </div>

                      {!isTeacherPa && breakdownMetrics.ticketEur > 0 && (
                        <div className="rounded-xl border border-orange-200/80 dark:border-orange-500/25 bg-orange-50/50 dark:bg-orange-500/5 p-2.5">
                          <div className="text-[10px] uppercase tracking-wide text-orange-700 dark:text-orange-300 font-semibold">
                            Buoni Pasto extra
                          </div>
                          <div className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                            +{formatEur(breakdownMetrics.ticketEur, 2)}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                            Senza tasse!
                          </div>
                        </div>
                      )}

                      <div
                        className={`rounded-xl border border-indigo-200/80 dark:border-indigo-500/25 bg-indigo-50/50 dark:bg-indigo-500/5 p-2.5 ${
                          !isTeacherPa && breakdownMetrics.ticketEur > 0
                            ? 'col-span-2 sm:col-span-1'
                            : 'col-span-2'
                        }`}
                      >
                        <div className="text-[10px] uppercase tracking-wide text-indigo-700 dark:text-indigo-300 font-semibold">
                          {isTeacherPa
                            ? 'Quota Pensione Stato (MIM / INPS)'
                            : 'Quota Pensione Pagata dall’Azienda'}
                        </div>
                        <div className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                          +{formatEur(breakdownMetrics.inpsEmployerEur, 0)}{' '}
                          {isTeacherPa ? 'extra Stato' : 'extra azienda'}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                          Tot. {formatEur(breakdownMetrics.inpsEmployerEur + breakdownMetrics.inpsWorkerEur, 0)} per la pensione
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      );
    }

    if (id === 'proiezione_pensione') {
      const lastPoint = analytics.projectionSeries[analytics.projectionSeries.length - 1];
      const deltaFondoVsAzienda = lastPoint
        ? lastPoint.fondoAltBalanceEur - lastPoint.aziendaAltBalanceEur
        : 0;
      return (
        <section
          key={id}
          ref={getSectionRef(id)}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs dark:shadow-none overflow-hidden"
        >
          {renderSectionHeader(
            id,
            hasWhatIfChanges && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setWhatIfSalaryGrowth(null);
                    setWhatIfFundYield(null);
                    setWhatIfExtraPct(null);
                    setWhatIfTargetAge(null);
                    setWhatIfTfrMode(null);
                  }}
                  className="min-h-[40px] sm:min-h-0 text-[11px] px-3 py-1.5 sm:py-1 rounded-xl sm:rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                >
                  Ripristina
                </button>
                {!readOnly && (
                  <button
                    type="button"
                    disabled={savingWhatIf}
                    onClick={handleSaveWhatIfToProfile}
                    className="min-h-[40px] sm:min-h-0 text-[11px] px-3 py-1.5 sm:py-1 rounded-xl sm:rounded-lg bg-brand-600 text-white dark:bg-brand-500 font-semibold inline-flex items-center gap-1"
                  >
                    {savingWhatIf ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Check className="w-3 h-3" />
                    )}
                    Salva nel profilo
                  </button>
                )}
              </div>
            )
          )}
          {!collapsed && (
            <div className="p-3.5 sm:p-4 space-y-4">
              {/* Official Documents Status & Zero-Manual-Entry Uploader */}
              <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-500/25 bg-indigo-50/50 dark:bg-indigo-500/5 p-3.5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="space-y-0.5 min-w-0">
                    <div className="text-xs font-bold text-indigo-950 dark:text-indigo-200 flex flex-wrap items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                      <span>Dati INPS, Storico RAL & Fondo Pensione dai tuoi Documenti Ufficiali</span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                      Non serve scrivere numeri a mano: carica qui sotto (o in Documenti) questi PDF
                      ufficiali e l’app li cifra nel Vault ed estrae tutto in locale:
                    </p>
                  </div>
                  {!readOnly && (
                    <button
                      type="button"
                      disabled={uploadingOfficialDocs}
                      onClick={triggerOfficialCareerFilePicker}
                      className="w-full sm:w-auto min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shrink-0 shadow-xs disabled:opacity-60"
                    >
                      {uploadingOfficialDocs ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                      ) : (
                        <FileUp className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>Carica PDF INPS / CU / Fondo</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[11px]">
                  <div
                    className={`rounded-lg border p-2.5 space-y-1 ${
                      savedProfile.inpsSourceDocId
                        ? 'border-emerald-200 dark:border-emerald-500/30 bg-white dark:bg-slate-900/90'
                        : 'border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        1. Estratto Conto INPS
                      </span>
                      <span
                        className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                          analytics.inpsMontanteSource === 'documento_inps'
                            ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {analytics.inpsMontanteSource === 'documento_inps'
                          ? 'Da PDF INPS'
                          : 'Stimato'}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">
                      Scarica <strong>Estratto Conto Contributivo</strong> o{' '}
                      <strong>La mia pensione futura</strong> su{' '}
                      <span className="font-mono">servizi.inps.it</span> (con SPID/CIE).
                    </p>
                    <div className="pt-0.5 font-mono text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                      Montante: {formatEur(analytics.currentEstimatedInpsMontanteEur, 0)} ·{' '}
                      {analytics.totalContributiveYearsToday}a contrib.
                      {savedProfile.inpsMontanteRefDate ? ` (al ${savedProfile.inpsMontanteRefDate})` : ''}
                    </div>
                  </div>

                  <div
                    className={`rounded-lg border p-2.5 space-y-1 ${
                      analytics.annualSeries.some((r) => r.ralSource === 'cu_cud' || r.ralSource === 'inps_estratto')
                        ? 'border-emerald-200 dark:border-emerald-500/30 bg-white dark:bg-slate-900/90'
                        : 'border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        2. Certificazione Unica (CU)
                      </span>
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300">
                        {analytics.annualSeries.length} anni RAL
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">
                      {isTeacherPa
                        ? 'Scarica le CU da NoiPA o dal Cassetto Fiscale per ricostruire automaticamente tutte le RAL statali e gli anni di ruolo.'
                        : 'Scarica le CU / ex CUD degli anni passati dal Cassetto Fiscale (agenziaentrate.gov.it) per ricostruire la crescita storica.'}
                    </p>
                    <div className="pt-0.5 font-mono text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                      {(() => {
                        const latestCuRow = [...analytics.annualSeries]
                          .reverse()
                          .find((r) => r.ralSource === 'cu_cud');
                        if (latestCuRow) {
                          return `CU ${latestCuRow.year}: RAL ${formatEur(latestCuRow.ralEur, 0)}${
                            latestCuRow.netAnnualEur > 0
                              ? ` · Netto ${formatEur(latestCuRow.netAnnualEur, 0)}`
                              : ''
                          }`;
                        }
                        return analytics.currentRalEur > 0
                          ? `RAL attuale: ${formatEur(analytics.currentRalEur, 0)}`
                          : 'Nessun CU o cedolino ancora caricato';
                      })()}
                    </div>
                  </div>

                  <div
                    className={`rounded-lg border p-2.5 space-y-1 ${
                      savedProfile.fondoSourceDocId || (savedProfile.cuTfrAziendaEur || 0) > 0
                        ? 'border-emerald-200 dark:border-emerald-500/30 bg-white dark:bg-slate-900/90'
                        : 'border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {isTeacherPa ? '3. Prospetto Fondo Espero' : '3. Prospetto Fondo Pensione'}
                      </span>
                      <span
                        className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                          savedProfile.fondoSourceDocId
                            ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : (savedProfile.cuTfrAziendaEur || 0) > 0
                              ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {savedProfile.fondoSourceDocId
                          ? 'Da Prospetto PDF'
                          : (savedProfile.cuTfrAziendaEur || 0) > 0
                            ? 'TFR in Azienda (CU)'
                            : 'Opzionale'}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">
                      {isTeacherPa ? (
                        <>
                          Carica il <strong>Prospetto annuale Fondo Espero</strong> per tracciare
                          rendimenti e contributo scuola (+1% MIM), oppure verifica il{' '}
                          <strong>TFS/TFR Statale INPS</strong>.
                        </>
                      ) : (
                        <>
                          Carica il <strong>Prospetto annuale</strong> del tuo fondo (Cometa,
                          Fon.Te., SecondaPensione…) per leggere il saldo reale.
                        </>
                      )}
                    </p>
                    <div className="pt-0.5 font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 truncate">
                      {savedProfile.fondoPensioneBalanceEur > 0
                        ? `${savedProfile.fondoPensioneName || (isTeacherPa ? 'Fondo Espero' : 'Fondo')}: ${formatEur(savedProfile.fondoPensioneBalanceEur, 0)}`
                        : typeof savedProfile.cuTfrAziendaEur === 'number' &&
                            savedProfile.cuTfrAziendaEur > 0
                          ? `TFR in azienda (CU ${savedProfile.cuTfrRefYear || ''}): ${formatEur(savedProfile.cuTfrAziendaEur, 0)}`
                          : analytics.latestTfrFundTotalEur !== null
                            ? `${isTeacherPa ? 'TFS/TFR' : 'TFR'} in busta: ${formatEur(analytics.latestTfrFundTotalEur, 0)}`
                            : 'Nessun prospetto caricato'}
                    </div>
                  </div>
                </div>

                {holderOfficialCareerDocs.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[10px]">
                    <span className="text-slate-500 dark:text-slate-400 font-semibold">
                      Documenti archiviati nel Vault:
                    </span>
                    {holderOfficialCareerDocs.slice(0, 6).map((doc) => {
                      const k = getOfficialCareerDocKind(doc);
                      const tag =
                        k === 'inps_estratto'
                          ? 'INPS'
                          : k === 'cu_cud'
                            ? 'CU'
                            : 'Fondo';
                      return (
                        <button
                          key={doc.id}
                          type="button"
                          onClick={() => {
                            triggerHaptic('selection');
                            if (k === 'cu_cud') {
                              setInspectingCuDocId(doc.id);
                            } else {
                              setDataTab('cu_docs');
                              document
                                .getElementById('lavoro-elenco-dati')
                                ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                            }
                          }}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-brand-400 dark:hover:border-brand-500 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
                          title={
                            k === 'cu_cud'
                              ? 'Apri la spiegazione e le voci della Certificazione Unica'
                              : 'Vai al documento in Archivio'
                          }
                        >
                          <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span className="font-semibold">{tag}:</span>
                          <span className="truncate max-w-[160px]">{doc.title}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Interactive What-If Sliders */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-3 text-xs">
                <label className="space-y-1">
                  <div className="flex justify-between text-[11px] font-medium text-slate-700 dark:text-slate-300">
                    <span>Crescita RAL / anno</span>
                    <span className="font-mono font-bold text-brand-600 dark:text-brand-400">
                      {effectiveProfile.expectedSalaryGrowthPct.toFixed(1)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={8}
                    step={0.2}
                    value={effectiveProfile.expectedSalaryGrowthPct}
                    onChange={(e) => setWhatIfSalaryGrowth(Number(e.target.value))}
                    className="w-full accent-sky-500"
                  />
                </label>

                <label className="space-y-1">
                  <div className="flex justify-between text-[11px] font-medium text-slate-700 dark:text-slate-300">
                    <span>Rendimento Fondo %</span>
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      {effectiveProfile.expectedFundYieldPct.toFixed(1)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1.5}
                    max={8.5}
                    step={0.5}
                    value={effectiveProfile.expectedFundYieldPct}
                    onChange={(e) => setWhatIfFundYield(Number(e.target.value))}
                    className="w-full accent-emerald-500"
                  />
                </label>

                <label className="space-y-1">
                  <div className="flex justify-between text-[11px] font-medium text-slate-700 dark:text-slate-300">
                    <span>Extra Fondo Pensione</span>
                    <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                      +{effectiveProfile.fondoPensioneExtraPct.toFixed(1)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={10}
                    step={0.5}
                    value={effectiveProfile.fondoPensioneExtraPct}
                    onChange={(e) => setWhatIfExtraPct(Number(e.target.value))}
                    className="w-full accent-amber-500"
                  />
                </label>

                <label className="space-y-1">
                  <div className="flex justify-between text-[11px] font-medium text-slate-700 dark:text-slate-300">
                    <span>Età Uscita Target</span>
                    <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                      {effectiveProfile.targetRetirementAge} anni
                    </span>
                  </div>
                  <input
                    type="range"
                    min={58}
                    max={71}
                    step={1}
                    value={effectiveProfile.targetRetirementAge}
                    onChange={(e) => setWhatIfTargetAge(Number(e.target.value))}
                    className="w-full accent-indigo-500"
                  />
                </label>

                <label className="space-y-1">
                  <div className="flex items-center justify-between gap-1 text-[11px] font-medium text-slate-700 dark:text-slate-300">
                    <span>{isTeacherPa ? 'Regime TFS / Previdenza' : 'Destinazione TFR'}</span>
                    {activeProfileLocks.tfrDestination && (
                      <span className="text-[9px] text-sky-600 dark:text-sky-400 font-semibold">
                        Simulazione
                      </span>
                    )}
                  </div>
                  <select
                    value={effectiveProfile.tfrDestination}
                    onChange={(e) =>
                      setWhatIfTfrMode(e.target.value as WorkCareerProfile['tfrDestination'])
                    }
                    className="w-full min-h-[44px] sm:min-h-[34px] text-base sm:text-xs px-2.5 py-1.5 rounded-xl sm:rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200"
                  >
                    {!isTeacherPa && <option value="azienda">In Azienda (~3,0%)</option>}
                    <option value="inps_tesoreria">
                      {isTeacherPa ? 'TFS / TFR Statale INPS (~3,0%)' : 'INPS Tesoreria (~3,0%)'}
                    </option>
                    <option value="fondo_pensione">
                      {isTeacherPa ? 'Fondo Espero (Scuola)' : 'Fondo Pensione'}
                    </option>
                  </select>
                </label>
              </div>

              <div className="h-[310px] sm:h-[360px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={analytics.projectionSeries}
                    margin={{ top: 12, right: 12, left: 4, bottom: 8 }}
                  >
                    <defs>
                      <linearGradient id="lavoroInpsGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id="lavoroFondoGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                    <XAxis
                      dataKey="year"
                      tick={{ fontSize: 11, fill: '#94a3b8' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#94a3b8' }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => `€${Math.round(Number(v) / 1000)}k`}
                      width={52}
                    />
                    <Tooltip
                      contentStyle={tooltipContentStyle}
                      labelFormatter={(yr, payload) => {
                        const pt = payload?.[0]?.payload as
                          | (typeof analytics.projectionSeries)[number]
                          | undefined;
                        return pt
                          ? `Anno ${yr} · ${pt.age} anni (${pt.contributiveYears} anni contributi)`
                          : `Anno ${yr}`;
                      }}
                      formatter={(val, name) => [
                        formatEur(Number(val), 0),
                        name === 'inpsMontanteEur'
                          ? 'Salvadanaio Pensione INPS (33%)'
                          : name === 'fondoAltBalanceEur'
                            ? `Capitale se in ${isTeacherPa ? 'Fondo Espero' : 'Fondo Pensione'} (${effectiveProfile.expectedFundYieldPct.toFixed(1)}%)`
                            : name === 'aziendaAltBalanceEur'
                              ? isTeacherPa
                                ? 'Capitale se TFS / TFR Statale (~3%)'
                                : 'Capitale se TFR in Azienda (~3%)'
                              : String(name),
                      ]}
                    />
                    <Legend
                      wrapperStyle={{ fontSize: '11px' }}
                      formatter={(v) =>
                        v === 'inpsMontanteEur'
                          ? 'Salvadanaio Pensione INPS'
                          : v === 'fondoAltBalanceEur'
                            ? isTeacherPa
                              ? 'Fondo Espero (Scuola)'
                              : 'TFR in Fondo Pensione'
                            : v === 'aziendaAltBalanceEur'
                              ? isTeacherPa
                                ? 'TFS / TFR Statale INPS'
                                : 'TFR lasciato in Azienda'
                              : v
                      }
                    />
                    <ReferenceLine
                      x={analytics.earlyRetirementYear}
                      stroke="#f59e0b"
                      strokeDasharray="4 4"
                      label={{
                        value: `Anticipata ${analytics.earlyRetirementAge}a`,
                        fill: '#f59e0b',
                        fontSize: 10,
                        position: 'insideTopRight',
                      }}
                    />
                    <ReferenceLine
                      x={analytics.oldAgeRetirementYear}
                      stroke="#6366f1"
                      strokeDasharray="4 4"
                      label={{
                        value: 'Vecchiaia 67a',
                        fill: '#818cf8',
                        fontSize: 10,
                        position: 'insideTopLeft',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="inpsMontanteEur"
                      stroke="#6366f1"
                      strokeWidth={2.5}
                      fill="url(#lavoroInpsGrad)"
                    />
                    <Area
                      type="monotone"
                      dataKey="fondoAltBalanceEur"
                      stroke="#10b981"
                      strokeWidth={2.2}
                      fill="url(#lavoroFondoGrad)"
                    />
                    <Area
                      type="monotone"
                      dataKey="aziendaAltBalanceEur"
                      stroke="#f59e0b"
                      strokeWidth={2}
                      fillOpacity={0}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/25 px-3.5 py-2.5 text-xs text-emerald-900 dark:text-emerald-200 flex flex-wrap items-center justify-between gap-2">
                <span>
                  Differenza stimata scegliendo{' '}
                  <strong>{isTeacherPa ? 'Fondo Espero' : 'Fondo Pensione'}</strong> vs{' '}
                  {isTeacherPa ? 'TFS / TFR Statale INPS' : 'lasciare il TFR in Azienda'} a fine carriera:
                </span>
                <span className="font-mono font-bold text-sm">
                  {deltaFondoVsAzienda >= 0 ? '+' : ''}
                  {formatEur(deltaFondoVsAzienda, 0)} di capitale accumulato
                </span>
              </div>
            </div>
          )}
        </section>
      );
    }

    if (id === 'scenari_pensione') {
      return (
        <section
          key={id}
          ref={getSectionRef(id)}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs dark:shadow-none overflow-hidden"
        >
          {renderSectionHeader(id)}
          {!collapsed && (
            <div className="p-4 space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                <div className="lg:col-span-6 h-[270px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={scenarioComparisonChartData}
                      margin={{ top: 10, right: 10, left: 0, bottom: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                      <XAxis
                        dataKey="shortName"
                        interval={0}
                        tick={{ fontSize: 10, fill: '#94a3b8' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: '#94a3b8' }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) => `€${Math.round(Number(v))}`}
                        width={54}
                      />
                      <Tooltip
                        cursor={barTooltipCursor}
                        contentStyle={tooltipContentStyle}
                        labelFormatter={(_lbl, payload) => {
                          const pt = payload?.[0]?.payload as
                            | (typeof scenarioComparisonChartData)[number]
                            | undefined;
                          return pt?.name || String(_lbl || '');
                        }}
                        formatter={(val, name) => [
                          `${formatEur(Number(val), 0)}/mese`,
                          name === 'Stipendio'
                            ? 'Stipendio Netto Stimato'
                            : name === 'InpsNetto'
                              ? 'Pensione INPS Netta'
                              : isTeacherPa
                                ? 'Rendita Extra TFS / Fondo Espero'
                                : 'Rendita Extra TFR / Fondo',
                        ]}
                      />
                      <Legend
                        wrapperStyle={{ fontSize: '11px' }}
                        formatter={(v) =>
                          v === 'Stipendio'
                            ? 'Ultimo Stipendio Netto'
                            : v === 'InpsNetto'
                              ? 'Assegno INPS Netto'
                              : isTeacherPa
                                ? 'Extra da TFS / Fondo Espero'
                                : 'Extra da TFR / Fondo'
                        }
                      />
                      <Bar dataKey="Stipendio" stackId="a" fill="#0ea5e9" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="InpsNetto" stackId="a" fill="#6366f1" />
                      <Bar dataKey="Integrativa" stackId="a" fill="#10b981" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="lg:col-span-6 space-y-2.5">
                  {analytics.scenarios.map((sc) => (
                    <div
                      key={sc.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                          <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                            {sc.label}
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            Anno {sc.year} · {sc.contributiveYears}a contributi
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">{sc.note}</p>
                      </div>
                      <div className="text-left sm:text-right shrink-0">
                        <div className="text-sm font-bold font-mono tabular-nums text-indigo-700 dark:text-indigo-300">
                          {formatEur(sc.monthlyTotalNetEur, 0)}/mese netti
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          Copre {sc.replacementRatePct}% dello stipendio · Salvadanaio {formatEur(sc.inpsMontanteEur, 0)}
                        </div>
                      </div>
                    </div>
                  ))}
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed pt-1">
                    Stima basata sulle regole INPS 2025-2026 (13 mensilità). Per usare le tue cifre
                    reali senza scrivere nulla a mano, carica il PDF di{' '}
                    <strong className="text-slate-700 dark:text-slate-300">
                      Estratto Conto Contributivo INPS / La mia pensione futura
                    </strong>{' '}
                    qui sopra o in Documenti.
                  </p>
                </div>
              </div>
            </div>
          )}
        </section>
      );
    }

    if (id === 'sanita_metasalute') {
      return (
        <section
          id="lavoro-sanita"
          key={id}
          ref={getSectionRef(id)}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs dark:shadow-none overflow-hidden"
        >
          {renderSectionHeader(id)}
          {!collapsed && (
            <div className="p-3.5 sm:p-4">
              <WorkHealthSection
                holder={activeHolder}
                companyName={effectiveProfile.companyName || savedProfile.companyName}
                policy={holderHealthPolicy}
                claims={holderHealthClaims}
                selectedYear={selectedWorkYear}
                cuContributions={healthCuContributions}
                payslipMentionCount={healthPayslipMentionCount}
                readOnly={readOnly}
                onSavePolicy={onSaveHealthPolicy}
                onUpsertClaim={onUpsertHealthClaim}
                onDeleteClaim={onDeleteEntry}
              />
            </div>
          )}
        </section>
      );
    }

    if (id === 'welfare_epassi') {
      return (
        <section
          id="lavoro-welfare"
          key={id}
          ref={getSectionRef(id)}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs dark:shadow-none overflow-hidden"
        >
          {renderSectionHeader(id)}
          {!collapsed && (
            <div className="p-3.5 sm:p-4">
              <WorkWelfareSection
                holder={activeHolder}
                companyName={effectiveProfile.companyName || savedProfile.companyName}
                config={holderWelfareConfig}
                entries={holderWelfareEntries}
                selectedYear={selectedWorkYear}
                readOnly={readOnly}
                onSaveConfig={onSaveWelfareConfig}
                onUpsertEntry={onUpsertWelfareEntry}
                onDeleteEntry={onDeleteWelfareEntry ?? onDeleteEntry}
              />
            </div>
          )}
        </section>
      );
    }

    if (id === 'benefits_sconti') {
      return (
        <section
          id="lavoro-benefits"
          key={id}
          ref={getSectionRef(id)}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs dark:shadow-none overflow-hidden"
        >
          {renderSectionHeader(id)}
          {!collapsed && (
            <div className="p-3.5 sm:p-4">
              <WorkBenefitsSection
                holder={activeHolder}
                companyName={effectiveProfile.companyName || savedProfile.companyName}
                config={holderWelfareConfig}
                readOnly={readOnly}
                onSaveConfig={onSaveWelfareConfig}
              />
            </div>
          )}
        </section>
      );
    }

    // elenco_dati
    return (
      <section
        id="lavoro-elenco-dati"
        key={id}
        ref={getSectionRef(id)}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs dark:shadow-none overflow-hidden"
      >
        {renderSectionHeader(
          id,
          <div className="inline-flex flex-wrap rounded-xl sm:rounded-lg bg-slate-100 dark:bg-slate-800 p-1 sm:p-0.5 text-xs gap-0.5">
            <button
              type="button"
              onClick={() => setDataTab('cedolini')}
              className={`min-h-[38px] sm:min-h-0 px-2.5 py-1.5 sm:py-1 rounded-lg sm:rounded-md font-semibold transition-colors whitespace-nowrap ${
                dataTab === 'cedolini'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Cedolini ({yearFilteredPayslipSeries.length})
            </button>
            <button
              type="button"
              onClick={() => setDataTab('cu_docs')}
              className={`min-h-[38px] sm:min-h-0 px-2.5 py-1.5 sm:py-1 rounded-lg sm:rounded-md font-semibold transition-colors whitespace-nowrap ${
                dataTab === 'cu_docs'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              CU & Documenti ({yearFilteredOfficialCareerDocs.length})
            </button>
            <button
              type="button"
              onClick={() => setDataTab('ral')}
              className={`min-h-[38px] sm:min-h-0 px-2.5 py-1.5 sm:py-1 rounded-lg sm:rounded-md font-semibold transition-colors whitespace-nowrap ${
                dataTab === 'ral'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              RAL ({yearFilteredAnnualSeries.length})
            </button>
          </div>
        )}
        {!collapsed && (
          <div className="p-3.5 sm:p-4 space-y-3">
            {dataTab === 'cedolini' ? (
              holderPayslips.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-5 text-center space-y-2.5">
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Nessuna busta paga salvata in Lavoro per {formatCedolinoHolderLabel(activeHolder)}.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {holderOfficialCareerDocs.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setDataTab('cu_docs')}
                        className="min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-sky-50 dark:bg-sky-500/15 border border-sky-200 dark:border-sky-500/30 text-sky-700 dark:text-sky-300 text-xs font-semibold"
                      >
                        <Eye className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          Vedi i {holderOfficialCareerDocs.length} documenti CU / INPS caricati
                        </span>
                      </button>
                    )}
                    {!readOnly && onUploadOfficialCareerDocument ? (
                      <button
                        type="button"
                        disabled={uploadingOfficialDocs}
                        onClick={triggerOfficialCareerFilePicker}
                        className="min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold"
                      >
                        <FileUp className="w-3.5 h-3.5 shrink-0" />
                        <span>Carica Cedolino / CU PDF</span>
                      </button>
                    ) : (
                      onOpenDocuments && (
                        <button
                          type="button"
                          onClick={onOpenDocuments}
                          className="min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold"
                        >
                          <FileText className="w-3.5 h-3.5 shrink-0" />
                          <span>Carica un cedolino PDF in Documenti</span>
                        </button>
                      )
                    )}
                  </div>
                </div>
              ) : sortedFilteredPayslipSeries.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-5 text-center space-y-2.5">
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Nessuna busta paga trovata per l’anno <strong>{selectedWorkYear}</strong>.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleSelectGlobalWorkYear('all')}
                    className="min-h-[40px] sm:min-h-[34px] inline-flex items-center justify-center gap-1.5 px-4 py-1.5 rounded-xl bg-brand-600 text-white text-xs font-semibold"
                  >
                    Mostra tutti gli anni
                  </button>
                </div>
              ) : (
                <>
                  {/* Cedolini Toolbar: Count + Split Sort Control */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-0.5">
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {sortedFilteredPayslipSeries.length}{' '}
                      {sortedFilteredPayslipSeries.length === 1 ? 'cedolino' : 'cedolini'}
                      {selectedWorkYear !== 'all' ? ` · Anno ${selectedWorkYear}` : ''}
                    </span>
                    <SplitSortControl
                      value={payslipSort.key}
                      direction={payslipSort.dir}
                      options={WORK_PAYSLIP_SORT_OPTIONS}
                      ariaLabel="Ordina cedolini"
                      directionAriaLabel="Inverti ordine cedolini"
                      onChangeKey={(nextKey) => {
                        const opt = WORK_PAYSLIP_SORT_OPTIONS.find((o) => o.key === nextKey);
                        setPayslipSort({ key: nextKey, dir: opt?.defaultDir ?? 'desc' });
                      }}
                      onToggleDirection={() =>
                        setPayslipSort((prev) => ({
                          ...prev,
                          dir: prev.dir === 'asc' ? 'desc' : 'asc',
                        }))
                      }
                    />
                  </div>

                  {/* Mobile Payslip Touch Cards */}
                  <div className="md:hidden space-y-2.5">
                    {sortedFilteredPayslipSeries.map((m) => {
                      const raw = holderPayslips.find((p) => p.id === m.entryId);
                      if (!raw) return null;
                      const itemCount = raw.lineItems?.length || 0;
                      const isTred = m.specialTag === 'Tredicesima' || m.month === 13;
                      const isQuatt = m.specialTag === 'Quattordicesima' || m.month === 14;
                      const isSpecialMensilita = isTred || isQuatt;
                      return (
                        <div
                          key={m.key}
                          role="button"
                          tabIndex={0}
                          onClick={() => openInspectPayslipModal(raw)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              openInspectPayslipModal(raw);
                            }
                          }}
                          className="w-full text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5 space-y-2.5 active:scale-[0.99] transition-transform cursor-pointer"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-bold text-sm text-slate-900 dark:text-slate-100">
                                  {m.label}
                                </span>
                                {isSpecialMensilita && (
                                  <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-300/70 dark:border-amber-500/25">
                                    {isTred ? '13ª Mensilità' : '14ª Mensilità'}
                                  </span>
                                )}
                                {m.parsedFromPdf && (
                                  <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-sky-100 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300">
                                    <Lock className="w-2.5 h-2.5" />
                                    PDF
                                  </span>
                                )}
                                {itemCount > 0 && (
                                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                                    {itemCount} voci
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {(raw.company && !isCorruptedPayslipCompanyLabel(raw.company)
                                  ? raw.company
                                  : undefined) ||
                                  savedProfile.companyName ||
                                  (isTeacherPa
                                    ? 'Ministero Istruzione e Merito (NoiPA)'
                                    : 'Datore di Lavoro')}
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="text-[10px] uppercase tracking-wide text-emerald-700 dark:text-emerald-300 font-semibold">
                                Netto in banca
                              </div>
                              <div className="text-base font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                                {formatEur(raw.netPayEur, 2)}
                              </div>
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-200/70 dark:border-slate-800/80 text-[11px]">
                            <div>
                              <span className="block text-[10px] text-slate-500">Lordo</span>
                              <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                                {raw.grossPayEur !== undefined
                                  ? formatEur(raw.grossPayEur, 2)
                                  : '—'}
                              </span>
                            </div>
                            <div>
                              <span className="block text-[10px] text-slate-500">
                                {isTeacherPa ? 'Accessori / RPD' : 'Buoni Pasto'}
                              </span>
                              <span className="font-mono font-semibold text-orange-600 dark:text-orange-400">
                                {isTeacherPa
                                  ? m.accessoriScuolaEur > 0
                                    ? `+${formatEur(m.accessoriScuolaEur, 0)}`
                                    : m.rpdFixedEur > 0
                                      ? `RPD ${formatEur(m.rpdFixedEur, 0)}`
                                      : '—'
                                  : m.mealVouchersTotalEur > 0
                                    ? `+${formatEur(m.mealVouchersTotalEur, 0)}${
                                        m.mealVouchersCount > 0 ? ` (${m.mealVouchersCount})` : ''
                                      }`
                                    : isSpecialMensilita
                                      ? 'Escl. (13ª)'
                                      : '—'}
                              </span>
                            </div>
                            <div className="text-right">
                              <span className="block text-[10px] text-slate-500">
                                {isTeacherPa ? 'TFS / TFR' : 'TFR mese'}
                              </span>
                              <span className="font-mono font-semibold text-amber-600 dark:text-amber-400">
                                {raw.tfrMonthEur !== undefined
                                  ? `+${formatEur(raw.tfrMonthEur, 2)}`
                                  : '—'}
                              </span>
                            </div>
                          </div>

                          <div
                            className="flex items-center justify-between gap-2 pt-1"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {!readOnly && raw.sourceDocId && cedolinoDocById.get(raw.sourceDocId)?.attachmentKey && (
                              <button
                                type="button"
                                onClick={() => {
                                  triggerHaptic('selection');
                                  setInteractivePayslipEntryId(raw.id);
                                }}
                                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-600/12 dark:bg-brand-400/15 border border-brand-500/35 text-brand-700 dark:text-brand-300 text-xs font-bold px-3 shrink-0"
                              >
                                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                                <span>Sul PDF</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openInspectPayslipModal(raw)}
                              className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-50 dark:bg-sky-500/15 border border-sky-200/80 dark:border-sky-500/25 text-sky-700 dark:text-sky-300 text-xs font-semibold px-3"
                            >
                              <Eye className="w-3.5 h-3.5 shrink-0" />
                              <span>Vedi voci</span>
                            </button>
                            {!readOnly && !raw.parsedFromPdf && (
                              <button
                                type="button"
                                onClick={() => openEditPayslipModal(raw)}
                                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                                title="Modifica busta paga manuale"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                            )}
                            {!readOnly && (
                              <button
                                type="button"
                                onClick={() => {
                                  triggerHaptic('warning');
                                  setAlsoDeleteSourceDoc(Boolean(raw.sourceDocId));
                                  setPendingDeleteId({
                                    id: raw.id,
                                    label: m.label,
                                    sourceDocId: raw.sourceDocId,
                                  });
                                }}
                                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-rose-200/80 dark:border-rose-500/30 text-rose-600 dark:text-rose-400"
                                title="Elimina record cedolino"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop Payslips Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
                          <th className="text-left py-2 pr-3">
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic('selection');
                                setPayslipSort((prev) =>
                                  prev.key === 'period'
                                    ? { key: 'period', dir: prev.dir === 'asc' ? 'desc' : 'asc' }
                                    : { key: 'period', dir: 'desc' }
                                );
                              }}
                              className={`inline-flex items-center gap-1 uppercase hover:text-slate-900 dark:hover:text-slate-100 ${
                                payslipSort.key === 'period'
                                  ? 'text-brand-600 dark:text-brand-400 font-bold'
                                  : ''
                              }`}
                            >
                              <span>Periodo</span>
                              {payslipSort.key === 'period' &&
                                (payslipSort.dir === 'asc' ? (
                                  <ArrowUp className="w-3 h-3" />
                                ) : (
                                  <ArrowDown className="w-3 h-3" />
                                ))}
                            </button>
                          </th>
                          <th className="text-left py-2 px-2">
                            {isTeacherPa ? 'Ente / Scuola' : 'Azienda'}
                          </th>
                          <th className="text-right py-2 px-2">
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic('selection');
                                setPayslipSort((prev) =>
                                  prev.key === 'net_pay'
                                    ? { key: 'net_pay', dir: prev.dir === 'asc' ? 'desc' : 'asc' }
                                    : { key: 'net_pay', dir: 'desc' }
                                );
                              }}
                              className={`inline-flex items-center justify-end gap-1 uppercase hover:text-slate-900 dark:hover:text-slate-100 ml-auto ${
                                payslipSort.key === 'net_pay'
                                  ? 'text-brand-600 dark:text-brand-400 font-bold'
                                  : ''
                              }`}
                            >
                              <span>Netto</span>
                              {payslipSort.key === 'net_pay' &&
                                (payslipSort.dir === 'asc' ? (
                                  <ArrowUp className="w-3 h-3" />
                                ) : (
                                  <ArrowDown className="w-3 h-3" />
                                ))}
                            </button>
                          </th>
                          <th className="text-right py-2 px-2">
                            {isTeacherPa ? 'Accessori / RPD' : 'Buoni Pasto'}
                          </th>
                          <th className="text-right py-2 px-2">Lordo</th>
                          <th className="text-right py-2 px-2">IRPEF</th>
                          <th className="text-right py-2 px-2">
                            {isTeacherPa ? 'INPS / Ex-INPDAP' : 'INPS'}
                          </th>
                          <th className="text-right py-2 px-2">
                            {isTeacherPa ? 'TFS / TFR' : 'TFR'}
                          </th>
                          <th className="text-right py-2 pl-2">Azioni</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                        {sortedFilteredPayslipSeries.map((m) => {
                          const raw = holderPayslips.find((p) => p.id === m.entryId);
                          if (!raw) return null;
                          const itemCount = raw.lineItems?.length || 0;
                          const isTred = m.specialTag === 'Tredicesima' || m.month === 13;
                          const isQuatt = m.specialTag === 'Quattordicesima' || m.month === 14;
                          const isSpecialMensilita = isTred || isQuatt;
                          return (
                            <tr
                              key={m.key}
                              onClick={() => openInspectPayslipModal(raw)}
                              className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 cursor-pointer"
                            >
                              <td className="py-2 pr-3 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                                <div className="flex items-center gap-1.5">
                                  <span>{m.label}</span>
                                  {isSpecialMensilita && (
                                    <span className="inline-flex items-center text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-300/70 dark:border-amber-500/25">
                                      {isTred ? '13ª' : '14ª'}
                                    </span>
                                  )}
                                  {m.parsedFromPdf && (
                                    <span
                                      title="Estratto dal Cedolino PDF · Dato certificato non modificabile"
                                      className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300"
                                    >
                                      <Lock className="w-2.5 h-2.5" />
                                      PDF
                                    </span>
                                  )}
                                  {itemCount > 0 && (
                                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                      {itemCount} voci
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-2 px-2 text-slate-600 dark:text-slate-400 truncate max-w-[160px]">
                                {(raw.company && !isCorruptedPayslipCompanyLabel(raw.company)
                                  ? raw.company
                                  : undefined) ||
                                  savedProfile.companyName ||
                                  '—'}
                              </td>
                              <td className="py-2 px-2 text-right font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                                {formatEur(raw.netPayEur, 2)}
                              </td>
                              <td className="py-2 px-2 text-right font-mono tabular-nums text-orange-600 dark:text-orange-400">
                                {isTeacherPa
                                  ? m.accessoriScuolaEur > 0
                                    ? `+${formatEur(m.accessoriScuolaEur, 0)}`
                                    : m.rpdFixedEur > 0
                                      ? `RPD ${formatEur(m.rpdFixedEur, 0)}`
                                      : '—'
                                  : m.mealVouchersTotalEur > 0
                                    ? `${formatEur(m.mealVouchersTotalEur, 0)}${
                                        m.mealVouchersCount > 0 ? ` (${m.mealVouchersCount})` : ''
                                      }`
                                    : isSpecialMensilita
                                      ? 'Escl.'
                                      : '—'}
                              </td>
                              <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                                {raw.grossPayEur !== undefined ? formatEur(raw.grossPayEur, 2) : '—'}
                              </td>
                              <td className="py-2 px-2 text-right font-mono tabular-nums text-rose-600 dark:text-rose-400">
                                {raw.irpefPaidEur !== undefined ? formatEur(raw.irpefPaidEur, 2) : '—'}
                              </td>
                              <td className="py-2 px-2 text-right font-mono tabular-nums text-sky-600 dark:text-sky-400">
                                {raw.inpsWorkerEur !== undefined
                                  ? formatEur(raw.inpsWorkerEur, 2)
                                  : '—'}
                              </td>
                              <td className="py-2 px-2 text-right font-mono tabular-nums text-amber-600 dark:text-amber-400">
                                {raw.tfrMonthEur !== undefined ? formatEur(raw.tfrMonthEur, 2) : '—'}
                              </td>
                              <td
                                className="py-2 pl-2 text-right whitespace-nowrap"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {!readOnly && raw.sourceDocId && cedolinoDocById.get(raw.sourceDocId)?.attachmentKey && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      triggerHaptic('selection');
                                      setInteractivePayslipEntryId(raw.id);
                                    }}
                                    className="inline-flex items-center gap-1 px-2 py-1 mr-1 rounded-lg bg-brand-600/10 dark:bg-brand-400/15 text-brand-700 dark:text-brand-300 hover:bg-brand-600/18 text-[11px] font-semibold"
                                    title="Apri cedolino PDF con spiegazione interattiva delle voci"
                                  >
                                    <Sparkles className="w-3 h-3" />
                                    <span>Sul PDF</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => openInspectPayslipModal(raw)}
                                  className="p-1.5 rounded-lg text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-500/10"
                                  title="Ispeziona tutte le voci del cedolino"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                                {!readOnly && !raw.parsedFromPdf && (
                                  <button
                                    type="button"
                                    onClick={() => openEditPayslipModal(raw)}
                                    className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                                    title="Modifica busta paga manuale"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {!readOnly && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setAlsoDeleteSourceDoc(Boolean(raw.sourceDocId));
                                      setPendingDeleteId({
                                        id: raw.id,
                                        label: m.label,
                                        sourceDocId: raw.sourceDocId,
                                      });
                                    }}
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                                    title="Elimina record cedolino"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )
            ) : dataTab === 'cu_docs' ? (
              yearFilteredOfficialCareerDocs.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-5 text-center space-y-2.5">
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {holderOfficialCareerDocs.length > 0 && selectedWorkYear !== 'all'
                      ? `Nessun documento CU / INPS / Fondo trovato per l’anno ${selectedWorkYear}.`
                      : `Nessuna Certificazione Unica (CU/CUD), Estratto Conto INPS o Prospetto Fondo caricato per ${formatCedolinoHolderLabel(activeHolder)}.`}
                  </p>
                  {holderOfficialCareerDocs.length > 0 && selectedWorkYear !== 'all' ? (
                    <button
                      type="button"
                      onClick={() => handleSelectGlobalWorkYear('all')}
                      className="min-h-[40px] sm:min-h-[34px] inline-flex items-center justify-center gap-1.5 px-4 py-1.5 rounded-xl bg-brand-600 text-white text-xs font-semibold"
                    >
                      Mostra tutti gli anni
                    </button>
                  ) : !readOnly && onUploadOfficialCareerDocument ? (
                    <button
                      type="button"
                      disabled={uploadingOfficialDocs}
                      onClick={triggerOfficialCareerFilePicker}
                      className="min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold"
                    >
                      <FileUp className="w-3.5 h-3.5 shrink-0" />
                      <span>Carica PDF (CU / CUD / INPS / Fondo)</span>
                    </button>
                  ) : (
                    onOpenDocuments && (
                      <button
                        type="button"
                        onClick={onOpenDocuments}
                        className="min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold"
                      >
                        <FileText className="w-3.5 h-3.5 shrink-0" />
                        <span>Vai in Documenti</span>
                      </button>
                    )
                  )}
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-0.5">
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {yearFilteredOfficialCareerDocs.length}{' '}
                      {yearFilteredOfficialCareerDocs.length === 1 ? 'documento' : 'documenti'}
                      {selectedWorkYear !== 'all' ? ` · Anno ${selectedWorkYear}` : ''}
                    </span>
                    <SplitSortControl
                      value={payslipSort.key}
                      direction={payslipSort.dir}
                      options={WORK_PAYSLIP_SORT_OPTIONS}
                      ariaLabel="Ordina CU e documenti"
                      directionAriaLabel="Inverti ordine CU e documenti"
                      onChangeKey={(nextKey) => {
                        const opt = WORK_PAYSLIP_SORT_OPTIONS.find((o) => o.key === nextKey);
                        setPayslipSort({ key: nextKey, dir: opt?.defaultDir ?? 'desc' });
                      }}
                      onToggleDirection={() =>
                        setPayslipSort((prev) => ({
                          ...prev,
                          dir: prev.dir === 'asc' ? 'desc' : 'asc',
                        }))
                      }
                    />
                  </div>
                  {yearFilteredOfficialCareerDocs.map((doc) => {
                    const kind = getOfficialCareerDocKind(doc);
                    const isCu = kind === 'cu_cud';
                    const isInps = kind === 'inps_estratto';
                    const linkedRal = isCu ? findCuRalForDoc(doc) : null;
                    const cuTotalTax = linkedRal
                      ? (linkedRal.irpefPaidEur ?? 0) +
                        (linkedRal.regionalSurtaxEur ?? 0) +
                        (linkedRal.municipalSurtaxEur ?? 0)
                      : 0;
                    const cuTotalTfr = linkedRal
                      ? (linkedRal.tfrAccruedAziendaEur ?? 0) +
                        (linkedRal.tfrAccruedFondoEur ?? 0)
                      : 0;
                    const kindLabel = isCu
                      ? 'Certificazione Unica (CU/CUD)'
                      : isInps
                        ? 'Estratto Conto INPS'
                        : 'Fondo Pensione';
                    const badgeClass = isCu
                      ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-200/80 dark:border-amber-500/30'
                      : isInps
                        ? 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-800 dark:text-indigo-300 border-indigo-200/80 dark:border-indigo-500/30'
                        : 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-500/30';

                    return (
                      <div
                        key={doc.id}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5 space-y-2.5"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded border ${badgeClass}`}
                              >
                                <CheckCircle2 className="w-2.5 h-2.5 shrink-0" />
                                {kindLabel}
                              </span>
                              {linkedRal && (
                                <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-800 dark:text-slate-200">
                                  Redditi {linkedRal.year}
                                </span>
                              )}
                              {doc.attachmentKey && (
                                <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-sky-100 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300">
                                  <Lock className="w-2.5 h-2.5" />
                                  PDF
                                </span>
                              )}
                            </div>
                            <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                              {doc.title}
                            </h4>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {[
                                linkedRal?.company || doc.provider,
                                doc.issueDate ? `Data ${doc.issueDate}` : undefined,
                                linkedRal?.workedDays ? `${linkedRal.workedDays} gg lavorati` : undefined,
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </div>
                          </div>

                          {isCu && linkedRal && (
                            <div className="sm:text-right shrink-0">
                              <div className="text-[10px] uppercase tracking-wide text-emerald-700 dark:text-emerald-300 font-semibold">
                                Netto Annuo CU
                              </div>
                              <div className="text-base font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                                {linkedRal.netAnnualEur !== undefined
                                  ? formatEur(linkedRal.netAnnualEur, 2)
                                  : formatEur(linkedRal.ralEur, 0)}
                              </div>
                            </div>
                          )}
                        </div>

                        {isCu && linkedRal ? (
                          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                            <span className="px-2 py-0.5 rounded bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-300 font-semibold">
                              RAL {formatEur(linkedRal.ralEur, 0)}
                            </span>
                            {linkedRal.taxableIrpefEur !== undefined && (
                              <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
                                Imp. IRPEF {formatEur(linkedRal.taxableIrpefEur, 2)}
                              </span>
                            )}
                            {cuTotalTax > 0 && (
                              <span className="px-2 py-0.5 rounded bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300">
                                IRPEF+Addiz. {formatEur(cuTotalTax, 2)}
                              </span>
                            )}
                            {linkedRal.inpsWorkerEur !== undefined && linkedRal.inpsWorkerEur > 0 && (
                              <span className="px-2 py-0.5 rounded bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300">
                                INPS {formatEur(linkedRal.inpsWorkerEur, 2)}
                              </span>
                            )}
                            {cuTotalTfr > 0 && (
                              <span className="px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300">
                                TFR {formatEur(cuTotalTfr, 2)}
                              </span>
                            )}
                            {linkedRal.irpefDeductionsEur !== undefined &&
                              linkedRal.irpefDeductionsEur > 0 && (
                                <span className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                                  Detrazioni {formatEur(linkedRal.irpefDeductionsEur, 2)}
                                </span>
                              )}
                          </div>
                        ) : (
                          doc.notes && (
                            <p className="text-[11px] font-mono text-slate-600 dark:text-slate-300 bg-white/80 dark:bg-slate-900/70 rounded-lg px-2.5 py-1.5 border border-slate-200/70 dark:border-slate-800">
                              {doc.notes}
                            </p>
                          )
                        )}

                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          {isCu && !readOnly && doc.attachmentKey && (
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic('selection');
                                setInteractiveCuDocId(doc.id);
                              }}
                              className="min-h-[42px] sm:min-h-[34px] inline-flex items-center justify-center gap-1.5 rounded-xl sm:rounded-lg bg-brand-600/12 dark:bg-brand-400/15 border border-brand-500/35 text-brand-700 dark:text-brand-300 text-xs font-bold px-3"
                            >
                              <Sparkles className="w-3.5 h-3.5 shrink-0" />
                              <span>Sul PDF</span>
                            </button>
                          )}
                          {isCu && (
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic('selection');
                                setInspectingCuDocId(doc.id);
                              }}
                              className="flex-1 sm:flex-none min-h-[42px] sm:min-h-[34px] inline-flex items-center justify-center gap-1.5 rounded-xl sm:rounded-lg bg-sky-50 dark:bg-sky-500/15 border border-sky-200/80 dark:border-sky-500/25 text-sky-700 dark:text-sky-300 text-xs font-semibold px-3"
                            >
                              <Eye className="w-3.5 h-3.5 shrink-0" />
                              <span>Vedi voci</span>
                            </button>
                          )}
                          {onOpenDocuments && (
                            <button
                              type="button"
                              onClick={onOpenDocuments}
                              className="min-h-[42px] sm:min-h-[34px] inline-flex items-center justify-center gap-1.5 rounded-xl sm:rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-semibold px-3"
                            >
                              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                              <span>Documenti</span>
                            </button>
                          )}
                          {!readOnly && onDeleteSourceDocument && (
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic('warning');
                                setPendingDeleteId({
                                  id: doc.id,
                                  label: doc.title,
                                  sourceDocId: doc.id,
                                  deleteType: 'official_doc',
                                });
                              }}
                              className="min-h-[42px] min-w-[42px] sm:min-h-[34px] sm:min-w-[34px] inline-flex items-center justify-center rounded-xl sm:rounded-lg border border-rose-200/80 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 ml-auto"
                              title="Elimina documento da Lavoro e da Documenti"
                            >
                              <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            ) : yearFilteredAnnualSeries.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-5 text-center space-y-2.5">
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {analytics.annualSeries.length > 0 && selectedWorkYear !== 'all'
                    ? `Nessun dato RAL trovato per l’anno ${selectedWorkYear}.`
                    : 'Nessun anno di RAL ancora calcolato. Carica i tuoi cedolini PDF, una Certificazione Unica (CU) o l’Estratto Conto INPS: la RAL annua viene ricavata in automatico senza inserimenti manuali.'}
                </p>
                {analytics.annualSeries.length > 0 && selectedWorkYear !== 'all' ? (
                  <button
                    type="button"
                    onClick={() => handleSelectGlobalWorkYear('all')}
                    className="min-h-[40px] sm:min-h-[34px] inline-flex items-center justify-center gap-1.5 px-4 py-1.5 rounded-xl bg-brand-600 text-white text-xs font-semibold"
                  >
                    Mostra tutti gli anni
                  </button>
                ) : (
                  !readOnly &&
                  onUploadOfficialCareerDocument && (
                    <button
                      type="button"
                      disabled={uploadingOfficialDocs}
                      onClick={triggerOfficialCareerFilePicker}
                      className="min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold"
                    >
                      <FileUp className="w-3.5 h-3.5 shrink-0" />
                      <span>Carica PDF (Cedolino / CU / INPS)</span>
                    </button>
                  )
                )}
              </div>
            ) : (
              <div className="space-y-2">
                {[...yearFilteredAnnualSeries]
                  .sort((a, b) => b.year - a.year)
                  .map((row) => {
                    const sourceBadge =
                      row.ralSource === 'cu_cud'
                        ? 'Da CU / CUD'
                        : row.ralSource === 'inps_estratto'
                          ? 'Da Estratto INPS'
                          : row.ralSource === 'cedolino_ytd'
                            ? 'Da Cedolino YTD'
                            : row.ralSource === 'cedolino_contratto'
                              ? 'Da Contratto Cedolino'
                              : row.ralSource === 'cedolino_stimato'
                                ? 'Calcolata da Cedolini'
                                : 'Storico precedente';
                    const isDeletableManual = savedProfile.ralHistory.some(
                      (r) => r.year === row.year
                    );
                    return (
                      <div
                        key={row.year}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="font-mono font-bold text-sm text-slate-900 dark:text-slate-100">
                              {row.year}
                            </span>
                            <span className="font-mono font-semibold text-sm text-sky-700 dark:text-sky-300">
                              {formatEur(row.ralEur, 0)} RAL
                            </span>
                            {row.netAnnualEur > 0 && (
                              <span className="font-mono text-xs text-emerald-700 dark:text-emerald-300">
                                · {formatEur(row.netAnnualEur, 0)}{' '}
                                {row.netSource === 'cu_cud'
                                  ? 'netti da CU'
                                  : row.payslipCount > 0
                                    ? 'netti da cedolini'
                                    : 'netti stimati'}
                              </span>
                            )}
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              {sourceBadge}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {[
                              row.company,
                              row.level,
                              row.workedDays ? `${row.workedDays} gg lavorati` : undefined,
                              row.payslipCount > 0 ? `${row.payslipCount} cedolini` : undefined,
                            ]
                              .filter(Boolean)
                              .join(' · ') || 'Calcolata automaticamente dai documenti'}
                          </div>
                          {row.ralSource === 'cu_cud' &&
                            (row.taxableIrpefEur ||
                              row.tfrAccruedAziendaEur ||
                              row.healthFundEur ||
                              row.welfareBenefitEur) && (
                              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] font-mono text-slate-600 dark:text-slate-300">
                                {typeof row.taxableIrpefEur === 'number' && (
                                  <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                                    Imp. IRPEF {formatEur(row.taxableIrpefEur, 2)}
                                  </span>
                                )}
                                {row.totalInpsWorkerEur > 0 && (
                                  <span className="px-1.5 py-0.5 rounded bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300">
                                    INPS {formatEur(row.totalInpsWorkerEur, 2)}
                                  </span>
                                )}
                                {row.totalIrpefEur > 0 && (
                                  <span className="px-1.5 py-0.5 rounded bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300">
                                    IRPEF+Addiz. {formatEur(row.totalIrpefEur, 2)}
                                  </span>
                                )}
                                {typeof row.tfrAccruedAziendaEur === 'number' &&
                                  row.tfrAccruedAziendaEur > 0 && (
                                    <span className="px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300">
                                      TFR azienda {formatEur(row.tfrAccruedAziendaEur, 2)}
                                    </span>
                                  )}
                                {typeof row.healthFundEur === 'number' && row.healthFundEur > 0 && (
                                  <span className="px-1.5 py-0.5 rounded bg-teal-50 dark:bg-teal-500/15 text-teal-700 dark:text-teal-300">
                                    Cassa san. {formatEur(row.healthFundEur, 0)}
                                  </span>
                                )}
                                {typeof row.welfareBenefitEur === 'number' &&
                                  row.welfareBenefitEur > 0 && (
                                    <span className="px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                                      Benefit {formatEur(row.welfareBenefitEur, 0)}
                                    </span>
                                  )}
                              </div>
                            )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {row.ralSource === 'cu_cud' && (() => {
                            const matchedRalItem = savedProfile.ralHistory.find(
                              (r) => r.year === row.year && isRalItemFromCu(r)
                            );
                            const cuDoc =
                              (matchedRalItem?.sourceDocId
                                ? officialDocById.get(matchedRalItem.sourceDocId)
                                : undefined) ||
                              holderOfficialCareerDocs.find(
                                (d) =>
                                  getOfficialCareerDocKind(d) === 'cu_cud' &&
                                  (d.title.includes(String(row.year)) ||
                                    d.title.includes(String(row.year + 1)))
                              );
                            if (!cuDoc) return null;
                            return (
                              <>
                                {!readOnly && cuDoc.attachmentKey && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      triggerHaptic('selection');
                                      setInteractiveCuDocId(cuDoc.id);
                                    }}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-brand-600/10 dark:bg-brand-400/15 text-brand-700 dark:text-brand-300 hover:bg-brand-600/20 text-[11px] font-semibold"
                                    title="Spiega voci della CU direttamente sul PDF"
                                  >
                                    <Sparkles className="w-3 h-3" />
                                    <span className="hidden sm:inline">Sul PDF</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setInspectingCuDocId(cuDoc.id)}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-500/25 text-[11px] font-semibold"
                                  title="Vedi tutte le voci spiegate della CU"
                                >
                                  <Eye className="w-3 h-3" />
                                  <span className="hidden sm:inline">Vedi voci</span>
                                </button>
                              </>
                            );
                          })()}
                          {!readOnly && isDeletableManual && (
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic('warning');
                                setPendingDeleteRalYear(row.year);
                              }}
                              className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 inline-flex items-center justify-center p-2 sm:p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                              title="Rimuovi voce anno RAL"
                            >
                              <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        )}
      </section>
    );
  };

  return (
    <div className="space-y-4 sm:space-y-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-0">
      <input
        ref={officialUploadInputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        className="hidden"
        onChange={handleOfficialFileInputChange}
      />

      <WorkCareerMobileView
        activeHolder={activeHolder}
        onChangeActiveHolder={setActiveHolder}
        savedProfile={savedProfile}
        effectiveProfile={effectiveProfile}
        isTeacherPa={isTeacherPa}
        readOnly={readOnly}
        onSignIn={onSignIn}
        analytics={analytics}
        availableWorkYears={availableWorkYears}
        selectedWorkYear={selectedWorkYear}
        onSelectWorkYear={handleSelectGlobalWorkYear}
        scopedYearKpis={scopedYearKpis}
        netGrowthMode={netGrowthMode}
        onChangeNetGrowthMode={setNetGrowthMode}
        netTrendExcludeSpecial={netTrendExcludeSpecial}
        onToggleNetTrendExcludeSpecial={() => setNetTrendExcludeSpecial((v) => !v)}
        netGrowthAnalytics={netGrowthAnalytics}
        filteredMonthlySeries={filteredMonthlySeries}
        filteredTicketSeries={filteredTicketSeries}
        hasAnyTicketData={hasAnyTicketData}
        ticketDisplayStats={ticketDisplayStats}
        yearFilteredAnnualSeries={yearFilteredAnnualSeries}
        yearFilteredPayslipSeries={yearFilteredPayslipSeries}
        sortedFilteredPayslipSeries={sortedFilteredPayslipSeries}
        payslipBySourceDocId={payslipBySourceDocId}
        yearFilteredOfficialCareerDocs={yearFilteredOfficialCareerDocs}
        cuAnnualYears={cuAnnualYears}
        selectedBreakdownPeriod={selectedBreakdownPeriod}
        onChangeBreakdownPeriod={setSelectedBreakdownPeriod}
        breakdownMetrics={breakdownMetrics}
        breakdownPieData={breakdownPieData}
        scenarioComparisonChartData={scenarioComparisonChartData}
        payslips={payslips}
        cedolinoDocById={cedolinoDocById}
        officialDocById={officialDocById}
        holderOfficialCareerDocs={holderOfficialCareerDocs}
        isRalItemFromCu={isRalItemFromCu}
        payslipSort={payslipSort}
        payslipSortOptions={WORK_PAYSLIP_SORT_OPTIONS}
        onChangePayslipSort={setPayslipSort}
        dataTab={dataTab}
        onChangeDataTab={setDataTab}
        whatIfSalaryGrowth={whatIfSalaryGrowth}
        onChangeWhatIfSalaryGrowth={setWhatIfSalaryGrowth}
        whatIfFundYield={whatIfFundYield}
        onChangeWhatIfFundYield={setWhatIfFundYield}
        whatIfExtraPct={whatIfExtraPct}
        onChangeWhatIfExtraPct={setWhatIfExtraPct}
        whatIfTargetAge={whatIfTargetAge}
        onChangeWhatIfTargetAge={setWhatIfTargetAge}
        whatIfTfrMode={whatIfTfrMode}
        onChangeWhatIfTfrMode={setWhatIfTfrMode}
        hasWhatIfChanges={hasWhatIfChanges}
        savingWhatIf={savingWhatIf}
        onResetWhatIf={() => {
          setWhatIfSalaryGrowth(null);
          setWhatIfFundYield(null);
          setWhatIfExtraPct(null);
          setWhatIfTargetAge(null);
          setWhatIfTfrMode(null);
        }}
        onSaveWhatIfToProfile={handleSaveWhatIfToProfile}
        uploadingOfficialDocs={uploadingOfficialDocs}
        onTriggerOfficialUpload={triggerOfficialCareerFilePicker}
        notice={notice}
        onDismissNotice={() => setNotice(null)}
        onOpenGlossary={() => {
          setGlossaryCategory('all');
          setShowGlossaryModal(true);
        }}
        onOpenProfileSettings={openProfileSettings}
        onInspectPayslip={openInspectPayslipModal}
        onEditPayslip={openEditPayslipModal}
        onOpenInteractivePayslip={(entryId) => setInteractivePayslipEntryId(entryId)}
        onInspectCuDoc={(docId) => setInspectingCuDocId(docId)}
        onOpenInteractiveCuDoc={(docId) => setInteractiveCuDocId(docId)}
        onRequestDeletePayslip={(params) => {
          setAlsoDeleteSourceDoc(Boolean(params.sourceDocId));
          setPendingDeleteId(params);
        }}
        onRequestDeleteRalYear={(yr) => setPendingDeleteRalYear(yr)}
        onOpenDocuments={onOpenDocuments}
        showHealthSection={showHealthSection}
        healthPolicy={holderHealthPolicy}
        healthClaims={holderHealthClaims}
        healthCuContributions={healthCuContributions}
        healthPayslipMentionCount={healthPayslipMentionCount}
        onSaveHealthPolicy={onSaveHealthPolicy}
        onUpsertHealthClaim={onUpsertHealthClaim}
        onDeleteHealthClaim={onDeleteEntry}
        showWelfareSection={showWelfareSection}
        showBenefitsSection={showBenefitsSection}
        welfareConfig={holderWelfareConfig}
        welfareEntries={holderWelfareEntries}
        onSaveWelfareConfig={onSaveWelfareConfig}
        onUpsertWelfareEntry={onUpsertWelfareEntry}
        onDeleteWelfareEntry={onDeleteWelfareEntry ?? onDeleteEntry}
      />

      <div className="hidden md:block space-y-5">
      <AccessUnlockBanner
        isSignedIn={!readOnly}
        onSignIn={onSignIn}
        pageName="Lavoro"
        unlockedFeatures={[
          'Lettura automatica dai cedolini PDF criptati nel Vault',
          isTeacherPa
            ? 'Storico RAL/CU NoiPA, Accessori Scuola, TFS e simulatore pensione'
            : 'Storico RAL/CUD, Ticket Buoni Pasto e simulatore pensione',
        ]}
      />
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="space-y-2 sm:space-y-1.5">
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5">
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              {isTeacherPa ? (
                <GraduationCap className="w-5 h-5 text-teal-600 dark:text-teal-400 shrink-0" />
              ) : (
                <Briefcase className="w-5 h-5 text-brand-600 dark:text-brand-400 shrink-0" />
              )}
              <span>
                {isTeacherPa ? 'Scuola, Stipendio & Carriera' : 'Lavoro, Stipendio & Ticket'}
              </span>
            </h1>
            <div className="w-full sm:w-auto grid grid-cols-2 sm:inline-flex rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-1 text-xs select-none">
              {(['maurizio', 'roberta'] as WorkHolderId[]).map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => {
                    if (activeHolder !== h) {
                      triggerHaptic('selection');
                      setActiveHolder(h);
                    }
                  }}
                  className={`min-h-[42px] sm:min-h-0 px-3 py-1.5 sm:py-1 rounded-lg font-semibold transition-colors ${
                    activeHolder === h
                      ? 'bg-brand-600 text-white dark:bg-brand-500 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {formatCedolinoHolderLabel(h)}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <span>
              {[
                savedProfile.companyName ||
                  (isTeacherPa ? 'Ministero Istruzione e Merito (NoiPA)' : 'Profilo carriera'),
                savedProfile.ccnlName ? `Contratto ${savedProfile.ccnlName}` : '',
                savedProfile.currentLevel
                  ? `${isTeacherPa ? 'Ruolo' : 'Liv.'} ${savedProfile.currentLevel}`
                  : '',
                `${analytics.currentAge} anni · Dal ${savedProfile.workStartYear}`,
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              {activeProfileLocks.contractType && <Lock className="w-2.5 h-2.5 text-sky-500" />}
              {formatContractTypeLabel(savedProfile.contractType)}
            </span>
            {analytics.latestPartTimePct && analytics.latestPartTimePct < 100 && (
              <span className="inline-flex items-center text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300">
                Part-Time {analytics.latestPartTimePct}%
              </span>
            )}
            <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="w-2.5 h-2.5" />
              Sync auto PDF attiva
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
          {!readOnly && (
            <button
              type="button"
              disabled={uploadingOfficialDocs}
              onClick={() => {
                triggerHaptic('selection');
                triggerOfficialCareerFilePicker();
              }}
              className="col-span-2 sm:col-span-1 sm:order-2 min-h-[46px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 text-xs font-semibold rounded-xl sm:rounded-lg bg-brand-600 hover:bg-brand-500 text-white shadow-xs transition-colors sm:whitespace-nowrap text-center disabled:opacity-60"
            >
              {uploadingOfficialDocs ? (
                <Loader2 className="w-4 h-4 sm:w-3.5 sm:h-3.5 animate-spin shrink-0" />
              ) : (
                <FileUp className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
              )}
              <span>Carica PDF (Cedolini / INPS / CU)</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              setGlossaryCategory('all');
              setShowGlossaryModal(true);
            }}
            className={`${
              readOnly ? 'col-span-2 sm:col-span-1' : 'sm:order-1'
            } min-w-0 min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs font-semibold rounded-xl sm:rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors sm:whitespace-nowrap text-center`}
          >
            <BookOpen className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="sm:hidden">Guida voci</span>
            <span className="hidden sm:inline">Guida Facile Voci</span>
          </button>

          {!readOnly && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                openProfileSettings();
              }}
              className="sm:order-3 min-w-0 min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs font-semibold rounded-xl sm:rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors sm:whitespace-nowrap text-center"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span className="sm:hidden">Profilo</span>
              <span className="hidden sm:inline">Profilo &amp; Pensione</span>
            </button>
          )}
        </div>
      </div>

      {/* Global Page-Wide Year Filter Bar */}
      {availableWorkYears.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 shadow-xs dark:shadow-none">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 shrink-0 pr-1">
            <Calendar className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
            <span>Anno:</span>
          </div>
          <div className="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            <button
              type="button"
              onClick={() => handleSelectGlobalWorkYear('all')}
              className={`min-h-[38px] sm:min-h-[32px] px-3 py-1 rounded-xl sm:rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                selectedWorkYear === 'all'
                  ? 'bg-brand-600 text-white dark:bg-brand-500 shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700'
              }`}
            >
              Tutti gli anni
            </button>
            {availableWorkYears.map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => handleSelectGlobalWorkYear(yr)}
                className={`min-h-[38px] sm:min-h-[32px] px-3 py-1 rounded-xl sm:rounded-lg text-xs font-mono font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  selectedWorkYear === yr
                    ? 'bg-brand-600 text-white dark:bg-brand-500 shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700'
                }`}
              >
                {yr}
              </button>
            ))}
          </div>
          {selectedWorkYear !== 'all' && (
            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded-lg bg-brand-50 dark:bg-brand-500/15 text-brand-700 dark:text-brand-300 shrink-0">
              Filtro pagina attivo: {selectedWorkYear}
            </span>
          )}
        </div>
      )}

      {/* Feedback Notice */}
      {notice && (
        <div
          className={`rounded-xl border px-3.5 py-2.5 text-xs flex items-center justify-between gap-2 ${
            notice.tone === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-200'
              : notice.tone === 'warn'
                ? 'bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-200'
                : 'bg-sky-50 dark:bg-sky-500/10 border-sky-200 dark:border-sky-500/30 text-sky-800 dark:text-sky-200'
          }`}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            aria-label="Chiudi avviso"
            onClick={() => setNotice(null)}
            className="min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 -mr-1.5 sm:mr-0 inline-flex items-center justify-center p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
          >
            <X className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </button>
        </div>
      )}

      {/* Ordered Collapsible Sections */}
      <div className="space-y-4">
        {visibleSectionOrder.map((secId) => renderSection(secId))}
      </div>

      {onOpenDocuments && holderCedolinoDocs.length === 0 && (
        <div className="text-center pt-1">
          <button
            type="button"
            onClick={onOpenDocuments}
            className="text-xs text-slate-500 hover:text-brand-600 dark:text-slate-400 dark:hover:text-brand-400 underline underline-offset-4"
          >
            Carica i tuoi cedolini PDF nella sezione Documenti per analizzarli in automatico
          </button>
        </div>
      )}

      <SectionDragOverlay
        dragState={dragState}
        visibleIds={visibleSectionOrder}
        sectionMetaMap={sectionMetaMap}
        initialIndex={dragInitialIndexRef.current}
        slotPitch={dragSlotPitch}
        getDragSlotRef={getDragSlotRef}
      />
      </div>

      {/* Modal: Edit Legacy Manual Payslip (only if already saved without PDF) */}
      {showPayslipModal && editingPayslipId && (
        <SwipeableSheet
          onDismiss={() => {
            if (!savingPayslip) setShowPayslipModal(false);
          }}
          disabled={savingPayslip}
          mobileBreakpoint="sm"
          portal
          asForm
          onSubmit={handleSubmitPayslip}
          backdropClassName="fixed inset-0 z-[85] flex items-end sm:items-center justify-center p-0 sm:p-4 safe-sheet-backdrop bg-stone-950/60 backdrop-blur-xs"
          sheetClassName="w-full sm:max-w-lg max-h-[min(92dvh,100%)] flex flex-col rounded-t-3xl sm:rounded-2xl border-t sm:border border-stone-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card shadow-2xl overflow-hidden"
        >
          <div className="sm:hidden pt-2.5 pb-0.5 flex justify-center shrink-0">
            <div className="w-10 h-1.5 rounded-full bg-stone-300 dark:bg-spesa-border-strong" />
          </div>
          <div className="px-4 sm:px-5 py-3.5 border-b border-stone-200 dark:border-spesa-border flex items-center justify-between shrink-0">
              <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                {editingPayslipId ? 'Modifica Busta Paga' : 'Nuova Busta Paga'}
              </h3>
              <button
                type="button"
                aria-label="Chiudi scheda busta paga"
                onClick={() => setShowPayslipModal(false)}
                className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 -mr-1.5 sm:mr-0 inline-flex items-center justify-center p-1.5 rounded-xl sm:rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3 text-xs">
              <div className="grid grid-cols-3 gap-2.5">
                <label className="space-y-1">
                  <span className="font-semibold text-stone-700 dark:text-stone-300">Anno</span>
                  <input
                    type="number"
                    min={1990}
                    max={2060}
                    required
                    value={payYear}
                    onChange={(e) => setPayYear(Number(e.target.value))}
                    className="w-full min-h-[44px] sm:min-h-0 px-2.5 py-2 text-base sm:text-xs rounded-xl sm:rounded-lg border border-stone-300 dark:border-spesa-border-strong bg-white dark:bg-spesa-subtle text-stone-900 dark:text-stone-100 font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-stone-700 dark:text-stone-300">Mese</span>
                  <select
                    value={payMonth}
                    onChange={(e) => setPayMonth(Number(e.target.value))}
                    className="w-full min-h-[44px] sm:min-h-0 px-2 py-2 text-base sm:text-xs rounded-xl sm:rounded-lg border border-stone-300 dark:border-spesa-border-strong bg-white dark:bg-spesa-subtle text-stone-900 dark:text-stone-100"
                  >
                    {ITALIAN_MONTHS.map((mName, idx) => (
                      <option key={mName} value={idx + 1}>
                        {mName}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-stone-700 dark:text-stone-300">Mensilità</span>
                  <select
                    value={paySpecialTag}
                    onChange={(e) =>
                      setPaySpecialTag(e.target.value as '' | 'Tredicesima' | 'Quattordicesima')
                    }
                    className="w-full min-h-[44px] sm:min-h-0 px-2 py-2 text-base sm:text-xs rounded-xl sm:rounded-lg border border-stone-300 dark:border-spesa-border-strong bg-white dark:bg-spesa-subtle text-stone-900 dark:text-stone-100"
                  >
                    <option value="">Ordinaria</option>
                    <option value="Tredicesima">13ª Tredicesima</option>
                    <option value="Quattordicesima">14ª Quattordicesima</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-1">
                  <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                    Netto in busta (€) *
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    placeholder="es. 2150,00"
                    value={payNet}
                    onChange={(e) => setPayNet(e.target.value)}
                    className="w-full min-h-[44px] sm:min-h-0 px-2.5 py-2 text-base sm:text-xs rounded-xl sm:rounded-lg border border-stone-300 dark:border-spesa-border-strong bg-white dark:bg-spesa-subtle text-stone-900 dark:text-stone-100 font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-stone-700 dark:text-stone-300">
                    Lordo competenze (€)
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="es. 3100,00"
                    value={payGross}
                    onChange={(e) => setPayGross(e.target.value)}
                    className="w-full min-h-[44px] sm:min-h-0 px-2.5 py-2 text-base sm:text-xs rounded-xl sm:rounded-lg border border-stone-300 dark:border-spesa-border-strong bg-white dark:bg-spesa-subtle text-stone-900 dark:text-stone-100 font-mono"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <label className="space-y-1">
                  <span className="text-stone-600 dark:text-stone-400">IRPEF (€)</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={payIrpef}
                    onChange={(e) => setPayIrpef(e.target.value)}
                    className="w-full min-h-[44px] sm:min-h-0 px-2 py-2 text-base sm:text-xs rounded-xl sm:rounded-lg border border-stone-300 dark:border-spesa-border-strong bg-white dark:bg-spesa-subtle text-stone-900 dark:text-stone-100 font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-stone-600 dark:text-stone-400">INPS Dip. (€)</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={payInps}
                    onChange={(e) => setPayInps(e.target.value)}
                    className="w-full min-h-[44px] sm:min-h-0 px-2 py-2 text-base sm:text-xs rounded-xl sm:rounded-lg border border-stone-300 dark:border-spesa-border-strong bg-white dark:bg-spesa-subtle text-stone-900 dark:text-stone-100 font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-stone-600 dark:text-stone-400">TFR mese (€)</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={payTfr}
                    onChange={(e) => setPayTfr(e.target.value)}
                    className="w-full min-h-[44px] sm:min-h-0 px-2 py-2 text-base sm:text-xs rounded-xl sm:rounded-lg border border-stone-300 dark:border-spesa-border-strong bg-white dark:bg-spesa-subtle text-stone-900 dark:text-stone-100 font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-stone-600 dark:text-stone-400">Straord./Premi (€)</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={payOvertime}
                    onChange={(e) => setPayOvertime(e.target.value)}
                    className="w-full min-h-[44px] sm:min-h-0 px-2 py-2 text-base sm:text-xs rounded-xl sm:rounded-lg border border-stone-300 dark:border-spesa-border-strong bg-white dark:bg-spesa-subtle text-stone-900 dark:text-stone-100 font-mono"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-1">
                  <span className="font-semibold text-orange-700 dark:text-orange-300">
                    N° Buoni Pasto (Ticket)
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="es. 21"
                    value={payMealVouchersCount}
                    onChange={(e) => setPayMealVouchersCount(e.target.value)}
                    className="w-full min-h-[44px] sm:min-h-0 px-2.5 py-2 text-base sm:text-xs rounded-xl sm:rounded-lg border border-stone-300 dark:border-spesa-border-strong bg-white dark:bg-spesa-subtle text-stone-900 dark:text-stone-100 font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-orange-700 dark:text-orange-300">
                    Valore Totale Ticket (€)
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="es. 147,00"
                    value={payMealVouchersTotal}
                    onChange={(e) => setPayMealVouchersTotal(e.target.value)}
                    className="w-full min-h-[44px] sm:min-h-0 px-2.5 py-2 text-base sm:text-xs rounded-xl sm:rounded-lg border border-stone-300 dark:border-spesa-border-strong bg-white dark:bg-spesa-subtle text-stone-900 dark:text-stone-100 font-mono"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="font-semibold text-stone-700 dark:text-stone-300">
                  Azienda / Datore di Lavoro
                </span>
                <input
                  type="text"
                  value={payCompany}
                  onChange={(e) => setPayCompany(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-2.5 py-2 text-base sm:text-xs rounded-xl sm:rounded-lg border border-stone-300 dark:border-spesa-border-strong bg-white dark:bg-spesa-subtle text-stone-900 dark:text-stone-100"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-semibold text-stone-700 dark:text-stone-300">Note</span>
                <input
                  type="text"
                  placeholder="es. Scatto anzianità, bonus, conguaglio..."
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-2.5 py-2 text-base sm:text-xs rounded-xl sm:rounded-lg border border-stone-300 dark:border-spesa-border-strong bg-white dark:bg-spesa-subtle text-stone-900 dark:text-stone-100"
                />
              </label>
            </div>
            <div className="px-4 sm:px-5 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:py-3 border-t border-stone-200 dark:border-spesa-border flex justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowPayslipModal(false)}
                className="flex-1 sm:flex-none min-h-[44px] sm:min-h-0 px-3.5 py-2 rounded-xl sm:rounded-lg border border-stone-200 dark:border-spesa-border-strong text-xs font-semibold text-stone-600 dark:text-stone-300"
              >
                Annulla
              </button>
              <button
                type="submit"
                disabled={savingPayslip}
                className="flex-1 sm:flex-none min-h-[44px] sm:min-h-0 px-4 py-2 rounded-xl sm:rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                {savingPayslip && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Salva Busta Paga</span>
              </button>
            </div>
        </SwipeableSheet>
      )}

      {/* Modal: Radiografia Completa Cedolino (Read-only certified PDF inspection) */}
      {inspectingPayslip && (
        <SwipeableSheet
          onDismiss={() => setInspectingPayslipId(null)}
          mobileBreakpoint="sm"
          portal
          backdropClassName="fixed inset-0 z-[85] flex items-end sm:items-center justify-center p-0 sm:p-4 safe-sheet-backdrop bg-stone-950/60 backdrop-blur-xs"
          sheetClassName="w-full sm:max-w-3xl max-h-[min(92dvh,100%)] flex flex-col rounded-t-3xl sm:rounded-2xl border-t sm:border border-stone-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card shadow-2xl overflow-hidden"
        >
          <div className="sm:hidden pt-2.5 pb-0.5 flex justify-center shrink-0">
            <div className="w-10 h-1.5 rounded-full bg-stone-300 dark:bg-spesa-border-strong" />
          </div>
          <div className="px-4 sm:px-5 py-3.5 border-b border-stone-200 dark:border-spesa-border flex items-start justify-between gap-2 shrink-0">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100">
                  {formatPayslipPeriodLabel(inspectingPayslip)} ·{' '}
                  {formatCedolinoHolderLabel(inspectingPayslip.holder)}
                </h3>
                {(inspectingPayslip.specialTag === 'Tredicesima' ||
                  inspectingPayslip.specialTag === 'Quattordicesima' ||
                  inspectingPayslip.month === 13 ||
                  inspectingPayslip.month === 14) && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-300/70 dark:border-amber-500/25">
                    <Award className="w-2.5 h-2.5" />
                    {inspectingPayslip.specialTag === 'Quattordicesima' || inspectingPayslip.month === 14
                      ? '14ª Mensilità'
                      : '13ª Mensilità'}
                  </span>
                )}
                {inspectingPayslip.parsedFromPdf && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-200/80 dark:border-sky-500/25">
                    <Lock className="w-2.5 h-2.5" />
                    Certificato PDF · Non modificabile
                  </span>
                )}
              </div>
              <p className="text-[11px] text-stone-500 dark:text-stone-400">
                {(inspectingPayslip.company &&
                !isCorruptedPayslipCompanyLabel(inspectingPayslip.company)
                  ? inspectingPayslip.company
                  : undefined) ||
                  savedProfile.companyName ||
                  'Datore di Lavoro'}
                {inspectingPayslip.paymentDate ? ` · Pagamento ${inspectingPayslip.paymentDate}` : ''}
                {inspectingPayslip.ibanMasked ? ` · IBAN ${inspectingPayslip.ibanMasked}` : ''}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setGlossaryCategory('all');
                  setShowGlossaryModal(true);
                }}
                className="min-h-[44px] sm:min-h-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl sm:rounded-lg border border-stone-200 dark:border-spesa-border-strong text-[11px] font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-spesa-strong whitespace-nowrap"
              >
                <HelpCircle className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="sm:hidden">Guida</span>
                <span className="hidden sm:inline">Significato voci</span>
              </button>
              <button
                type="button"
                aria-label="Chiudi scheda cedolino"
                onClick={() => setInspectingPayslipId(null)}
                className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 -mr-1.5 sm:mr-0 inline-flex items-center justify-center p-1.5 rounded-xl sm:rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Quick Month Switcher & PDF Document Link */}
          {(adjacentInspectingPayslips.prev ||
            adjacentInspectingPayslips.next ||
            (!readOnly && inspectingLinkedDoc?.attachmentKey) ||
            (inspectingPayslip.sourceDocId && onOpenDocuments)) && (
            <div className="px-4 sm:px-5 py-2 border-b border-stone-200/80 dark:border-spesa-border bg-stone-50/70 dark:bg-spesa-subtle flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={!adjacentInspectingPayslips.prev}
                  onClick={() =>
                    adjacentInspectingPayslips.prev &&
                    openInspectPayslipModal(adjacentInspectingPayslips.prev)
                  }
                  className="min-h-[40px] sm:min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-xl sm:rounded-lg border border-stone-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-[11px] font-semibold text-stone-700 dark:text-stone-200 disabled:opacity-40"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Precedente</span>
                </button>
                <button
                  type="button"
                  disabled={!adjacentInspectingPayslips.next}
                  onClick={() =>
                    adjacentInspectingPayslips.next &&
                    openInspectPayslipModal(adjacentInspectingPayslips.next)
                  }
                  className="min-h-[40px] sm:min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-xl sm:rounded-lg border border-stone-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-[11px] font-semibold text-stone-700 dark:text-stone-200 disabled:opacity-40"
                >
                  <span>Successivo</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {!readOnly && inspectingLinkedDoc?.attachmentKey && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      const targetId = inspectingPayslip.id;
                      setInspectingPayslipId(null);
                      setInteractivePayslipEntryId(targetId);
                    }}
                    className="min-h-[40px] sm:min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded-xl sm:rounded-lg border border-emerald-500/40 bg-emerald-600/10 dark:bg-emerald-400/15 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600/18 transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Spiega sul PDF</span>
                  </button>
                )}
                {inspectingPayslip.sourceDocId && onOpenDocuments && (
                  <button
                    type="button"
                    onClick={() => {
                      setInspectingPayslipId(null);
                      onOpenDocuments();
                    }}
                    className="min-h-[40px] sm:min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-xl sm:rounded-lg border border-sky-200 dark:border-sky-500/30 bg-sky-50/80 dark:bg-sky-500/10 text-[11px] font-semibold text-sky-700 dark:text-sky-300"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>Apri in Documenti</span>
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-4 space-y-4 text-xs">
            {/* Simple Equation Summary */}
            {inspectingPayslip.grossPayEur !== undefined && (
              <div className="rounded-xl border border-stone-200 dark:border-spesa-border bg-stone-50/80 dark:bg-spesa-subtle px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold text-stone-700 dark:text-stone-300">
                  Conto semplice del mese:
                </span>
                <div className="flex flex-wrap items-center gap-1.5 font-mono font-semibold tabular-nums">
                  <span className="px-2 py-0.5 rounded bg-sky-100/80 dark:bg-sky-500/15 text-sky-800 dark:text-sky-300">
                    +{formatEur(inspectingPayslip.grossPayEur, 2)} lordo
                  </span>
                  <span className="text-stone-400">−</span>
                  <span className="px-2 py-0.5 rounded bg-rose-100/80 dark:bg-rose-500/15 text-rose-800 dark:text-rose-300">
                    {formatEur(
                      inspectingPayslip.totalDeductionsEur ??
                        Math.max(
                          0,
                          Math.round((inspectingPayslip.grossPayEur - inspectingPayslip.netPayEur) * 100) /
                            100
                        ),
                      2
                    )}{' '}
                    tasse/INPS
                  </span>
                  <span className="text-stone-400">=</span>
                  <span className="px-2 py-0.5 rounded bg-emerald-100/80 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 font-bold">
                    {formatEur(inspectingPayslip.netPayEur, 2)} in banca
                  </span>
                </div>
              </div>
            )}

            {(inspectingPayslip.specialTag === 'Tredicesima' ||
              inspectingPayslip.specialTag === 'Quattordicesima' ||
              inspectingPayslip.month === 13 ||
              inspectingPayslip.month === 14) && (
              <div className="rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/75 dark:bg-amber-500/10 px-3.5 py-2.5 space-y-1 text-[11px] text-amber-950 dark:text-amber-100">
                <div className="font-bold flex items-center gap-1.5 text-amber-900 dark:text-amber-200">
                  <Award className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>
                    {inspectingPayslip.specialTag === 'Quattordicesima' ||
                    inspectingPayslip.month === 14
                      ? 'Come funziona la 14ª Mensilità'
                      : 'Perché il cedolino della Tredicesima (13ª) è diverso dagli altri mesi'}
                  </span>
                </div>
                <p className="leading-relaxed text-amber-900/90 dark:text-amber-200/90">
                  {inspectingPayslip.specialTag === 'Quattordicesima' ||
                  inspectingPayslip.month === 14
                    ? 'Matura 1/12 per ogni mese lavorato nell’anno (luglio–giugno), non include Buoni Pasto né le detrazioni da lavoro dipendente (Art. 13 TUIR): per questo l’IRPEF pesa di più rispetto a un mese ordinario.'
                    : 'Matura 1/12 per ogni mese lavorato nell’anno e arriva a dicembre senza Buoni Pasto. Soprattutto, su questa mensilità NON si applicano le detrazioni fiscali da lavoro dipendente (Art. 13 TUIR): per questo l’IRPEF trattenuta è più alta e il netto risulta spesso più basso rispetto a un mese normale.'}
                </p>
              </div>
            )}

            {/* Economic Highlights */}
            <div
              className={`grid grid-cols-2 sm:grid-cols-3 ${
                isTeacherPa || inspectingPayslip.holder === 'roberta'
                  ? 'lg:grid-cols-5'
                  : 'lg:grid-cols-6'
              } gap-2.5`}
            >
              <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-500/25 bg-emerald-50/60 dark:bg-emerald-500/5 p-2.5">
                <div className="text-[10px] uppercase tracking-wide font-semibold text-emerald-700 dark:text-emerald-300">
                  Netto in Banca
                </div>
                <div className="text-base font-bold font-mono tabular-nums text-stone-900 dark:text-stone-100 mt-0.5">
                  {formatEur(inspectingPayslip.netPayEur, 2)}
                </div>
              </div>
              <div className="rounded-xl border border-sky-200/80 dark:border-sky-500/25 bg-sky-50/60 dark:bg-sky-500/5 p-2.5">
                <div className="text-[10px] uppercase tracking-wide font-semibold text-sky-700 dark:text-sky-300">
                  Lordo Guadagnato
                </div>
                <div className="text-base font-bold font-mono tabular-nums text-stone-900 dark:text-stone-100 mt-0.5">
                  {formatEur(inspectingPayslip.grossPayEur, 2)}
                </div>
              </div>
              <div className="rounded-xl border border-rose-200/80 dark:border-rose-500/25 bg-rose-50/60 dark:bg-rose-500/5 p-2.5">
                <div className="text-[10px] uppercase tracking-wide font-semibold text-rose-700 dark:text-rose-300">
                  Tasse & Pensione
                </div>
                <div className="text-base font-bold font-mono tabular-nums text-stone-900 dark:text-stone-100 mt-0.5">
                  {formatEur(
                    inspectingPayslip.totalDeductionsEur ??
                      (inspectingPayslip.irpefPaidEur !== undefined ||
                      inspectingPayslip.inpsWorkerEur !== undefined
                        ? (inspectingPayslip.irpefPaidEur || 0) +
                          (inspectingPayslip.inpsWorkerEur || 0)
                        : undefined),
                    2
                  )}
                </div>
              </div>
              {!(isTeacherPa || inspectingPayslip.holder === 'roberta') &&
                (() => {
                  const seriesMatch = analytics.monthlySeries.find(
                    (pt) => pt.entryId === inspectingPayslip.id
                  );
                  const count =
                    seriesMatch && seriesMatch.mealVouchersCount > 0
                      ? seriesMatch.mealVouchersCount
                      : inspectingPayslip.mealVouchersCount || 0;
                  const unit =
                    seriesMatch?.mealVoucherUnitEur ?? inspectingPayslip.mealVoucherUnitEur;
                  let total =
                    seriesMatch && seriesMatch.mealVouchersTotalEur > 0
                      ? seriesMatch.mealVouchersTotalEur
                      : inspectingPayslip.mealVouchersTotalEur;
                  if (count >= 2 && unit && (!total || total <= 15)) {
                    total = Math.round(count * unit * 100) / 100;
                  }
                  const isSpecialMensilita =
                    inspectingPayslip.specialTag === 'Tredicesima' ||
                    inspectingPayslip.specialTag === 'Quattordicesima' ||
                    inspectingPayslip.month === 13 ||
                    inspectingPayslip.month === 14;
                  if (isSpecialMensilita && !total) {
                    const irpefPct =
                      inspectingPayslip.grossPayEur &&
                      inspectingPayslip.grossPayEur > 0 &&
                      inspectingPayslip.irpefPaidEur !== undefined
                        ? ((inspectingPayslip.irpefPaidEur / inspectingPayslip.grossPayEur) * 100).toFixed(1)
                        : null;
                    return (
                      <div className="rounded-xl border border-amber-200/80 dark:border-amber-500/25 bg-amber-50/60 dark:bg-amber-500/5 p-2.5">
                        <div className="text-[10px] uppercase tracking-wide font-semibold text-amber-700 dark:text-amber-300">
                          Detrazioni Art. 13
                        </div>
                        <div className="text-base font-bold font-mono tabular-nums text-stone-900 dark:text-stone-100 mt-0.5">
                          {formatEur(inspectingPayslip.irpefDeductionsEur ?? 0, 2)}
                        </div>
                        <div className="text-[10px] font-mono text-amber-700 dark:text-amber-300">
                          {irpefPct ? `IRPEF ${irpefPct}% · No ticket` : 'Escluse su 13ª'}
                        </div>
                      </div>
                    );
                  }
                  return (
                    <div className="rounded-xl border border-orange-200/80 dark:border-orange-500/25 bg-orange-50/60 dark:bg-orange-500/5 p-2.5">
                      <div className="text-[10px] uppercase tracking-wide font-semibold text-orange-700 dark:text-orange-300">
                        Buoni Pasto
                      </div>
                      <div className="text-base font-bold font-mono tabular-nums text-stone-900 dark:text-stone-100 mt-0.5">
                        {total ? `+${formatEur(total, 2)}` : '—'}
                      </div>
                      {count > 0 ? (
                        <div className="text-[10px] font-mono text-orange-700 dark:text-orange-300">
                          {count} × {formatEur(unit, 2)}
                        </div>
                      ) : unit ? (
                        <div className="text-[10px] font-mono text-orange-700 dark:text-orange-300">
                          {formatEur(unit, 2)}/buono
                        </div>
                      ) : null}
                    </div>
                  );
                })()}
              <div className="rounded-xl border border-amber-200/80 dark:border-amber-500/25 bg-amber-50/60 dark:bg-amber-500/5 p-2.5">
                <div className="text-[10px] uppercase tracking-wide font-semibold text-amber-700 dark:text-amber-300">
                  {isTeacherPa || inspectingPayslip.holder === 'roberta'
                    ? 'TFS / TFR Mese'
                    : 'TFR del Mese'}
                </div>
                <div className="text-base font-bold font-mono tabular-nums text-stone-900 dark:text-stone-100 mt-0.5">
                  {formatEur(inspectingPayslip.tfrMonthEur, 2)}
                </div>
              </div>
              <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-500/25 bg-indigo-50/60 dark:bg-indigo-500/5 p-2.5">
                <div className="text-[10px] uppercase tracking-wide font-semibold text-indigo-700 dark:text-indigo-300">
                  {isTeacherPa || inspectingPayslip.holder === 'roberta'
                    ? 'TFS / Previdenza'
                    : 'Salvadanaio TFR'}
                </div>
                <div className="text-base font-bold font-mono tabular-nums text-stone-900 dark:text-stone-100 mt-0.5">
                  {formatEur(inspectingPayslip.tfrFundTotalEur, 2)}
                </div>
              </div>
            </div>

            {/* Extra benefit paid by company/employer */}
            {(inspectingPayslip.empHealthFundEur ||
              inspectingPayslip.trattamentoIntegrativoOrUltDetrEur) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {inspectingPayslip.empHealthFundEur !== undefined && (
                  <div className="rounded-xl border border-teal-200/80 dark:border-teal-500/25 bg-teal-50/60 dark:bg-teal-500/10 px-3 py-2 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-teal-900 dark:text-teal-200">
                        {inspectingPayslip.empHealthFundName || 'Assicurazione Sanitaria Aziendale'}
                      </div>
                      <div className="text-[10px] text-teal-700 dark:text-teal-300">
                        {isTeacherPa || inspectingPayslip.holder === 'roberta'
                          ? 'Pagata dall’ente / datore: non toglie nulla dal tuo stipendio'
                          : 'Pagata dall’azienda: non toglie nulla dal tuo stipendio'}
                      </div>
                    </div>
                    <span className="font-mono font-bold text-teal-700 dark:text-teal-300 shrink-0">
                      {formatEur(inspectingPayslip.empHealthFundEur, 2)}
                    </span>
                  </div>
                )}
                {inspectingPayslip.trattamentoIntegrativoOrUltDetrEur !== undefined && (
                  <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-500/25 bg-emerald-50/60 dark:bg-emerald-500/10 px-3 py-2 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-emerald-900 dark:text-emerald-200">
                        Sconto Extra sulle Tasse (Ulteriore Detrazione)
                      </div>
                      <div className="text-[10px] text-emerald-700 dark:text-emerald-300">
                        Già usato per farti pagare meno tasse questo mese
                      </div>
                    </div>
                    <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300 shrink-0">
                      +{formatEur(inspectingPayslip.trattamentoIntegrativoOrUltDetrEur, 2)}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Contractual Details */}
            {(inspectingPayslip.contractType ||
              inspectingPayslip.ccnlName ||
              inspectingPayslip.level ||
              inspectingPayslip.hireDate ||
              inspectingPayslip.partTimePct ||
              inspectingPayslip.workedDays ||
              inspectingPayslip.workedHours ||
              inspectingPayslip.tfrDestinationDetected ||
              inspectingPayslip.fondoPensioneName) && (
              <div className="rounded-xl border border-stone-200 dark:border-spesa-border bg-stone-50/70 dark:bg-spesa-subtle p-3 space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wide text-stone-600 dark:text-stone-400">
                  Il Tuo Contratto & Giorni Lavorati
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {inspectingPayslip.contractType && (
                    <div>
                      <div className="text-[10px] text-stone-500">Tipo Contratto</div>
                      <div className="font-semibold text-stone-800 dark:text-stone-200">
                        {formatContractTypeLabel(inspectingPayslip.contractType)}
                      </div>
                    </div>
                  )}
                  {inspectingPayslip.ccnlName && (
                    <div>
                      <div className="text-[10px] text-stone-500">Contratto Nazionale</div>
                      <div className="font-semibold text-stone-800 dark:text-stone-200">
                        {inspectingPayslip.ccnlName}
                      </div>
                    </div>
                  )}
                  {inspectingPayslip.level && (
                    <div>
                      <div className="text-[10px] text-stone-500">
                        {isTeacherPa || inspectingPayslip.holder === 'roberta'
                          ? 'Qualifica / Fascia'
                          : 'Livello'}
                      </div>
                      <div className="font-semibold text-stone-800 dark:text-stone-200">
                        {inspectingPayslip.level}
                      </div>
                    </div>
                  )}
                  {inspectingPayslip.hireDate && (
                    <div>
                      <div className="text-[10px] text-stone-500">
                        {isTeacherPa || inspectingPayslip.holder === 'roberta'
                          ? 'In ruolo / dal'
                          : 'Assunto dal'}
                      </div>
                      <div className="font-mono font-semibold text-stone-800 dark:text-stone-200">
                        {inspectingPayslip.hireDate}
                      </div>
                    </div>
                  )}
                  {inspectingPayslip.partTimePct && (
                    <div>
                      <div className="text-[10px] text-stone-500">Orario</div>
                      <div className="font-mono font-semibold text-stone-800 dark:text-stone-200">
                        {inspectingPayslip.partTimePct < 100
                          ? `Part-Time ${inspectingPayslip.partTimePct}%`
                          : 'Tempo Pieno 100%'}
                      </div>
                    </div>
                  )}
                  {(inspectingPayslip.workedDays !== undefined ||
                    inspectingPayslip.workedHours !== undefined) && (
                    <div>
                      <div className="text-[10px] text-stone-500">Giorni Pagati</div>
                      <div className="font-mono font-semibold text-stone-800 dark:text-stone-200">
                        {[
                          inspectingPayslip.workedDays !== undefined
                            ? `${inspectingPayslip.workedDays} gg`
                            : '',
                          inspectingPayslip.workedHours !== undefined
                            ? `${inspectingPayslip.workedHours} ore`
                            : '',
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    </div>
                  )}
                  {inspectingPayslip.tfrDestinationDetected && (
                    <div>
                      <div className="text-[10px] text-stone-500">
                        {isTeacherPa || inspectingPayslip.holder === 'roberta'
                          ? 'Regime TFS / Previdenza'
                          : 'Dove va il TFR'}
                      </div>
                      <div className="font-semibold text-stone-800 dark:text-stone-200">
                        {inspectingPayslip.tfrDestinationDetected === 'fondo_pensione'
                          ? inspectingPayslip.fondoPensioneName ||
                            (isTeacherPa || inspectingPayslip.holder === 'roberta'
                              ? 'Fondo Espero'
                              : 'Fondo Pensione')
                          : inspectingPayslip.tfrDestinationDetected === 'inps_tesoreria'
                            ? isTeacherPa || inspectingPayslip.holder === 'roberta'
                              ? 'TFS / TFR Statale INPS'
                              : 'INPS Tesoreria'
                            : 'In Azienda'}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Fixed Salary Elements */}
            {inspectingPayslip.fixedElements && inspectingPayslip.fixedElements.length > 0 && (
              <div className="rounded-xl border border-stone-200 dark:border-spesa-border p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-stone-600 dark:text-stone-400">
                    Stipendio Fisso di Base ({inspectingPayslip.fixedElements.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setGlossaryCategory('testata');
                      setShowGlossaryModal(true);
                    }}
                    className="text-[11px] font-medium text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap"
                  >
                    Come si calcola?
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {inspectingPayslip.fixedElements.map((fe, idx) => (
                    <div
                      key={`${fe.label}-${idx}`}
                      className="rounded-lg bg-stone-50 dark:bg-spesa-subtle border border-stone-200/80 dark:border-spesa-border px-2.5 py-2 space-y-0.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-stone-700 dark:text-stone-300 truncate">
                          {fe.label}
                        </span>
                        <span className="font-mono tabular-nums font-semibold text-stone-900 dark:text-stone-100 shrink-0">
                          {formatEur(fe.amountEur, 2)}
                        </span>
                      </div>
                      {showLineExplanations && (
                        <p className="text-[10px] text-stone-500 dark:text-stone-400 leading-snug">
                          {explainPayslipLineItem(fe.label)}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Full Line Items: Filter Pills + Mobile Cards + Desktop Table */}
            {(() => {
              const allLines = inspectingPayslip.lineItems || [];
              const resolveKind = (li: WorkPayslipLineItem) =>
                li.kind ||
                (li.trattenuteEur !== undefined && li.competenzeEur === undefined
                  ? 'trattenuta'
                  : 'competenza');
              const normalizedLineQ = inspectLineQuery
                .trim()
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')
                .toLowerCase();
              const filteredLines = allLines.filter((li) => {
                const k = resolveKind(li);
                if (inspectLineFilter === 'ticket_info') {
                  if (k !== 'ticket' && k !== 'informativa') return false;
                } else if (inspectLineFilter !== 'all' && k !== inspectLineFilter) {
                  return false;
                }
                if (!normalizedLineQ) return true;
                const hay = `${li.code || ''} ${li.description} ${li.quantityOrBase || ''}`
                  .normalize('NFD')
                  .replace(/[\u0300-\u036f]/g, '')
                  .toLowerCase();
                return hay.includes(normalizedLineQ);
              });
              const countByKind = {
                competenza: allLines.filter((li) => resolveKind(li) === 'competenza').length,
                trattenuta: allLines.filter((li) => resolveKind(li) === 'trattenuta').length,
                ticketInfo: allLines.filter((li) => {
                  const k = resolveKind(li);
                  return k === 'ticket' || k === 'informativa';
                }).length,
              };

              return (
                <div className="rounded-xl border border-stone-200 dark:border-spesa-border overflow-hidden">
                  <div className="px-3 py-2.5 bg-stone-50 dark:bg-spesa-subtle border-b border-stone-200 dark:border-spesa-border space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wide text-stone-600 dark:text-stone-400">
                        Ogni Singola Riga del Cedolino ({allLines.length})
                      </span>
                      <div className="flex items-center gap-3">
                        {allLines.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setShowLineExplanations((v) => !v)}
                            className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap"
                          >
                            {showLineExplanations ? 'Nascondi spiegazioni' : 'Mostra spiegazioni'}
                          </button>
                        )}
                      </div>
                    </div>

                    {allLines.length > 0 && (
                      <div className="space-y-2">
                        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                          {(
                            [
                              { id: 'all', label: `Tutte (${allLines.length})` },
                              { id: 'competenza', label: `+ Guadagni (${countByKind.competenza})` },
                              { id: 'trattenuta', label: `- Tolti (${countByKind.trattenuta})` },
                              ...(countByKind.ticketInfo > 0
                                ? [
                                    {
                                      id: 'ticket_info' as const,
                                      label: `Ticket & Info (${countByKind.ticketInfo})`,
                                    },
                                  ]
                                : []),
                            ] as const
                          ).map((tab) => (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => {
                                triggerHaptic('selection');
                                setInspectLineFilter(tab.id);
                              }}
                              className={`min-h-[40px] sm:min-h-[34px] px-3 sm:px-2.5 py-1 rounded-xl sm:rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                                inspectLineFilter === tab.id
                                  ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                                  : 'bg-white dark:bg-spesa-card border border-stone-200 dark:border-spesa-border-strong text-stone-600 dark:text-stone-300'
                              }`}
                            >
                              {tab.label}
                            </button>
                          ))}
                        </div>
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="search"
                            value={inspectLineQuery}
                            onChange={(e) => setInspectLineQuery(e.target.value)}
                            placeholder="Cerca voce o codice (es. IRPEF, ticket, ferie, 1001...)"
                            className="w-full min-h-[44px] sm:min-h-[38px] pl-8 pr-3 py-1.5 text-base sm:text-[11px] rounded-xl sm:rounded-lg border border-stone-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-stone-900 dark:text-stone-100"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {filteredLines.length > 0 ? (
                    <>
                      {/* Smartphone Line Cards (no nested scroll trap) */}
                      <div className="sm:hidden divide-y divide-stone-100 dark:divide-spesa-border">
                        {filteredLines.map((li, i) => {
                          const k = resolveKind(li);
                          const isDed = k === 'trattenuta';
                          const isTicket = k === 'ticket';
                          const isInfo = k === 'informativa';
                          const badgeClass = isTicket
                            ? 'bg-orange-100 dark:bg-orange-500/20 text-orange-700 dark:text-orange-300'
                            : isInfo
                              ? 'bg-stone-100 dark:bg-spesa-strong text-stone-600 dark:text-stone-300'
                              : isDed
                                ? 'bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300'
                                : 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300';
                          const badgeLabel = isTicket
                            ? 'Buono Pasto'
                            : isInfo
                              ? 'Info / Azienda'
                              : isDed
                                ? 'Tolto'
                                : '+ Guadagno';
                          const valueStr =
                            li.competenzeEur !== undefined
                              ? `+${formatEur(li.competenzeEur, 2)}`
                              : li.trattenuteEur !== undefined
                                ? `-${formatEur(li.trattenuteEur, 2)}`
                                : li.informativeEur !== undefined
                                  ? formatEur(li.informativeEur, 2)
                                  : '—';
                          const valueColor = isTicket
                            ? 'text-orange-600 dark:text-orange-400'
                            : isInfo
                              ? 'text-stone-700 dark:text-stone-300'
                              : isDed
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-emerald-700 dark:text-emerald-300';

                          return (
                            <div key={`${li.code || 'row'}-${i}`} className="p-3 space-y-1.5">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0 space-y-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span
                                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${badgeClass}`}
                                    >
                                      {badgeLabel}
                                    </span>
                                    {li.code && (
                                      <span className="font-mono text-[10px] text-stone-400">
                                        Cod. {li.code}
                                      </span>
                                    )}
                                    {li.quantityOrBase && (
                                      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-stone-100 dark:bg-spesa-strong text-stone-600 dark:text-stone-300">
                                        {li.quantityOrBase}
                                      </span>
                                    )}
                                  </div>
                                  <div className="font-semibold text-stone-900 dark:text-stone-100 leading-snug">
                                    {li.description}
                                  </div>
                                </div>
                                <span
                                  className={`font-mono font-bold tabular-nums text-sm shrink-0 ${valueColor}`}
                                >
                                  {valueStr}
                                </span>
                              </div>
                              {showLineExplanations && (
                                <p className="text-[11px] text-stone-600 dark:text-stone-400 leading-relaxed bg-stone-50 dark:bg-spesa-subtle rounded-lg px-2.5 py-1.5">
                                  {explainPayslipLineItem(li.description, {
                                    isDeduction: isDed,
                                    kind: k,
                                  })}
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {/* Desktop Table */}
                      <div className="hidden sm:block overflow-x-auto max-h-72 overflow-y-auto">
                        <table className="w-full text-xs border-collapse">
                          <thead className="sticky top-0 bg-white dark:bg-spesa-card border-b border-stone-200 dark:border-spesa-border text-[10px] uppercase text-stone-500">
                            <tr>
                              <th className="text-left py-1.5 px-2.5">Cod.</th>
                              <th className="text-left py-1.5 px-2">Voce & Spiegazione</th>
                              <th className="text-right py-1.5 px-2">Q.tà / Tariffa</th>
                              <th className="text-right py-1.5 px-2">+ Guadagni / Ticket</th>
                              <th className="text-right py-1.5 px-2.5">- Tolti</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-stone-100 dark:divide-spesa-border">
                            {filteredLines.map((li, i) => {
                              const k = resolveKind(li);
                              const isDed = k === 'trattenuta';
                              const isTicket = k === 'ticket';
                              const isInfo = k === 'informativa';
                              return (
                                <tr key={`${li.code || 'row'}-${i}`}>
                                  <td className="py-2 px-2.5 font-mono text-[11px] text-stone-400 whitespace-nowrap align-top">
                                    {li.code || '—'}
                                  </td>
                                  <td className="py-2 px-2 text-stone-800 dark:text-stone-200 align-top">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="font-medium">{li.description}</span>
                                      {isTicket && (
                                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-orange-100 dark:bg-orange-500/20 text-orange-700 dark:text-orange-300">
                                          Buono Pasto
                                        </span>
                                      )}
                                      {isInfo && (
                                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-stone-100 dark:bg-spesa-strong text-stone-600 dark:text-stone-300">
                                          Info / Azienda
                                        </span>
                                      )}
                                    </div>
                                    {showLineExplanations && (
                                      <div className="text-[10px] text-stone-500 dark:text-stone-400 leading-snug mt-0.5">
                                        {explainPayslipLineItem(li.description, {
                                          isDeduction: isDed,
                                          kind: k,
                                        })}
                                      </div>
                                    )}
                                  </td>
                                  <td className="py-2 px-2 text-right font-mono text-stone-500 whitespace-nowrap align-top">
                                    {li.quantityOrBase || '—'}
                                  </td>
                                  <td
                                    className={`py-2 px-2 text-right font-mono tabular-nums whitespace-nowrap align-top ${
                                      isTicket
                                        ? 'text-orange-600 dark:text-orange-400 font-semibold'
                                        : isInfo
                                          ? 'text-stone-500 dark:text-stone-400'
                                          : 'text-emerald-700 dark:text-emerald-300'
                                    }`}
                                  >
                                    {li.competenzeEur !== undefined
                                      ? `+${formatEur(li.competenzeEur, 2)}`
                                      : li.informativeEur !== undefined
                                        ? formatEur(li.informativeEur, 2)
                                        : '—'}
                                  </td>
                                  <td className="py-2 px-2.5 text-right font-mono tabular-nums text-rose-600 dark:text-rose-400 whitespace-nowrap align-top">
                                    {li.trattenuteEur !== undefined
                                      ? `-${formatEur(li.trattenuteEur, 2)}`
                                      : '—'}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </>
                  ) : (
                    <div className="p-3.5 text-[11px] text-stone-500 dark:text-stone-400">
                      {allLines.length > 0
                        ? 'Nessuna voce in questo filtro.'
                        : inspectingPayslip.parsedFromPdf
                          ? 'Nessuna voce analitica di dettaglio salvata per questo PDF.'
                          : 'Busta paga inserita manualmente: carica il Cedolino PDF in Documenti per estrarre in automatico ogni singola voce.'}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Fiscal, INPS & Progressivi Details */}
            {(inspectingPayslip.taxableInpsEur !== undefined ||
              inspectingPayslip.taxableIrpefEur !== undefined ||
              inspectingPayslip.irpefGrossEur !== undefined ||
              inspectingPayslip.irpefDeductionsEur !== undefined ||
              inspectingPayslip.regionalSurtaxEur !== undefined ||
              inspectingPayslip.municipalSurtaxEur !== undefined ||
              inspectingPayslip.ytdGrossEur !== undefined ||
              inspectingPayslip.ytdInpsEur !== undefined ||
              inspectingPayslip.ytdIrpefEur !== undefined) && (
              <div className="rounded-xl border border-stone-200 dark:border-spesa-border p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-stone-600 dark:text-stone-400">
                    Tasse, Pensione & Totali da Inizio Anno
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setGlossaryCategory('fisco');
                      setShowGlossaryModal(true);
                    }}
                    className="text-[11px] font-medium text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap"
                  >
                    Come funzionano tasse e INPS?
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                  {inspectingPayslip.taxableInpsEur !== undefined && (
                    <div className="flex justify-between gap-2 bg-stone-50 dark:bg-spesa-subtle px-2.5 py-2 rounded-lg">
                      <span className="text-stone-500">Base per Pensione INPS</span>
                      <span className="font-mono font-semibold">
                        {formatEur(inspectingPayslip.taxableInpsEur, 2)}
                      </span>
                    </div>
                  )}
                  {inspectingPayslip.taxableIrpefEur !== undefined && (
                    <div className="flex justify-between gap-2 bg-stone-50 dark:bg-spesa-subtle px-2.5 py-2 rounded-lg">
                      <span className="text-stone-500">Base per Tasse IRPEF</span>
                      <span className="font-mono font-semibold">
                        {formatEur(inspectingPayslip.taxableIrpefEur, 2)}
                      </span>
                    </div>
                  )}
                  {inspectingPayslip.irpefGrossEur !== undefined && (
                    <div className="flex justify-between gap-2 bg-stone-50 dark:bg-spesa-subtle px-2.5 py-2 rounded-lg">
                      <span className="text-stone-500">Tassa prima degli sconti</span>
                      <span className="font-mono font-semibold">
                        {formatEur(inspectingPayslip.irpefGrossEur, 2)}
                      </span>
                    </div>
                  )}
                  {inspectingPayslip.irpefDeductionsEur !== undefined && (
                    <div className="flex justify-between gap-2 bg-stone-50 dark:bg-spesa-subtle px-2.5 py-2 rounded-lg">
                      <span className="text-stone-500">Sconto Lavoratore</span>
                      <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-300">
                        -{formatEur(inspectingPayslip.irpefDeductionsEur, 2)}
                      </span>
                    </div>
                  )}
                  {inspectingPayslip.regionalSurtaxEur !== undefined && (
                    <div className="flex justify-between gap-2 bg-stone-50 dark:bg-spesa-subtle px-2.5 py-2 rounded-lg">
                      <span className="text-stone-500">Tassa Regione</span>
                      <span className="font-mono font-semibold">
                        {formatEur(inspectingPayslip.regionalSurtaxEur, 2)}
                      </span>
                    </div>
                  )}
                  {inspectingPayslip.municipalSurtaxEur !== undefined && (
                    <div className="flex justify-between gap-2 bg-stone-50 dark:bg-spesa-subtle px-2.5 py-2 rounded-lg">
                      <span className="text-stone-500">Tassa Comune</span>
                      <span className="font-mono font-semibold">
                        {formatEur(inspectingPayslip.municipalSurtaxEur, 2)}
                      </span>
                    </div>
                  )}
                  {inspectingPayslip.ytdGrossEur !== undefined && (
                    <div className="flex justify-between gap-2 bg-indigo-50/50 dark:bg-indigo-500/5 px-2.5 py-2 rounded-lg">
                      <span className="text-stone-500">Lordo da inizio anno</span>
                      <span className="font-mono font-semibold text-indigo-700 dark:text-indigo-300">
                        {formatEur(inspectingPayslip.ytdGrossEur, 2)}
                      </span>
                    </div>
                  )}
                  {inspectingPayslip.ytdInpsEur !== undefined && (
                    <div className="flex justify-between gap-2 bg-indigo-50/50 dark:bg-indigo-500/5 px-2.5 py-2 rounded-lg">
                      <span className="text-stone-500">INPS da inizio anno</span>
                      <span className="font-mono font-semibold text-indigo-700 dark:text-indigo-300">
                        {formatEur(inspectingPayslip.ytdInpsEur, 2)}
                      </span>
                    </div>
                  )}
                  {inspectingPayslip.ytdIrpefEur !== undefined && (
                    <div className="flex justify-between gap-2 bg-indigo-50/50 dark:bg-indigo-500/5 px-2.5 py-2 rounded-lg">
                      <span className="text-stone-500">Tasse IRPEF da inizio anno</span>
                      <span className="font-mono font-semibold text-indigo-700 dark:text-indigo-300">
                        {formatEur(inspectingPayslip.ytdIrpefEur, 2)}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Leave Balances (Ferie / P.A.R. / ROL / Ex-Festività) */}
            {inspectingPayslip.leaveBalances &&
              (inspectingPayslip.leaveBalances.ferieResiduo !== undefined ||
                inspectingPayslip.leaveBalances.ferieMaturate !== undefined ||
                inspectingPayslip.leaveBalances.rolResiduo !== undefined ||
                inspectingPayslip.leaveBalances.rolMaturate !== undefined ||
                inspectingPayslip.leaveBalances.exFestResiduo !== undefined) && (
                <div className="rounded-xl border border-stone-200 dark:border-spesa-border p-3 space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wide text-stone-600 dark:text-stone-400">
                    Vacanze (Ferie) & Permessi Pagati (P.A.R. / ROL)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {(
                      [
                        inspectingPayslip.leaveBalances.ferieResiduo !== undefined ||
                        inspectingPayslip.leaveBalances.ferieMaturate !== undefined ||
                        inspectingPayslip.leaveBalances.feriePrev !== undefined
                          ? {
                              label: 'Vacanze (Ferie)',
                              residuo: inspectingPayslip.leaveBalances.ferieResiduo,
                              ap: inspectingPayslip.leaveBalances.feriePrev,
                              maturate: inspectingPayslip.leaveBalances.ferieMaturate,
                              godute: inspectingPayslip.leaveBalances.ferieGodute,
                            }
                          : null,
                        inspectingPayslip.leaveBalances.rolResiduo !== undefined ||
                        inspectingPayslip.leaveBalances.rolMaturate !== undefined ||
                        inspectingPayslip.leaveBalances.rolPrev !== undefined
                          ? {
                              label: 'Permessi P.A.R. / ROL',
                              residuo: inspectingPayslip.leaveBalances.rolResiduo,
                              ap: inspectingPayslip.leaveBalances.rolPrev,
                              maturate: inspectingPayslip.leaveBalances.rolMaturate,
                              godute: inspectingPayslip.leaveBalances.rolGodute,
                            }
                          : null,
                        inspectingPayslip.leaveBalances.exFestResiduo !== undefined
                          ? {
                              label: 'Ex-Festività',
                              residuo: inspectingPayslip.leaveBalances.exFestResiduo,
                              ap: undefined,
                              maturate: undefined,
                              godute: undefined,
                            }
                          : null,
                      ] as const
                    ).map((item) =>
                      item ? (
                        <div
                          key={item.label}
                          className="rounded-lg bg-stone-50 dark:bg-spesa-subtle border border-stone-200/80 dark:border-spesa-border p-2.5 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-stone-800 dark:text-stone-200">
                              {item.label}
                            </span>
                            <span className="font-mono font-bold text-sky-700 dark:text-sky-300">
                              {item.residuo ?? '—'} {inspectingPayslip.leaveBalances?.unit || ''} rimaste
                            </span>
                          </div>
                          {(item.ap !== undefined ||
                            item.maturate !== undefined ||
                            item.godute !== undefined) && (
                            <div className="text-[10px] font-mono text-stone-500 flex flex-wrap gap-x-2.5 gap-y-1">
                              {item.ap !== undefined && <span>Anno scorso: {item.ap}</span>}
                              {item.maturate !== undefined && <span>Maturate: {item.maturate}</span>}
                              {item.godute !== undefined && <span>Usate: {item.godute}</span>}
                            </div>
                          )}
                        </div>
                      ) : null
                    )}
                  </div>
                  <p className="text-[10px] text-stone-500 dark:text-stone-400 pt-0.5">
                    Conto semplice: ore/giorni avanzati dall’anno scorso + quelli maturati quest’anno − quelli già usati = quello che ti resta da fare!
                  </p>
                </div>
              )}

            {/* Personal Notes (only editable annotation) */}
            {!readOnly ? (
              <form onSubmit={handleSaveInspectNote} className="space-y-1.5 pt-1">
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-stone-600 dark:text-stone-400">
                    Nota personale (opzionale — non modifica i dati certificati PDF)
                  </span>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={inspectNoteDraft}
                      onChange={(e) => setInspectNoteDraft(e.target.value)}
                      placeholder="es. Rimborso spese trasferta, premio produzione..."
                      className="flex-1 min-w-0 min-h-[44px] sm:min-h-[36px] px-3 py-2 text-base sm:text-xs rounded-xl sm:rounded-lg border border-stone-300 dark:border-spesa-border-strong bg-white dark:bg-spesa-subtle text-stone-900 dark:text-stone-100"
                    />
                    <button
                      type="submit"
                      disabled={savingInspectNote}
                      className="min-h-[44px] sm:min-h-[36px] px-3.5 py-2 rounded-xl sm:rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs inline-flex items-center gap-1 shrink-0 whitespace-nowrap"
                    >
                      {savingInspectNote && <Loader2 className="w-3 h-3 animate-spin" />}
                      Salva nota
                    </button>
                  </div>
                </label>
              </form>
            ) : (
              inspectingPayslip.notes && (
                <div className="text-[11px] text-stone-600 dark:text-stone-400">
                  <strong>Note:</strong> {inspectingPayslip.notes}
                </div>
              )
            )}
          </div>

          <div className="px-4 sm:px-5 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:py-3 border-t border-stone-200 dark:border-spesa-border flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setInspectingPayslipId(null)}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-0 px-4 py-2 rounded-xl sm:rounded-lg bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-xs font-semibold"
            >
              Chiudi
            </button>
          </div>
        </SwipeableSheet>
      )}

      {/* Sheet: Radiografia Completa CU / CUD */}
      {inspectingCuDoc && (
        <SwipeableSheet
          onDismiss={() => setInspectingCuDocId(null)}
          mobileBreakpoint="sm"
          portal
          backdropClassName="fixed inset-0 z-[85] flex items-end sm:items-center justify-center p-0 sm:p-4 safe-sheet-backdrop bg-stone-950/60 backdrop-blur-xs"
          sheetClassName="w-full sm:max-w-4xl max-h-[min(92dvh,100%)] flex flex-col rounded-t-3xl sm:rounded-2xl border-t sm:border border-stone-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card shadow-2xl overflow-hidden"
        >
          <div className="sm:hidden pt-2.5 pb-0.5 flex justify-center shrink-0">
            <div className="w-10 h-1.5 rounded-full bg-stone-300 dark:bg-spesa-border-strong" />
          </div>
          <div className="px-4 sm:px-5 py-3.5 border-b border-stone-200 dark:border-spesa-border flex items-start sm:items-center justify-between gap-3 shrink-0">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100 truncate">
                  Radiografia Completa · {inspectingCuDoc.title}
                </h3>
                {inspectingCuRal && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-300/70 dark:border-amber-500/25 shrink-0">
                    Anno redditi {inspectingCuRal.year}
                  </span>
                )}
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 shrink-0">
                  <Lock className="w-2.5 h-2.5" />
                  Dato certificato non modificabile
                </span>
              </div>
              <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate mt-0.5">
                {[
                  inspectingCuRal?.company || inspectingCuDoc.provider,
                  formatCedolinoHolderLabel(activeHolder),
                  inspectingCuRal?.workedDays ? `${inspectingCuRal.workedDays} giorni lavorati` : undefined,
                  inspectingCuDoc.issueDate ? `Data doc. ${inspectingCuDoc.issueDate}` : undefined,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
            <button
              type="button"
              aria-label="Chiudi radiografia CU"
              onClick={() => setInspectingCuDocId(null)}
              className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 -mr-1.5 sm:mr-0 inline-flex items-center justify-center p-1.5 rounded-xl sm:rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {((!readOnly && inspectingCuDoc.attachmentKey) || onOpenDocuments) && (
            <div className="px-4 sm:px-5 py-2 border-b border-stone-200/80 dark:border-spesa-border bg-stone-50/70 dark:bg-spesa-subtle flex flex-wrap items-center justify-between gap-2 shrink-0">
              <span className="text-[11px] text-stone-500 dark:text-stone-400">
                Riepilogo annuale ufficiale spiegato in italiano semplice.
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {!readOnly && inspectingCuDoc.attachmentKey && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      const id = inspectingCuDoc.id;
                      setInspectingCuDocId(null);
                      setInteractiveCuDocId(id);
                    }}
                    className="min-h-[40px] sm:min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded-xl sm:rounded-lg border border-emerald-500/40 bg-emerald-600/10 dark:bg-emerald-400/15 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600/18 transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Spiega sul PDF</span>
                  </button>
                )}
                {onOpenDocuments && (
                  <button
                    type="button"
                    onClick={() => {
                      setInspectingCuDocId(null);
                      onOpenDocuments();
                    }}
                    className="min-h-[40px] sm:min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-xl sm:rounded-lg border border-sky-200 dark:border-sky-500/30 bg-sky-50/80 dark:bg-sky-500/10 text-[11px] font-semibold text-sky-700 dark:text-sky-300"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>Apri in Documenti</span>
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-4 space-y-4 text-xs">
            {inspectingCuRal ? (() => {
              const r = inspectingCuRal;
              const totalIrpefAndAddiz =
                Math.round(
                  ((r.irpefPaidEur ?? 0) +
                    (r.regionalSurtaxEur ?? 0) +
                    (r.municipalSurtaxEur ?? 0)) *
                    100
                ) / 100;
              const totalTfr =
                Math.round(
                  ((r.tfrAccruedAziendaEur ?? 0) + (r.tfrAccruedFondoEur ?? 0)) * 100
                ) / 100;
              const equationBase =
                r.ralEur > 0 ? r.ralEur : r.taxableIrpefEur ?? 0;
              const boxes: Array<{
                box: string;
                title: string;
                amountLabel: string;
                toneClass: string;
                explanation: string;
              }> = [
                ...(r.ralEur > 0
                  ? [
                      {
                        box: 'Punto 4 / 18 INPS',
                        title: 'RAL / Imponibile Previdenziale INPS',
                        amountLabel: formatEur(r.ralEur, 2),
                        toneClass: 'text-sky-700 dark:text-sky-300',
                        explanation:
                          'È il tuo stipendio lordo annuo prima di togliere i contributi pensione INPS (circa 9,19%) e le tasse IRPEF. Su questa cifra si calcola la tua futura pensione.',
                      },
                    ]
                  : []),
                ...(r.taxableIrpefEur !== undefined
                  ? [
                      {
                        box: 'Punto 1 / 2',
                        title: 'Redditi di lavoro dipendente (Imponibile IRPEF)',
                        amountLabel: formatEur(r.taxableIrpefEur, 2),
                        toneClass: 'text-stone-900 dark:text-stone-100',
                        explanation:
                          'È il lordo fiscale dell’anno su cui lo Stato calcola l’IRPEF (corrisponde circa alla RAL meno i contributi INPS già pagati da te). Va nel modello 730/Redditi.',
                      },
                    ]
                  : []),
                ...(r.inpsWorkerEur !== undefined && r.inpsWorkerEur > 0
                  ? [
                      {
                        box: 'Punti 5 / 6 INPS',
                        title: 'Contributi Pensione INPS trattenuti a te',
                        amountLabel: `-${formatEur(r.inpsWorkerEur, 2)}`,
                        toneClass: 'text-sky-700 dark:text-sky-300',
                        explanation:
                          'Soldi trattenuti durante l’anno e versati all’INPS (o gestione pubblica ex-INPDAP) per costruire il tuo montante pensionistico personale.',
                      },
                    ]
                  : []),
                ...(r.irpefGrossEur !== undefined
                  ? [
                      {
                        box: 'Punto 361',
                        title: 'IRPEF Lorda (tassa prima degli sconti)',
                        amountLabel: formatEur(r.irpefGrossEur, 2),
                        toneClass: 'text-stone-700 dark:text-stone-300',
                        explanation:
                          'L’imposta calcolata a scaglioni sul tuo reddito (Punto 1/2) prima di applicare le detrazioni fiscali per lavoro dipendente o familiari.',
                      },
                    ]
                  : []),
                ...(r.irpefDeductionsEur !== undefined
                  ? [
                      {
                        box: 'Punto 374',
                        title: 'Totale Detrazioni Fiscali applicate',
                        amountLabel: `-${formatEur(r.irpefDeductionsEur, 2)}`,
                        toneClass: 'text-emerald-700 dark:text-emerald-300',
                        explanation:
                          'Lo sconto fiscale riconosciuto dallo Stato in base ai giorni lavorati e al reddito (Art. 13 TUIR). Abbassa direttamente l’IRPEF che devi pagare.',
                      },
                    ]
                  : []),
                ...(r.irpefPaidEur !== undefined
                  ? [
                      {
                        box: 'Punto 21',
                        title: 'Ritenute IRPEF pagate nell’anno',
                        amountLabel: `-${formatEur(r.irpefPaidEur, 2)}`,
                        toneClass: 'text-rose-600 dark:text-rose-400',
                        explanation:
                          'L’IRPEF netta effettivamente trattenuta dal datore di lavoro in busta paga dopo aver applicato gli sconti (Punto 361 − Punto 374).',
                      },
                    ]
                  : []),
                ...(r.regionalSurtaxEur !== undefined && r.regionalSurtaxEur > 0
                  ? [
                      {
                        box: 'Punto 22',
                        title: 'Addizionale Regionale IRPEF',
                        amountLabel: `-${formatEur(r.regionalSurtaxEur, 2)}`,
                        toneClass: 'text-rose-600 dark:text-rose-400',
                        explanation:
                          'Quota di imposta destinata alla tua Regione per finanziare sanità, trasporti e servizi regionali.',
                      },
                    ]
                  : []),
                ...(r.municipalSurtaxEur !== undefined && r.municipalSurtaxEur > 0
                  ? [
                      {
                        box: 'Punti 26 / 27',
                        title: 'Addizionale Comunale IRPEF (saldo + acconto)',
                        amountLabel: `-${formatEur(r.municipalSurtaxEur, 2)}`,
                        toneClass: 'text-rose-600 dark:text-rose-400',
                        explanation:
                          'Quota di imposta destinata al tuo Comune di residenza (trattenuta a rate nei cedolini).',
                      },
                    ]
                  : []),
                ...(r.trattamentoIntegrativoEur !== undefined && r.trattamentoIntegrativoEur > 0
                  ? [
                      {
                        box: 'Punto 391',
                        title: 'Trattamento Integrativo erogato',
                        amountLabel: `+${formatEur(r.trattamentoIntegrativoEur, 2)}`,
                        toneClass: 'text-emerald-700 dark:text-emerald-300',
                        explanation:
                          'Bonus netto in busta paga riconosciuto dallo Stato per i redditi entro le soglie di legge.',
                      },
                    ]
                  : []),
                ...(r.tfrAccruedAziendaEur !== undefined && r.tfrAccruedAziendaEur > 0
                  ? [
                      {
                        box: 'Punti 806–810',
                        title: 'TFR maturato rimasto in Azienda / Tesoreria',
                        amountLabel: `+${formatEur(r.tfrAccruedAziendaEur, 2)}`,
                        toneClass: 'text-amber-700 dark:text-amber-300',
                        explanation:
                          'Liquidazione maturata fino all’anno della CU e accantonata in azienda (o Tesoreria INPS): non è tassata finché non viene liquidata.',
                      },
                    ]
                  : []),
                ...(r.tfrAccruedFondoEur !== undefined && r.tfrAccruedFondoEur > 0
                  ? [
                      {
                        box: 'Punti 811–813',
                        title: 'TFR versato al Fondo Pensione',
                        amountLabel: `+${formatEur(r.tfrAccruedFondoEur, 2)}`,
                        toneClass: 'text-amber-700 dark:text-amber-300',
                        explanation:
                          'Quota del TFR di quest’anno trasferita direttamente nella tua posizione di previdenza complementare.',
                      },
                    ]
                  : []),
                ...(r.healthFundEur !== undefined && r.healthFundEur > 0
                  ? [
                      {
                        box: 'Punto 441',
                        title: 'Contributi Assistenza Sanitaria Integrativa',
                        amountLabel: formatEur(r.healthFundEur, 2),
                        toneClass: 'text-teal-700 dark:text-teal-300',
                        explanation:
                          'Quota di polizza sanitaria aziendale (es. Metasalute / Fondo Est) che non fa reddito tassabile fino al limite di legge.',
                      },
                    ]
                  : []),
                ...(r.welfareBenefitEur !== undefined && r.welfareBenefitEur > 0
                  ? [
                      {
                        box: 'Punto 474',
                        title: 'Fringe Benefit & Welfare Esentasse',
                        amountLabel: formatEur(r.welfareBenefitEur, 2),
                        toneClass: 'text-emerald-700 dark:text-emerald-300',
                        explanation:
                          'Buoni spesa, rimborsi bollette o premi welfare ricevuti senza pagare IRPEF né contributi.',
                      },
                    ]
                  : []),
              ];

              return (
                <>
                  {/* Annual equation */}
                  {equationBase > 0 && r.netAnnualEur !== undefined && (
                    <div className="rounded-xl border border-stone-200 dark:border-spesa-border bg-stone-50/80 dark:bg-spesa-subtle px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-stone-700 dark:text-stone-300">
                        Conto semplice dell’anno {r.year}:
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5 font-mono font-semibold tabular-nums">
                        <span className="px-2 py-0.5 rounded bg-sky-100/80 dark:bg-sky-500/15 text-sky-800 dark:text-sky-300">
                          +{formatEur(equationBase, 2)} lordo
                        </span>
                        {r.inpsWorkerEur !== undefined && r.inpsWorkerEur > 0 && (
                          <>
                            <span className="text-stone-400">−</span>
                            <span className="px-2 py-0.5 rounded bg-sky-100/80 dark:bg-sky-500/15 text-sky-800 dark:text-sky-300">
                              {formatEur(r.inpsWorkerEur, 2)} INPS
                            </span>
                          </>
                        )}
                        <span className="text-stone-400">−</span>
                        <span className="px-2 py-0.5 rounded bg-rose-100/80 dark:bg-rose-500/15 text-rose-800 dark:text-rose-300">
                          {formatEur(totalIrpefAndAddiz, 2)} tasse
                        </span>
                        <span className="text-stone-400">=</span>
                        <span className="px-2 py-0.5 rounded bg-emerald-100/80 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 font-bold">
                          {formatEur(r.netAnnualEur, 2)} netti
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Highlight KPI Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                    <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-500/25 bg-emerald-50/60 dark:bg-emerald-500/5 p-2.5">
                      <div className="text-[10px] uppercase tracking-wide font-semibold text-emerald-700 dark:text-emerald-300">
                        Netto Annuo CU
                      </div>
                      <div className="text-base font-bold font-mono tabular-nums text-stone-900 dark:text-stone-100 mt-0.5">
                        {formatEur(r.netAnnualEur, 2)}
                      </div>
                    </div>
                    <div className="rounded-xl border border-sky-200/80 dark:border-sky-500/25 bg-sky-50/60 dark:bg-sky-500/5 p-2.5">
                      <div className="text-[10px] uppercase tracking-wide font-semibold text-sky-700 dark:text-sky-300">
                        RAL / Imp. INPS
                      </div>
                      <div className="text-base font-bold font-mono tabular-nums text-stone-900 dark:text-stone-100 mt-0.5">
                        {formatEur(r.ralEur, 2)}
                      </div>
                    </div>
                    <div className="rounded-xl border border-stone-200 dark:border-spesa-border bg-stone-50/80 dark:bg-spesa-subtle p-2.5">
                      <div className="text-[10px] uppercase tracking-wide font-semibold text-stone-600 dark:text-stone-300">
                        Imp. IRPEF (P. 1/2)
                      </div>
                      <div className="text-base font-bold font-mono tabular-nums text-stone-900 dark:text-stone-100 mt-0.5">
                        {formatEur(r.taxableIrpefEur, 2)}
                      </div>
                    </div>
                    <div className="rounded-xl border border-rose-200/80 dark:border-rose-500/25 bg-rose-50/60 dark:bg-rose-500/5 p-2.5">
                      <div className="text-[10px] uppercase tracking-wide font-semibold text-rose-700 dark:text-rose-300">
                        IRPEF + Addiz.
                      </div>
                      <div className="text-base font-bold font-mono tabular-nums text-stone-900 dark:text-stone-100 mt-0.5">
                        {formatEur(totalIrpefAndAddiz, 2)}
                      </div>
                    </div>
                    <div className="rounded-xl border border-sky-200/80 dark:border-sky-500/25 bg-sky-50/60 dark:bg-sky-500/5 p-2.5">
                      <div className="text-[10px] uppercase tracking-wide font-semibold text-sky-700 dark:text-sky-300">
                        INPS Lavoratore
                      </div>
                      <div className="text-base font-bold font-mono tabular-nums text-stone-900 dark:text-stone-100 mt-0.5">
                        {formatEur(r.inpsWorkerEur, 2)}
                      </div>
                    </div>
                    <div className="rounded-xl border border-amber-200/80 dark:border-amber-500/25 bg-amber-50/60 dark:bg-amber-500/5 p-2.5">
                      <div className="text-[10px] uppercase tracking-wide font-semibold text-amber-700 dark:text-amber-300">
                        TFR (P. 806–813)
                      </div>
                      <div className="text-base font-bold font-mono tabular-nums text-stone-900 dark:text-stone-100 mt-0.5">
                        {totalTfr > 0 ? formatEur(totalTfr, 2) : '—'}
                      </div>
                    </div>
                  </div>

                  {/* Detailed plain-Italian box-by-box breakdown */}
                  <div className="rounded-xl border border-stone-200 dark:border-spesa-border overflow-hidden">
                    <div className="px-3.5 py-2.5 bg-stone-50 dark:bg-spesa-subtle border-b border-stone-200 dark:border-spesa-border flex items-center justify-between gap-2">
                      <span className="font-bold text-stone-800 dark:text-stone-200">
                        Ogni Casella della CU Spiegata ({boxes.length})
                      </span>
                      <span className="text-[10px] text-stone-500">
                        Estratta automaticamente dal PDF
                      </span>
                    </div>
                    <div className="divide-y divide-stone-100 dark:divide-spesa-border">
                      {boxes.map((item) => (
                        <div key={item.box} className="p-3 sm:px-3.5 space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-stone-100 dark:bg-spesa-strong text-stone-700 dark:text-stone-300 shrink-0">
                                {item.box}
                              </span>
                              <span className="font-semibold text-stone-900 dark:text-stone-100">
                                {item.title}
                              </span>
                            </div>
                            <span
                              className={`font-mono font-bold tabular-nums shrink-0 ${item.toneClass}`}
                            >
                              {item.amountLabel}
                            </span>
                          </div>
                          <p className="text-[11px] text-stone-600 dark:text-stone-400 leading-relaxed">
                            {item.explanation}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              );
            })() : (
              <div className="rounded-xl border border-dashed border-stone-300 dark:border-spesa-border-strong p-5 text-center space-y-2">
                <p className="font-semibold text-stone-700 dark:text-stone-300">
                  Dati numerici della CU non ancora associati a questo profilo.
                </p>
                <p className="text-[11px] text-stone-500 dark:text-stone-400">
                  Puoi comunque aprire la vista interattiva <strong>Spiega sul PDF</strong> per
                  leggere tutte le caselle direttamente sulle pagine originali.
                </p>
                {inspectingCuDoc.notes && (
                  <p className="text-[11px] font-mono text-stone-600 dark:text-stone-300">
                    {inspectingCuDoc.notes}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="px-4 sm:px-5 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:py-3 border-t border-stone-200 dark:border-spesa-border flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setInspectingCuDocId(null)}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-0 px-4 py-2 rounded-xl sm:rounded-lg bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-xs font-semibold"
            >
              Chiudi
            </button>
          </div>
        </SwipeableSheet>
      )}

      {/* Modal: Career & Pension Profile */}
      {showProfileModal && (
        <SwipeableSheet
          onDismiss={() => {
            if (!savingProfile) setShowProfileModal(false);
          }}
          disabled={savingProfile}
          mobileBreakpoint="sm"
          portal
          asForm
          onSubmit={handleSubmitProfile}
          backdropClassName="fixed inset-0 z-[85] flex items-end sm:items-center justify-center p-0 sm:p-4 safe-sheet-backdrop bg-stone-950/60 backdrop-blur-xs"
          sheetClassName="w-full sm:max-w-2xl max-h-[min(92dvh,100%)] flex flex-col rounded-t-3xl sm:rounded-2xl border-t sm:border border-stone-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card shadow-2xl overflow-hidden"
        >
          <div className="sm:hidden pt-2.5 pb-0.5 flex justify-center shrink-0">
            <div className="w-10 h-1.5 rounded-full bg-stone-300 dark:bg-spesa-border-strong" />
          </div>
          <div className="px-4 sm:px-5 py-3.5 border-b border-stone-200 dark:border-spesa-border flex items-center justify-between shrink-0">
              <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                Profilo Lavoro & Parametri Pensione · {formatCedolinoHolderLabel(activeHolder)}
              </h3>
              <button
                type="button"
                aria-label="Chiudi profilo lavoro"
                onClick={() => setShowProfileModal(false)}
                className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 -mr-1.5 sm:mr-0 inline-flex items-center justify-center p-1.5 rounded-xl sm:rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4 text-xs">
              <div className="rounded-xl border border-sky-200 dark:border-sky-500/30 bg-sky-50/70 dark:bg-sky-500/10 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-sky-900 dark:text-sky-200">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-sky-600 dark:text-sky-400" />
                  <div className="text-[11px] leading-relaxed">
                    <strong>Tutto estratto dai tuoi PDF:</strong> anagrafica, contratto, scatti,
                    RAL, contributi INPS e fondo pensione vengono letti in locale dai documenti
                    (Codice Fiscale, Cedolini, CU, Estratto Conto INPS e Prospetto Fondo). Qui
                    regoli solo le ipotesi future della simulazione.
                  </div>
                </div>
                {onUploadOfficialCareerDocument && (
                  <button
                    type="button"
                    disabled={uploadingOfficialDocs}
                    onClick={triggerOfficialCareerFilePicker}
                    className="w-full sm:w-auto min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl sm:rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs sm:text-[11px] font-semibold shrink-0"
                  >
                    {uploadingOfficialDocs ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <FileUp className="w-3.5 h-3.5" />
                    )}
                    <span>Carica PDF</span>
                  </button>
                )}
              </div>

              {/* Read-only PDF / CF derived identity & contract summary */}
              <div className="rounded-xl border border-stone-200 dark:border-spesa-border bg-stone-50/70 dark:bg-spesa-subtle p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-stone-600 dark:text-stone-400">
                    Identità & Contratto (Solo Lettura da Documenti)
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded bg-stone-200/70 dark:bg-spesa-strong text-stone-600 dark:text-stone-300">
                    <Lock className="w-2.5 h-2.5 text-sky-500" />
                    Auto-calcolato
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  <div className="rounded-lg border border-stone-200/80 dark:border-spesa-border bg-white dark:bg-spesa-card px-2.5 py-2 space-y-0.5">
                    <div className="text-[10px] text-stone-500">Anno Nascita</div>
                    <div className="font-mono font-bold text-stone-900 dark:text-stone-100">
                      {profileDraft.birthYear} ({analytics.currentAge} anni)
                    </div>
                    <div className="text-[10px] text-sky-700 dark:text-sky-300 truncate">
                      {activeProfileLocks.birthYear?.sourceLabel || 'Da Codice Fiscale / profilo'}
                    </div>
                  </div>

                  <div className="rounded-lg border border-stone-200/80 dark:border-spesa-border bg-white dark:bg-spesa-card px-2.5 py-2 space-y-0.5">
                    <div className="text-[10px] text-stone-500">Genere (Requisito INPS)</div>
                    <div className="font-semibold text-stone-900 dark:text-stone-100">
                      {profileDraft.gender === 'F' ? 'Donna (41a 10m ant.)' : 'Uomo (42a 10m ant.)'}
                    </div>
                    <div className="text-[10px] text-sky-700 dark:text-sky-300 truncate">
                      {activeProfileLocks.gender?.sourceLabel || 'Da Codice Fiscale / profilo'}
                    </div>
                  </div>

                  <div className="rounded-lg border border-stone-200/80 dark:border-spesa-border bg-white dark:bg-spesa-card px-2.5 py-2 space-y-0.5">
                    <div className="text-[10px] text-stone-500">
                      {isTeacherPa ? 'Inizio Carriera / Ruolo' : 'Inizio Lavoro'}
                    </div>
                    <div className="font-mono font-bold text-stone-900 dark:text-stone-100">
                      Dal {profileDraft.workStartYear}
                    </div>
                    <div className="text-[10px] text-sky-700 dark:text-sky-300 truncate">
                      {activeProfileLocks.workStartYear?.sourceLabel || 'Da Estratto INPS / Cedolini'}
                    </div>
                  </div>

                  <div className="rounded-lg border border-stone-200/80 dark:border-spesa-border bg-white dark:bg-spesa-card px-2.5 py-2 space-y-0.5">
                    <div className="text-[10px] text-stone-500">
                      {isTeacherPa ? 'Ente / Amministrazione' : 'Azienda'}
                    </div>
                    <div className="font-semibold text-stone-900 dark:text-stone-100 truncate">
                      {profileDraft.companyName ||
                        (isTeacherPa ? 'Ministero Istruzione e Merito (NoiPA)' : 'Da cedolino PDF')}
                    </div>
                    <div className="text-[10px] text-sky-700 dark:text-sky-300 truncate">
                      {activeProfileLocks.companyName?.sourceLabel || 'Automatico da PDF'}
                    </div>
                  </div>

                  <div className="rounded-lg border border-stone-200/80 dark:border-spesa-border bg-white dark:bg-spesa-card px-2.5 py-2 space-y-0.5">
                    <div className="text-[10px] text-stone-500">CCNL & Mensilità</div>
                    <div className="font-semibold text-stone-900 dark:text-stone-100 truncate">
                      {profileDraft.ccnlName || (isTeacherPa ? 'Istruzione e Ricerca' : '—')} ·{' '}
                      {profileDraft.mensilitaCount} mens.
                    </div>
                    <div className="text-[10px] text-sky-700 dark:text-sky-300 truncate">
                      {activeProfileLocks.ccnlName?.sourceLabel || 'Automatico da PDF'}
                    </div>
                  </div>

                  <div className="rounded-lg border border-stone-200/80 dark:border-spesa-border bg-white dark:bg-spesa-card px-2.5 py-2 space-y-0.5">
                    <div className="text-[10px] text-stone-500">
                      {isTeacherPa ? 'Qualifica / Fascia' : 'Contratto & Livello'}
                    </div>
                    <div className="font-semibold text-stone-900 dark:text-stone-100 truncate">
                      {formatContractTypeLabel(profileDraft.contractType)}
                      {profileDraft.currentLevel ? ` · ${profileDraft.currentLevel}` : ''}
                    </div>
                    <div className="text-[10px] text-sky-700 dark:text-sky-300 truncate">
                      {activeProfileLocks.currentLevel?.sourceLabel ||
                        activeProfileLocks.contractType?.sourceLabel ||
                        'Automatico da PDF'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Read-only INPS & Previdenza PDF Summary */}
              <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-500/25 bg-indigo-50/40 dark:bg-indigo-500/5 p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold text-indigo-800 dark:text-indigo-200">
                    Posizione INPS, TFS/TFR & Fondo (Da Documenti PDF)
                  </div>
                  <span className="text-[10px] font-mono text-indigo-700 dark:text-indigo-300">
                    {analytics.annualSeries.length} anni RAL · {holderPayslips.length} cedolini
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                  <div className="rounded-lg border border-indigo-200/70 dark:border-indigo-500/25 bg-white dark:bg-spesa-card px-2.5 py-2 space-y-0.5">
                    <div className="text-[10px] text-stone-500">Montante INPS</div>
                    <div className="font-mono font-bold text-indigo-700 dark:text-indigo-300">
                      {profileDraft.priorInpsMontanteEur > 0
                        ? formatEur(profileDraft.priorInpsMontanteEur, 0)
                        : `${formatEur(analytics.currentEstimatedInpsMontanteEur, 0)} (stima)`}
                    </div>
                    <div className="text-[10px] text-stone-500 truncate">
                      {profileDraft.inpsSourceDocLabel ||
                        (profileDraft.priorInpsMontanteEur > 0
                          ? 'Da Estratto Conto INPS'
                          : 'Calcolato in automatico')}
                    </div>
                  </div>
                  <div className="rounded-lg border border-indigo-200/70 dark:border-indigo-500/25 bg-white dark:bg-spesa-card px-2.5 py-2 space-y-0.5">
                    <div className="text-[10px] text-stone-500">Contributi INPS rilevati</div>
                    <div className="font-mono font-bold text-indigo-700 dark:text-indigo-300">
                      {profileDraft.inpsTotalContributiveYears
                        ? `${profileDraft.inpsTotalContributiveYears} anni`
                        : `${analytics.totalContributiveYearsToday} anni (stima)`}
                    </div>
                    <div className="text-[10px] text-stone-500 truncate">
                      {profileDraft.inpsMontanteRefDate
                        ? `Aggiornato al ${profileDraft.inpsMontanteRefDate}`
                        : `Dal ${profileDraft.workStartYear}`}
                    </div>
                  </div>
                  <div className="rounded-lg border border-indigo-200/70 dark:border-indigo-500/25 bg-white dark:bg-spesa-card px-2.5 py-2 space-y-0.5">
                    <div className="text-[10px] text-stone-500">
                      {isTeacherPa ? 'TFS / Fondo Espero' : 'Destinazione TFR & Saldo'}
                    </div>
                    <div className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                      {profileDraft.fondoPensioneBalanceEur > 0
                        ? formatEur(profileDraft.fondoPensioneBalanceEur, 0)
                        : analytics.latestTfrFundTotalEur !== null
                          ? formatEur(analytics.latestTfrFundTotalEur, 0)
                          : profileDraft.tfrDestination === 'fondo_pensione'
                            ? profileDraft.fondoPensioneName ||
                              (isTeacherPa ? 'Fondo Espero' : 'Fondo Pensione')
                            : isTeacherPa
                              ? 'TFS / TFR Statale INPS'
                              : profileDraft.tfrDestination === 'inps_tesoreria'
                                ? 'INPS Tesoreria'
                                : 'In Azienda'}
                    </div>
                    <div className="text-[10px] text-stone-500 truncate">
                      {profileDraft.fondoSourceDocLabel ||
                        profileDraft.fondoPensioneName ||
                        (isTeacherPa ? 'Da NoiPA / Prospetto Espero' : 'Da Cedolino / Prospetto')}
                    </div>
                  </div>
                </div>
              </div>

              {/* Editable Future Simulation Assumptions ONLY */}
              <div className="rounded-xl border border-stone-200 dark:border-spesa-border p-3.5 space-y-3">
                <div>
                  <div className="font-bold text-stone-800 dark:text-stone-200">
                    Ipotesi Future per il Simulatore Pensione
                  </div>
                  <p className="text-[10px] text-stone-500 dark:text-stone-400">
                    Questi valori non esistono nei documenti perché riguardano scelte e scenari futuri.
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <label className="space-y-1">
                    <span className="font-semibold text-stone-700 dark:text-stone-300">
                      Età Pensione Target
                    </span>
                    <input
                      type="number"
                      min={58}
                      max={72}
                      value={profileDraft.targetRetirementAge}
                      onChange={(e) =>
                        setProfileDraft((p) => ({
                          ...p,
                          targetRetirementAge: Number(e.target.value) || 67,
                        }))
                      }
                      className="w-full min-h-[44px] sm:min-h-0 px-2.5 py-2 text-base sm:text-xs rounded-xl sm:rounded-lg border border-stone-300 dark:border-spesa-border-strong bg-white dark:bg-spesa-subtle text-stone-900 dark:text-stone-100 font-mono"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-stone-600 dark:text-stone-400">Crescita RAL %</span>
                    <input
                      type="number"
                      step="0.2"
                      min={-5}
                      max={15}
                      value={profileDraft.expectedSalaryGrowthPct}
                      onChange={(e) =>
                        setProfileDraft((p) => ({
                          ...p,
                          expectedSalaryGrowthPct: Number(e.target.value) || 0,
                        }))
                      }
                      className="w-full min-h-[44px] sm:min-h-0 px-2.5 py-2 text-base sm:text-xs rounded-xl sm:rounded-lg border border-stone-300 dark:border-spesa-border-strong bg-white dark:bg-spesa-subtle text-stone-900 dark:text-stone-100 font-mono"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-stone-600 dark:text-stone-400">Rendimento Fondo %</span>
                    <input
                      type="number"
                      step="0.5"
                      min={0}
                      max={15}
                      value={profileDraft.expectedFundYieldPct}
                      onChange={(e) =>
                        setProfileDraft((p) => ({
                          ...p,
                          expectedFundYieldPct: Number(e.target.value) || 0,
                        }))
                      }
                      className="w-full min-h-[44px] sm:min-h-0 px-2.5 py-2 text-base sm:text-xs rounded-xl sm:rounded-lg border border-stone-300 dark:border-spesa-border-strong bg-white dark:bg-spesa-subtle text-stone-900 dark:text-stone-100 font-mono"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-stone-600 dark:text-stone-400">
                      {isTeacherPa ? 'Extra Fondo Espero %' : 'Extra Fondo %'}
                    </span>
                    <input
                      type="number"
                      step="0.5"
                      min={0}
                      max={20}
                      value={profileDraft.fondoPensioneExtraPct}
                      onChange={(e) =>
                        setProfileDraft((p) => ({
                          ...p,
                          fondoPensioneExtraPct: Number(e.target.value) || 0,
                        }))
                      }
                      className="w-full min-h-[44px] sm:min-h-0 px-2.5 py-2 text-base sm:text-xs rounded-xl sm:rounded-lg border border-stone-300 dark:border-spesa-border-strong bg-white dark:bg-spesa-subtle text-stone-900 dark:text-stone-100 font-mono"
                    />
                  </label>
                </div>
              </div>
            </div>
            <div className="px-4 sm:px-5 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:py-3 border-t border-stone-200 dark:border-spesa-border flex justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowProfileModal(false)}
                className="flex-1 sm:flex-none min-h-[44px] sm:min-h-0 px-3.5 py-2 rounded-xl sm:rounded-lg border border-stone-200 dark:border-spesa-border-strong text-xs font-semibold text-stone-600 dark:text-stone-300"
              >
                Annulla
              </button>
              <button
                type="submit"
                disabled={savingProfile}
                className="flex-1 sm:flex-none min-h-[44px] sm:min-h-0 px-4 py-2 rounded-xl sm:rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                {savingProfile && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Salva Profilo</span>
              </button>
            </div>
        </SwipeableSheet>
      )}

      {/* Delete confirmation modal */}
      {pendingDeleteId && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center bg-stone-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl border border-stone-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card p-5 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
              <div className="space-y-2">
                <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                  Eliminare {pendingDeleteId.label}?
                </h3>
                {pendingDeleteId.deleteType === 'official_doc' ? (
                  <p className="text-xs text-stone-600 dark:text-stone-400">
                    Verrà eliminato il PDF originale da Documenti e rimosso dall’archivio di Lavoro.
                  </p>
                ) : pendingDeleteId.sourceDocId && onDeleteSourceDocument ? (
                  <>
                    <p className="text-xs text-stone-600 dark:text-stone-400">
                      {alsoDeleteSourceDoc
                        ? 'Verrà rimossa la busta paga da Lavoro e anche il PDF originale archiviato in Documenti.'
                        : 'Verrà rimosso solo il record dai grafici di Lavoro (il PDF in Documenti resterà archiviato).'}
                    </p>
                    <label className="flex items-center gap-2 pt-1 text-xs font-medium text-stone-700 dark:text-stone-200 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={alsoDeleteSourceDoc}
                        onChange={(e) => setAlsoDeleteSourceDoc(e.target.checked)}
                        className="h-4 w-4 rounded border-stone-300 dark:border-spesa-border-strong text-rose-600 focus:ring-rose-500"
                      />
                      <span>Elimina anche il PDF originale da Documenti</span>
                    </label>
                  </>
                ) : (
                  <p className="text-xs text-stone-600 dark:text-stone-400">
                    Verrà rimosso solo il record statistico da Lavoro.
                  </p>
                )}
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setPendingDeleteId(null)}
                className="flex-1 sm:flex-none min-h-[44px] sm:min-h-0 px-3.5 py-2 rounded-xl sm:rounded-lg border border-stone-200 dark:border-spesa-border-strong text-xs font-semibold text-stone-600 dark:text-stone-300"
              >
                Annulla
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="flex-1 sm:flex-none min-h-[44px] sm:min-h-0 px-3.5 py-2 rounded-xl sm:rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Elimina</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete RAL year confirmation modal */}
      {pendingDeleteRalYear !== null && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center bg-stone-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl border border-stone-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card p-5 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                  Rimuovere la RAL dell’anno {pendingDeleteRalYear}?
                </h3>
                <p className="text-xs text-stone-600 dark:text-stone-400">
                  L’anno verrà rimosso dallo storico manuale precedente; i dati da cedolini, CU o
                  INPS restano calcolati in automatico.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setPendingDeleteRalYear(null)}
                className="flex-1 sm:flex-none min-h-[44px] sm:min-h-0 px-3.5 py-2 rounded-xl sm:rounded-lg border border-stone-200 dark:border-spesa-border-strong text-xs font-semibold text-stone-600 dark:text-stone-300"
              >
                Annulla
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDeleteRalYear}
                className="flex-1 sm:flex-none min-h-[44px] sm:min-h-0 px-3.5 py-2 rounded-xl sm:rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Rimuovi</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Guida Voci Cedolino */}
      {showGlossaryModal && (
        <SwipeableSheet
          onDismiss={() => setShowGlossaryModal(false)}
          mobileBreakpoint="sm"
          portal
          backdropClassName="fixed inset-0 z-[90] flex items-end sm:items-center justify-center p-0 sm:p-4 safe-sheet-backdrop bg-stone-950/60 backdrop-blur-xs"
          sheetClassName="w-full sm:max-w-3xl max-h-[min(92dvh,100%)] flex flex-col rounded-t-3xl sm:rounded-2xl border-t sm:border border-stone-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card shadow-2xl overflow-hidden"
        >
          <div className="sm:hidden pt-2.5 pb-0.5 flex justify-center shrink-0">
            <div className="w-10 h-1.5 rounded-full bg-stone-300 dark:bg-spesa-border-strong" />
          </div>
          <div className="px-4 sm:px-5 py-3.5 border-b border-stone-200 dark:border-spesa-border flex items-center justify-between gap-2 shrink-0">
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Guida Semplice alla Busta Paga</span>
              </h3>
              <p className="text-[11px] text-stone-500 dark:text-stone-400">
                Ogni parola difficile spiegata in parole semplici, senza parole complicate.
              </p>
            </div>
            <button
              type="button"
              aria-label="Chiudi guida busta paga"
              onClick={() => setShowGlossaryModal(false)}
              className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 -mr-1.5 sm:mr-0 inline-flex items-center justify-center p-1.5 rounded-xl sm:rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-4 sm:px-5 py-3 border-b border-stone-200/80 dark:border-spesa-border space-y-2.5 shrink-0">
            <div className="relative">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={glossaryQuery}
                onChange={(e) => setGlossaryQuery(e.target.value)}
                placeholder={
                  isTeacherPa
                    ? 'Cerca qualsiasi parola (es. R.P.D., F.I.S., Fondo Espero, TFS, IRPEF, Carta Docente...)'
                    : 'Cerca qualsiasi parola (es. ticket, Metasalute, F.A.P., P.A.R., TFR, scatti...)'
                }
                className="w-full min-h-[44px] sm:min-h-[38px] pl-9 pr-3 py-2 text-base sm:text-xs rounded-xl border border-stone-300 dark:border-spesa-border-strong bg-stone-50 dark:bg-spesa-subtle text-stone-900 dark:text-stone-100"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden pb-0.5">
              {(
                [
                  { id: 'all', label: 'Tutte' },
                  { id: 'testata', label: 'Stipendio Base' },
                  { id: 'corpo', label: 'Soldi & Ticket' },
                  { id: 'fisco', label: 'Tasse & Pensione' },
                  { id: 'tfr_ferie', label: 'TFR & Vacanze' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setGlossaryCategory(tab.id)}
                  className={`min-h-[40px] sm:min-h-0 px-3 sm:px-2.5 py-1.5 rounded-xl sm:rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    glossaryCategory === tab.id
                      ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                      : 'bg-stone-100 dark:bg-spesa-subtle text-stone-600 dark:text-stone-300 hover:bg-stone-200/70 dark:hover:bg-spesa-strong'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-3">
            {filteredGlossaryEntries.length === 0 ? (
              <div className="py-8 text-center text-xs text-stone-500 dark:text-stone-400">
                Nessuna voce trovata per "{glossaryQuery}". Prova con parole come "ticket",
                "Metasalute", "F.A.P.", "TFR" o "ferie".
              </div>
            ) : (
              filteredGlossaryEntries.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-xl border border-stone-200 dark:border-spesa-border bg-stone-50/70 dark:bg-spesa-subtle p-3.5 space-y-1.5"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h4 className="text-xs sm:text-[13px] font-bold text-stone-900 dark:text-stone-100">
                      {entry.term}
                    </h4>
                    <span className="text-[11px] text-stone-500 dark:text-stone-400">
                      {PAYSLIP_GLOSSARY_CATEGORY_LABELS[entry.category]}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                    {entry.shortMeaning}
                  </p>
                  <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                    {entry.detail}
                  </p>
                  {entry.formula && (
                    <div className="pt-1 text-[11px] font-mono text-stone-700 dark:text-stone-300">
                      Formula: {entry.formula}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="px-4 sm:px-5 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:py-3 border-t border-stone-200 dark:border-spesa-border flex justify-end shrink-0">
            <button
              type="button"
              onClick={() => setShowGlossaryModal(false)}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-0 px-4 py-2 rounded-xl sm:rounded-lg bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-xs font-semibold"
            >
              Chiudi
            </button>
          </div>
        </SwipeableSheet>
      )}

      {/* Modal: Lettura Interattiva Cedolino o CU/CUD direttamente sul PDF */}
      <PayslipInteractiveModal
        target={interactivePayslipTarget || interactiveCuTarget}
        documentKind={interactivePayslipTarget ? 'payslip' : interactiveCuTarget ? 'cu_cud' : undefined}
        payslip={interactivePayslipEntry}
        cuData={interactivePayslipTarget ? null : interactiveCuRal}
        isTeacherPa={isTeacherPa}
        onClose={() => {
          setInteractivePayslipEntryId(null);
          setInteractiveCuDocId(null);
        }}
        onOpenFullBreakdown={
          interactivePayslipEntry
            ? () => {
                const entry = interactivePayslipEntry;
                setInteractivePayslipEntryId(null);
                openInspectPayslipModal(entry);
              }
            : interactiveCuDoc
              ? () => {
                  const id = interactiveCuDoc.id;
                  setInteractiveCuDocId(null);
                  setInspectingCuDocId(id);
                }
              : undefined
        }
      />
    </div>
  );
}
