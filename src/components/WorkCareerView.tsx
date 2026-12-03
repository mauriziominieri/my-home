import React, { useEffect, useMemo, useState } from 'react';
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
  Award,
  BarChart3,
  BookOpen,
  Briefcase,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Euro,
  Eye,
  FileText,
  GripVertical,
  HelpCircle,
  Landmark,
  Layers,
  Loader2,
  Lock,
  Pencil,
  PieChart as PieChartIcon,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  TrendingUp,
  Unlock,
  X,
} from 'lucide-react';
import {
  HomeDocumentRecord,
  WorkCareerProfile,
  WorkHolderId,
  WorkLockableProfileField,
  WorkPayslipEntry,
  WorkProfileFieldLock,
  WorkRalHistoryItem,
} from '../types/home';
import { useVaultCryptoState } from '../hooks/useVaultCryptoState';
import { useReorderableSections } from '../hooks/useReorderableSections';
import {
  formatCedolinoHolderLabel,
  getCedolinoHolder,
  ITALIAN_MONTHS,
} from '../utils/recurringDocuments';
import { VaultE2eeConfig } from '../utils/vaultCrypto';
import {
  computeLockedProfileFromPayslips,
  computeWorkCareerAnalytics,
  CURRENT_PAYSLIP_DEEP_VERSION,
  formatContractTypeLabel,
  formatPayslipPeriodLabel,
} from '../utils/workCareerStore';
import {
  explainPayslipLineItem,
  PAYSLIP_GLOSSARY_CATEGORY_LABELS,
  PAYSLIP_GLOSSARY_ENTRIES,
  PayslipGlossaryCategory,
} from '../utils/payslipGlossary';
import { AccessUnlockBanner } from './AccessUnlockBanner';
import { DragOverlaySectionMeta, SectionDragOverlay } from './SectionDragOverlay';
import { SwipeableSheet } from './SwipeableSheet';
import { VaultLockModal, VaultLockModalMode } from './VaultLockModal';

interface WorkCareerViewProps {
  profiles: Record<WorkHolderId, WorkCareerProfile>;
  profileLocks?: Record<WorkHolderId, Partial<Record<WorkLockableProfileField, WorkProfileFieldLock>>>;
  payslips: WorkPayslipEntry[];
  cedolinoDocuments: HomeDocumentRecord[];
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
  onSaveVaultE2eeConfig?: (cfg: VaultE2eeConfig) => Promise<void>;
  onOpenDocuments?: () => void;
}

type WorkSectionId =
  | 'kpi_crescita'
  | 'andamento_mensile'
  | 'crescita_annuale'
  | 'radiografia_busta'
  | 'proiezione_pensione'
  | 'scenari_pensione'
  | 'elenco_dati';

const DEFAULT_WORK_SECTION_ORDER: readonly WorkSectionId[] = [
  'kpi_crescita',
  'andamento_mensile',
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
  ownerUid,
  userEmail,
  readOnly = false,
  onSignIn,
  onSaveProfile,
  onUpsertPayslip,
  onDeleteEntry,
  onSaveVaultE2eeConfig,
  onOpenDocuments,
}: WorkCareerViewProps) {
  const vaultState = useVaultCryptoState();

  const [activeHolder, setActiveHolder] = useState<WorkHolderId>('maurizio');
  const [selectedMonthlyYear, setSelectedMonthlyYear] = useState<'all' | number>('all');
  const [selectedBreakdownPeriod, setSelectedBreakdownPeriod] = useState<'latest' | 'all' | number>(
    'latest'
  );
  const [dataTab, setDataTab] = useState<'cedolini' | 'ral'>('cedolini');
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
  const [payNotes, setPayNotes] = useState('');
  const [savingPayslip, setSavingPayslip] = useState(false);

  const [showRalModal, setShowRalModal] = useState(false);
  const [ralYear, setRalYear] = useState<number>(new Date().getFullYear());
  const [ralGross, setRalGross] = useState('');
  const [ralNetAnnual, setRalNetAnnual] = useState('');
  const [ralCompany, setRalCompany] = useState('');
  const [ralLevel, setRalLevel] = useState('');
  const [ralNotes, setRalNotes] = useState('');
  const [savingRal, setSavingRal] = useState(false);

  const [pendingDeleteId, setPendingDeleteId] = useState<{ id: string; label: string } | null>(
    null
  );
  const [deleting, setDeleting] = useState(false);

  // Full payslip inspection modal (Radiografia Completa Cedolino)
  const [inspectingPayslipId, setInspectingPayslipId] = useState<string | null>(null);
  const [inspectNoteDraft, setInspectNoteDraft] = useState('');
  const [savingInspectNote, setSavingInspectNote] = useState(false);
  const [showLineExplanations, setShowLineExplanations] = useState(true);

  // Payslip glossary sheet
  const [showGlossaryModal, setShowGlossaryModal] = useState(false);
  const [glossaryCategory, setGlossaryCategory] = useState<'all' | PayslipGlossaryCategory>('all');
  const [glossaryQuery, setGlossaryQuery] = useState('');

  // Vault unlock modal integration
  const [vaultModalOpen, setVaultModalOpen] = useState(false);
  const [vaultModalMode, setVaultModalMode] = useState<VaultLockModalMode>('unlock');

  // Reset what-if overrides & year filter when switching holder
  useEffect(() => {
    setWhatIfSalaryGrowth(null);
    setWhatIfFundYield(null);
    setWhatIfExtraPct(null);
    setWhatIfTargetAge(null);
    setWhatIfTfrMode(null);
    setSelectedMonthlyYear('all');
    setSelectedBreakdownPeriod('latest');
    setInspectingPayslipId(null);
  }, [activeHolder]);

  // Collapsible & reorderable section state
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>(() => {
    if (typeof window === 'undefined') return {};
    try {
      const raw = window.localStorage.getItem(COLLAPSED_SECTIONS_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  const toggleSectionCollapse = (id: WorkSectionId) => {
    setCollapsedSections((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        window.localStorage.setItem(COLLAPSED_SECTIONS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota
      }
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
    'myhome_lavoro_section_order_v1',
    DEFAULT_WORK_SECTION_ORDER
  );

  useEffect(() => {
    setVisibleIds(sectionOrder);
  }, [sectionOrder, setVisibleIds]);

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

  const payslipBySourceDocId = useMemo(() => {
    const map = new Map<string, WorkPayslipEntry>();
    for (const p of holderPayslips) {
      if (p.sourceDocId) map.set(p.sourceDocId, p);
    }
    return map;
  }, [holderPayslips]);

  const pendingAutoSyncCount = useMemo(
    () =>
      holderCedolinoDocs.filter((d) => {
        if (!d.attachmentKey) return false;
        const existing = payslipBySourceDocId.get(d.id);
        return !existing || (existing.deepVersion || 0) < CURRENT_PAYSLIP_DEEP_VERSION;
      }).length,
    [holderCedolinoDocs, payslipBySourceDocId]
  );

  const availableMonthlyYears = useMemo(() => {
    const set = new Set<number>();
    for (const m of analytics.monthlySeries) set.add(m.year);
    return Array.from(set).sort((a, b) => b - a);
  }, [analytics.monthlySeries]);

  const filteredMonthlySeries = useMemo(() => {
    if (selectedMonthlyYear === 'all') return analytics.monthlySeries;
    return analytics.monthlySeries.filter((m) => m.year === selectedMonthlyYear);
  }, [analytics.monthlySeries, selectedMonthlyYear]);

  // Radiografia / Donut data for selected period
  const breakdownMetrics = useMemo(() => {
    const list = analytics.monthlySeries;
    if (list.length === 0) {
      // Synthesize indicative breakdown from current/estimated RAL if user entered RAL only
      if (analytics.currentRalEur > 0) {
        const annualGross = analytics.currentRalEur;
        const annualNet =
          analytics.annualSeries[analytics.annualSeries.length - 1]?.netAnnualEur ||
          Math.round(annualGross * 0.7);
        const inpsWorker = Math.round(annualGross * 0.0919);
        const irpef = Math.max(0, Math.round(annualGross - annualNet - inpsWorker));
        const inpsEmployer = Math.round(annualGross * 0.2381);
        const tfr = Math.round(annualGross * 0.0691);
        return {
          titleLabel: `Stima su RAL ${formatEur(annualGross)}/anno`,
          netEur: Math.round(annualNet / effectiveProfile.mensilitaCount),
          irpefEur: Math.round(irpef / effectiveProfile.mensilitaCount),
          inpsWorkerEur: Math.round(inpsWorker / effectiveProfile.mensilitaCount),
          tfrEur: Math.round(tfr / effectiveProfile.mensilitaCount),
          inpsEmployerEur: Math.round(inpsEmployer / effectiveProfile.mensilitaCount),
          grossEur: Math.round(annualGross / effectiveProfile.mensilitaCount),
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
    const grossEur = Math.round(slice.reduce((s, x) => s + x.grossPayEur, 0) * 100) / 100;
    const inpsEmployerEur = Math.round(grossEur * 0.2381 * 100) / 100;

    return {
      titleLabel,
      netEur,
      irpefEur,
      inpsWorkerEur,
      tfrEur,
      inpsEmployerEur,
      grossEur,
    };
  }, [analytics, selectedBreakdownPeriod, effectiveProfile.mensilitaCount]);

  const breakdownPieData = useMemo(() => {
    if (!breakdownMetrics) return [];
    return [
      { name: 'Netto in tasca', value: breakdownMetrics.netEur, color: '#10b981' },
      { name: 'IRPEF trattenuta', value: breakdownMetrics.irpefEur, color: '#f43f5e' },
      { name: 'INPS Dipendente', value: breakdownMetrics.inpsWorkerEur, color: '#0ea5e9' },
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
      Stipendio: number;
      InpsNetto: number;
      Integrativa: number;
      totale: number;
    }[] = [
      {
        name: 'Stipendio Finale',
        Stipendio: Math.round(projectedLastNet),
        InpsNetto: 0,
        Integrativa: 0,
        totale: Math.round(projectedLastNet),
      },
    ];
    for (const sc of analytics.scenarios) {
      items.push({
        name: sc.label,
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
    setInspectingPayslipId(entry.id);
    setInspectNoteDraft(entry.notes || '');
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
      setNotice({ tone: 'ok', text: 'Nota personale salvata sul cedolino.' });
    } finally {
      setSavingInspectNote(false);
    }
  }

  function openNewPayslipModal() {
    setEditingPayslipId(null);
    setPayYear(new Date().getFullYear());
    setPayMonth(new Date().getMonth() + 1);
    setPaySpecialTag('');
    setPayCompany(savedProfile.companyName || '');
    setPayNet('');
    setPayGross('');
    setPayIrpef('');
    setPayInps('');
    setPayTfr('');
    setPayOvertime('');
    setPayNotes('');
    setShowPayslipModal(true);
  }

  function openEditPayslipModal(entry: WorkPayslipEntry) {
    // Certified PDF payslips cannot be modified manually — open read-only Radiografia sheet instead
    if (entry.parsedFromPdf) {
      openInspectPayslipModal(entry);
      return;
    }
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
          company: payCompany.trim() || undefined,
          notes: payNotes.trim() || undefined,
          parsedFromPdf: existing?.parsedFromPdf,
        },
        editingPayslipId || undefined
      );
      setShowPayslipModal(false);
      setNotice({
        tone: 'ok',
        text: editingPayslipId ? 'Busta paga aggiornata.' : 'Busta paga aggiunta ai grafici.',
      });
    } finally {
      setSavingPayslip(false);
    }
  }

  function openRalHistoryModal(prefill?: WorkRalHistoryItem) {
    if (prefill) {
      setRalYear(prefill.year);
      setRalGross(String(prefill.ralEur));
      setRalNetAnnual(prefill.netAnnualEur !== undefined ? String(prefill.netAnnualEur) : '');
      setRalCompany(prefill.company || savedProfile.companyName || '');
      setRalLevel(prefill.level || '');
      setRalNotes(prefill.notes || '');
    } else {
      setRalYear(new Date().getFullYear());
      setRalGross('');
      setRalNetAnnual('');
      setRalCompany(savedProfile.companyName || '');
      setRalLevel(savedProfile.currentLevel || '');
      setRalNotes('');
    }
    setShowRalModal(true);
  }

  async function handleSubmitRalHistory(e: React.FormEvent) {
    e.preventDefault();
    const ralNum = Number(ralGross.replace(',', '.'));
    if (!Number.isFinite(ralNum) || ralNum <= 0) {
      setNotice({ tone: 'warn', text: 'Inserisci una RAL annua lorda valida.' });
      return;
    }
    const netClean = ralNetAnnual.trim().replace(',', '.');
    const netNum = netClean ? Number(netClean) : undefined;
    const item: WorkRalHistoryItem = {
      year: ralYear,
      ralEur: Math.round(ralNum * 100) / 100,
      netAnnualEur:
        typeof netNum === 'number' && Number.isFinite(netNum) && netNum > 0
          ? Math.round(netNum * 100) / 100
          : undefined,
      company: ralCompany.trim() || undefined,
      level: ralLevel.trim() || undefined,
      notes: ralNotes.trim() || undefined,
    };
    const nextHistory = [
      ...savedProfile.ralHistory.filter((r) => r.year !== ralYear),
      item,
    ].sort((a, b) => a.year - b.year);

    setSavingRal(true);
    try {
      await onSaveProfile({ ...savedProfile, ralHistory: nextHistory });
      setShowRalModal(false);
      setNotice({ tone: 'ok', text: `RAL ${ralYear} salvata nello storico carriera.` });
    } finally {
      setSavingRal(false);
    }
  }

  async function handleRemoveRalYear(yr: number) {
    const nextHistory = savedProfile.ralHistory.filter((r) => r.year !== yr);
    await onSaveProfile({ ...savedProfile, ralHistory: nextHistory });
    setNotice({ tone: 'info', text: `Voce RAL ${yr} rimossa.` });
  }

  function openProfileSettings() {
    setProfileDraft(savedProfile);
    setShowProfileModal(true);
  }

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
      setNotice({ tone: 'ok', text: 'Profilo lavorativo e previdenziale salvato.' });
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
      await onDeleteEntry(pendingDeleteId.id);
      setPendingDeleteId(null);
      setNotice({ tone: 'info', text: 'Elemento eliminato.' });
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
        title: 'Indicatori Carriera & Crescita',
        subtitle: `${formatEur(analytics.currentRalEur)} RAL · ${analytics.totalContributiveYearsToday} anni contributi`,
        icon: <Award className="w-4 h-4" />,
        iconSurfaceClass: 'bg-brand-500/15 text-brand-600 dark:text-brand-400',
      },
      andamento_mensile: {
        title: 'Andamento Mensile Stipendio',
        subtitle: 'Netto, Lordo & Straordinari/13ª',
        count: filteredMonthlySeries.length,
        icon: <BarChart3 className="w-4 h-4" />,
        iconSurfaceClass: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
      },
      crescita_annuale: {
        title: 'Crescita Annuale RAL & Variazione % YoY',
        subtitle: 'Progressione annua lorda/netta',
        count: analytics.annualSeries.length,
        icon: <TrendingUp className="w-4 h-4" />,
        iconSurfaceClass: 'bg-sky-500/15 text-sky-600 dark:text-sky-400',
      },
      radiografia_busta: {
        title: 'Radiografia Busta Paga & Cuneo Contributivo',
        subtitle: 'Netto vs IRPEF vs INPS & TFR maturato',
        icon: <PieChartIcon className="w-4 h-4" />,
        iconSurfaceClass: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
      },
      proiezione_pensione: {
        title: 'Proiezione Montante INPS, TFR & Fondo Pensione',
        subtitle: `Simulazione fino a ${effectiveProfile.targetRetirementAge} anni`,
        icon: <Landmark className="w-4 h-4" />,
        iconSurfaceClass: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400',
      },
      scenari_pensione: {
        title: 'Confronto Scenari Pensione vs Stipendio',
        subtitle: 'Anticipata vs Vecchiaia vs Fondo Integrativo',
        count: analytics.scenarios.length,
        icon: <Layers className="w-4 h-4" />,
        iconSurfaceClass: 'bg-violet-500/15 text-violet-600 dark:text-violet-400',
      },
      elenco_dati: {
        title: 'Archivio Cedolini & Storico RAL / CUD',
        subtitle: `${holderPayslips.length} cedolini · ${savedProfile.ralHistory.length} anni RAL`,
        icon: <FileText className="w-4 h-4" />,
        iconSurfaceClass: 'bg-slate-500/15 text-slate-600 dark:text-slate-300',
      },
    }),
    [
      analytics,
      filteredMonthlySeries.length,
      effectiveProfile.targetRetirementAge,
      holderPayslips.length,
      savedProfile.ralHistory.length,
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
        {...getHeaderHoldProps(id, sectionOrder)}
        className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 cursor-grab active:cursor-grabbing select-none"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => {
              if (!suppressClickRef.current) toggleSectionCollapse(id);
            }}
            aria-expanded={!collapsed}
            className="min-h-[36px] sm:min-h-0 inline-flex items-center gap-2 text-left min-w-0 group"
          >
            <span
              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                meta.iconSurfaceClass || 'bg-sky-500/10 text-sky-600'
              }`}
            >
              {meta.icon}
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                  {meta.title}
                </h2>
                {meta.count !== undefined && (
                  <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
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
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {meta.subtitle}
                </p>
              )}
            </div>
          </button>
        </div>

        <div className="flex items-center gap-2 ml-auto">
          {rightExtra}
          <span
            data-section-grip="true"
            title="Trascina per riordinare le sezioni"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-grab active:cursor-grabbing touch-none"
          >
            <GripVertical className="w-4 h-4" />
          </span>
        </div>
      </div>
    );
  }

  // Tooltip shared styles
  const tooltipContentStyle: React.CSSProperties = {
    backgroundColor: 'rgba(15, 23, 42, 0.96)',
    border: '1px solid rgba(51, 65, 85, 0.9)',
    borderRadius: '10px',
    fontSize: '12px',
    color: '#f8fafc',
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
            <div className="p-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                {/* KPI 1: Stipendio Netto */}
                <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-500/25 bg-emerald-50/60 dark:bg-emerald-500/5 p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                    <span>Netto Mensile</span>
                    <Euro className="w-3.5 h-3.5" />
                  </div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {analytics.latestMonthlyNetEur !== null
                      ? formatEur(analytics.latestMonthlyNetEur, 2)
                      : analytics.avgMonthlyNet12mEur !== null
                        ? formatEur(analytics.avgMonthlyNet12mEur, 0)
                        : '—'}
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-400 flex flex-wrap items-center justify-between gap-1">
                    <span>
                      Media 12m:{' '}
                      <strong className="font-mono text-slate-800 dark:text-slate-200">
                        {formatEur(analytics.avgMonthlyNet12mEur, 0)}
                      </strong>
                    </span>
                    <span className="font-mono text-emerald-700 dark:text-emerald-300">
                      {effectiveProfile.mensilitaCount} mensilità
                    </span>
                  </div>
                </div>

                {/* KPI 2: RAL & Crescita */}
                <div className="rounded-xl border border-sky-200/80 dark:border-sky-500/25 bg-sky-50/60 dark:bg-sky-500/5 p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-sky-700 dark:text-sky-300">
                    <span>RAL & Crescita Carriera</span>
                    <TrendingUp className="w-3.5 h-3.5" />
                  </div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {analytics.currentRalEur > 0 ? formatEur(analytics.currentRalEur, 0) : '—'}
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-400 flex flex-wrap items-center justify-between gap-1">
                    <span>
                      Totale:{' '}
                      <strong className="font-mono text-sky-700 dark:text-sky-300">
                        {analytics.totalRalGrowthPct !== null
                          ? `${analytics.totalRalGrowthEur >= 0 ? '+' : ''}${formatEur(analytics.totalRalGrowthEur, 0)} (${formatPct(analytics.totalRalGrowthPct, true)})`
                          : 'Inserisci più anni'}
                      </strong>
                    </span>
                    {analytics.ralCagrPct !== null && (
                      <span className="font-mono text-slate-700 dark:text-slate-300">
                        CAGR {formatPct(analytics.ralCagrPct, true)}/a
                      </span>
                    )}
                  </div>
                </div>

                {/* KPI 3: Anzianità Contributiva & TFR */}
                <div className="rounded-xl border border-amber-200/80 dark:border-amber-500/25 bg-amber-50/60 dark:bg-amber-500/5 p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                    <span>Contributi & Fondo TFR</span>
                    <Clock className="w-3.5 h-3.5" />
                  </div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {analytics.totalContributiveYearsToday}{' '}
                    <span className="text-sm font-semibold text-slate-600 dark:text-slate-400">
                      anni INPS
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-400 flex flex-wrap items-center justify-between gap-1">
                    <span>
                      TFR ~{' '}
                      <strong className="font-mono text-slate-800 dark:text-slate-200">
                        {formatEur(analytics.estimatedAnnualTfrEur, 0)}/a
                      </strong>
                    </span>
                    <span className="font-mono text-amber-700 dark:text-amber-300">
                      {analytics.latestTfrFundTotalEur !== null
                        ? `Fondo TFR: ${formatEur(analytics.latestTfrFundTotalEur, 0)}`
                        : `INPS 33%: ${formatEur(analytics.estimatedAnnualInpsTotalEur, 0)}`}
                    </span>
                  </div>
                </div>

                {/* KPI 4: Stima Pensione Netta */}
                <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-500/25 bg-indigo-50/60 dark:bg-indigo-500/5 p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">
                    <span>Pensione Stima @{effectiveProfile.targetRetirementAge}a</span>
                    <Landmark className="w-3.5 h-3.5" />
                  </div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {targetProj
                      ? `${formatEur(targetProj.estimatedMonthlyPensionTotalNetEur, 0)}/m`
                      : '—'}
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-400 flex flex-wrap items-center justify-between gap-1">
                    <span>
                      INPS {formatEur(targetProj?.estimatedMonthlyPensionInpsNetEur, 0)} + Integr.{' '}
                      {formatEur(targetProj?.estimatedMonthlyIntegrativeEur, 0)}
                    </span>
                    <span className="font-mono font-semibold text-indigo-700 dark:text-indigo-300">
                      Tasso sost. {targetProj ? `${targetProj.replacementRatePct}%` : '—'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Milestone progress bars */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-3 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      Pensione Anticipata ({formatYearsMonths(analytics.earlyRetirementRequiredYears)})
                    </span>
                    <span className="font-mono text-[11px] text-slate-600 dark:text-slate-400 tabular-nums">
                      Anno {analytics.earlyRetirementYear} · {analytics.earlyRetirementAge} anni ({earlyProgressPct}%)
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
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      Pensione di Vecchiaia ({analytics.oldAgeRetirementAge} anni)
                    </span>
                    <span className="font-mono text-[11px] text-slate-600 dark:text-slate-400 tabular-nums">
                      Anno {analytics.oldAgeRetirementYear} · Montante st.{' '}
                      {formatEur(analytics.currentEstimatedInpsMontanteEur, 0)} (
                      {analytics.inpsMontanteSource === 'manuale_inps' ? 'INPS reale' : 'stimato'})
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

              {/* Leave Counters from latest certified PDF cedolino */}
              {analytics.latestLeaveBalances &&
                (analytics.latestLeaveBalances.ferieResiduo !== undefined ||
                  analytics.latestLeaveBalances.ferieMaturate !== undefined ||
                  analytics.latestLeaveBalances.rolResiduo !== undefined ||
                  analytics.latestLeaveBalances.rolMaturate !== undefined ||
                  analytics.latestLeaveBalances.exFestResiduo !== undefined) && (
                  <div className="rounded-xl bg-sky-50/60 dark:bg-sky-500/5 border border-sky-200/80 dark:border-sky-500/20 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-sky-900 dark:text-sky-200 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                      Contatori Ferie & Permessi (da ultimo cedolino)
                    </span>
                    <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                      {(analytics.latestLeaveBalances.ferieResiduo !== undefined ||
                        analytics.latestLeaveBalances.ferieMaturate !== undefined) && (
                        <span>
                          Ferie:{' '}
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
                        <span>
                          ROL:{' '}
                          <strong className="text-emerald-700 dark:text-emerald-300">
                            {analytics.latestLeaveBalances.rolResiduo ??
                              analytics.latestLeaveBalances.rolMaturate ??
                              '—'}{' '}
                            {analytics.latestLeaveBalances.unit || ''}
                          </strong>
                        </span>
                      )}
                      {analytics.latestLeaveBalances.exFestResiduo !== undefined && (
                        <span>
                          Ex-Festività:{' '}
                          <strong className="text-amber-700 dark:text-amber-300">
                            {analytics.latestLeaveBalances.exFestResiduo}{' '}
                            {analytics.latestLeaveBalances.unit || ''}
                          </strong>
                        </span>
                      )}
                    </div>
                  </div>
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
                value={selectedMonthlyYear}
                onChange={(e) =>
                  setSelectedMonthlyYear(
                    e.target.value === 'all' ? 'all' : Number(e.target.value)
                  )
                }
                className="min-h-[34px] text-xs px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-mono"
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
            <div className="p-4">
              {filteredMonthlySeries.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center space-y-2.5">
                  <BarChart3 className="w-7 h-7 mx-auto text-slate-400" />
                  <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Nessun cedolino analizzato per {formatCedolinoHolderLabel(activeHolder)}.
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                    Puoi estrarre automaticamente i dati dai tuoi cedolini PDF nel Vault oppure
                    inserire manualmente le buste paga.
                  </p>
                </div>
              ) : (
                <div className="h-[300px] sm:h-[340px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      data={filteredMonthlySeries}
                      margin={{ top: 10, right: 12, left: 0, bottom: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                      <XAxis
                        dataKey="shortLabel"
                        tick={{ fontSize: 11, fill: '#94a3b8' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: '#94a3b8' }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) => `€${Math.round(Number(v))}`}
                        width={56}
                      />
                      <Tooltip
                        contentStyle={tooltipContentStyle}
                        formatter={(value, name) => [
                          formatEur(Number(value), 2),
                          name === 'netPayEur'
                            ? 'Netto in busta'
                            : name === 'grossPayEur'
                              ? 'Lordo competenze'
                              : name === 'overtimeEur'
                                ? 'Straordinari / Premi'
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
                            ? 'Netto in busta'
                            : value === 'grossPayEur'
                              ? 'Lordo competenze'
                              : value === 'overtimeEur'
                                ? 'Straordinari / Premi'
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

    if (id === 'crescita_annuale') {
      return (
        <section
          key={id}
          ref={getSectionRef(id)}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs dark:shadow-none overflow-hidden"
        >
          {renderSectionHeader(id)}
          {!collapsed && (
            <div className="p-4 space-y-4">
              {analytics.annualSeries.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center space-y-2">
                  <TrendingUp className="w-7 h-7 mx-auto text-slate-400" />
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Aggiungi almeno un anno di RAL / CUD o cedolini per vedere il grafico della
                    crescita annuale % YoY.
                  </p>
                </div>
              ) : (
                <>
                  <div className="h-[300px] sm:h-[340px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart
                        data={analytics.annualSeries}
                        margin={{ top: 10, right: 12, left: 0, bottom: 8 }}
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
                          tick={{ fontSize: 11, fill: '#94a3b8' }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(v) => `€${Math.round(Number(v) / 1000)}k`}
                          width={48}
                        />
                        <YAxis
                          yAxisId="pct"
                          orientation="right"
                          tick={{ fontSize: 11, fill: '#f59e0b' }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(v) => `${Number(v)}%`}
                          width={42}
                        />
                        <Tooltip
                          contentStyle={tooltipContentStyle}
                          formatter={(value, name) => {
                            if (name === 'yoyRalPct' || name === 'cumulativeRalPct') {
                              return [
                                formatPct(Number(value), true),
                                name === 'yoyRalPct'
                                  ? 'Crescita % anno su anno'
                                  : 'Crescita cumulativa da inizio',
                              ];
                            }
                            return [
                              formatEur(Number(value), 0),
                              name === 'ralEur'
                                ? 'RAL Lorda Annua'
                                : name === 'netAnnualEur'
                                  ? 'Netto Annuo'
                                  : String(name),
                            ];
                          }}
                        />
                        <Legend
                          wrapperStyle={{ fontSize: '11px' }}
                          formatter={(value) =>
                            value === 'ralEur'
                              ? 'RAL Lorda'
                              : value === 'netAnnualEur'
                                ? 'Netto Annuo'
                                : value === 'yoyRalPct'
                                  ? 'Variazione % YoY'
                                  : value === 'cumulativeRalPct'
                                    ? 'Crescita Cumulativa %'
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

                  <div className="overflow-x-auto">
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
                          <th className="text-left py-2 pr-3">Anno</th>
                          <th className="text-right py-2 px-2">RAL Lorda</th>
                          <th className="text-right py-2 px-2">Netto Annuo</th>
                          <th className="text-right py-2 px-2">Media Mese</th>
                          <th className="text-right py-2 px-2">Δ Anno (€)</th>
                          <th className="text-right py-2 px-2">Crescita YoY</th>
                          <th className="text-right py-2 pl-2">TFR Maturato</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                        {analytics.annualSeries.map((row) => (
                          <tr key={row.year} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                            <td className="py-2 pr-3 font-mono font-semibold text-slate-900 dark:text-slate-100">
                              {row.year}
                              {row.isEstimated && (
                                <span className="ml-1.5 text-[10px] font-sans font-normal text-amber-600 dark:text-amber-400">
                                  (annualizz. {row.payslipCount}m)
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                              {formatEur(row.ralEur, 0)}
                            </td>
                            <td className="py-2 px-2 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                              {formatEur(row.netAnnualEur, 0)}
                            </td>
                            <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                              {formatEur(row.avgMonthlyNetEur, 0)}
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
            analytics.monthlySeries.length > 0 && (
              <select
                aria-label="Periodo radiografia busta paga"
                value={selectedBreakdownPeriod}
                onChange={(e) => {
                  const v = e.target.value;
                  setSelectedBreakdownPeriod(
                    v === 'latest' || v === 'all' ? v : Number(v)
                  );
                }}
                className="min-h-[34px] text-xs px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-mono"
              >
                <option value="latest">Ultimo cedolino</option>
                <option value="all">Tutti i cedolini</option>
                {availableMonthlyYears.map((yr) => (
                  <option key={yr} value={yr}>
                    Anno {yr}
                  </option>
                ))}
              </select>
            )
          )}
          {!collapsed && (
            <div className="p-4">
              {!breakdownMetrics || breakdownPieData.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  Inserisci almeno un cedolino o una RAL per visualizzare la ripartizione Netto /
                  IRPEF / INPS.
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                  <div className="lg:col-span-5 h-[250px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={breakdownPieData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={58}
                          outerRadius={92}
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
                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Periodo: <span className="text-slate-900 dark:text-slate-100">{breakdownMetrics.titleLabel}</span>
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
                          IRPEF Fiscale
                        </div>
                        <div className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                          {formatEur(breakdownMetrics.irpefEur, 2)}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                          {breakdownMetrics.grossEur > 0
                            ? `${Math.round((breakdownMetrics.irpefEur / breakdownMetrics.grossEur) * 100)}% del lordo`
                            : '—'}
                        </div>
                      </div>

                      <div className="rounded-xl border border-sky-200/80 dark:border-sky-500/25 bg-sky-50/50 dark:bg-sky-500/5 p-2.5">
                        <div className="text-[10px] uppercase tracking-wide text-sky-700 dark:text-sky-300 font-semibold">
                          INPS Lavoratore
                        </div>
                        <div className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                          {formatEur(breakdownMetrics.inpsWorkerEur, 2)}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                          ~9,19% imponibile
                        </div>
                      </div>

                      <div className="rounded-xl border border-amber-200/80 dark:border-amber-500/25 bg-amber-50/50 dark:bg-amber-500/5 p-2.5">
                        <div className="text-[10px] uppercase tracking-wide text-amber-700 dark:text-amber-300 font-semibold">
                          TFR Accantonato
                        </div>
                        <div className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                          +{formatEur(breakdownMetrics.tfrEur, 2)}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                          Tuo capitale futuro
                        </div>
                      </div>

                      <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-500/25 bg-indigo-50/50 dark:bg-indigo-500/5 p-2.5 sm:col-span-2">
                        <div className="text-[10px] uppercase tracking-wide text-indigo-700 dark:text-indigo-300 font-semibold">
                          INPS versato dall’Azienda (23,81%) + Tuo 9,19% = 33% Montante
                        </div>
                        <div className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                          +{formatEur(breakdownMetrics.inpsEmployerEur, 0)} azienda · Totale{' '}
                          {formatEur(
                            breakdownMetrics.inpsEmployerEur + breakdownMetrics.inpsWorkerEur,
                            0
                          )}{' '}
                          nel montante INPS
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
                  className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                >
                  Ripristina
                </button>
                {!readOnly && (
                  <button
                    type="button"
                    disabled={savingWhatIf}
                    onClick={handleSaveWhatIfToProfile}
                    className="text-[11px] px-2.5 py-1 rounded-lg bg-brand-600 text-white dark:bg-brand-500 font-semibold inline-flex items-center gap-1"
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
            <div className="p-4 space-y-4">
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
                    <span>Destinazione TFR</span>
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
                    className="w-full text-xs px-2 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200"
                  >
                    <option value="azienda">In Azienda (~3,0%)</option>
                    <option value="inps_tesoreria">INPS Tesoreria (~3,0%)</option>
                    <option value="fondo_pensione">Fondo Pensione</option>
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
                          ? 'Montante INPS (33%)'
                          : name === 'fondoAltBalanceEur'
                            ? `Capitale se in Fondo Pensione (${effectiveProfile.expectedFundYieldPct.toFixed(1)}%)`
                            : name === 'aziendaAltBalanceEur'
                              ? 'Capitale se TFR in Azienda (~3%)'
                              : String(name),
                      ]}
                    />
                    <Legend
                      wrapperStyle={{ fontSize: '11px' }}
                      formatter={(v) =>
                        v === 'inpsMontanteEur'
                          ? 'Montante INPS cumulato'
                          : v === 'fondoAltBalanceEur'
                            ? 'TFR in Fondo Pensione'
                            : v === 'aziendaAltBalanceEur'
                              ? 'TFR lasciato in Azienda'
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
                  <strong>Fondo Pensione</strong> vs lasciare il TFR in Azienda a fine carriera:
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
                        dataKey="name"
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
                        contentStyle={tooltipContentStyle}
                        formatter={(val, name) => [
                          `${formatEur(Number(val), 0)}/mese`,
                          name === 'Stipendio'
                            ? 'Stipendio Netto Stimato'
                            : name === 'InpsNetto'
                              ? 'Pensione INPS Netta'
                              : 'Rendita Integrativa TFR/Fondo',
                        ]}
                      />
                      <Legend
                        wrapperStyle={{ fontSize: '11px' }}
                        formatter={(v) =>
                          v === 'Stipendio'
                            ? 'Ultimo Stipendio Netto'
                            : v === 'InpsNetto'
                              ? 'Assegno INPS Netto'
                              : 'Integrativa / TFR'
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
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                            {sc.label}
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            Anno {sc.year} · {sc.contributiveYears}a contr.
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">{sc.note}</p>
                      </div>
                      <div className="text-left sm:text-right shrink-0">
                        <div className="text-sm font-bold font-mono tabular-nums text-indigo-700 dark:text-indigo-300">
                          {formatEur(sc.monthlyTotalNetEur, 0)}/mese netti
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          Sostituzione {sc.replacementRatePct}% · Montante {formatEur(sc.inpsMontanteEur, 0)}
                        </div>
                      </div>
                    </div>
                  ))}
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed pt-1">
                    Stima contributiva basata sui coefficienti di trasformazione D.M. INPS 2025-2026
                    (13 mensilità) e rivalutazione media PIL. Per la cifra esatta certificata puoi
                    incollare il tuo Montante dal portale{' '}
                    <strong className="text-slate-700 dark:text-slate-300">
                      INPS · La mia pensione futura
                    </strong>{' '}
                    dentro Profilo & Parametri.
                  </p>
                </div>
              </div>
            </div>
          )}
        </section>
      );
    }

    // elenco_dati
    return (
      <section
        key={id}
        ref={getSectionRef(id)}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs dark:shadow-none overflow-hidden"
      >
        {renderSectionHeader(
          id,
          <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setDataTab('cedolini')}
              className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                dataTab === 'cedolini'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Cedolini ({holderPayslips.length})
            </button>
            <button
              type="button"
              onClick={() => setDataTab('ral')}
              className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                dataTab === 'ral'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              RAL Annuali ({savedProfile.ralHistory.length})
            </button>
          </div>
        )}
        {!collapsed && (
          <div className="p-4 space-y-3">
            {dataTab === 'cedolini' ? (
              holderPayslips.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-5 text-center space-y-2">
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Nessuna busta paga salvata in Lavoro per {formatCedolinoHolderLabel(activeHolder)}.
                  </p>
                  {onOpenDocuments && (
                    <button
                      type="button"
                      onClick={onOpenDocuments}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-600 text-white text-xs font-semibold"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Carica un cedolino PDF in Documenti per sincronizzarlo in automatico
                    </button>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        <th className="text-left py-2 pr-3">Periodo</th>
                        <th className="text-left py-2 px-2">Azienda</th>
                        <th className="text-right py-2 px-2">Netto</th>
                        <th className="text-right py-2 px-2">Lordo</th>
                        <th className="text-right py-2 px-2">IRPEF</th>
                        <th className="text-right py-2 px-2">INPS</th>
                        <th className="text-right py-2 px-2">TFR</th>
                        <th className="text-right py-2 pl-2">Azioni</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                      {[...analytics.monthlySeries].reverse().map((m) => {
                        const raw = holderPayslips.find((p) => p.id === m.entryId);
                        if (!raw) return null;
                        const itemCount = raw.lineItems?.length || 0;
                        return (
                          <tr
                            key={m.key}
                            onClick={() => openInspectPayslipModal(raw)}
                            className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 cursor-pointer"
                          >
                            <td className="py-2 pr-3 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                              <div className="flex items-center gap-1.5">
                                <span>{m.label}</span>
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
                              {raw.company || savedProfile.companyName || '—'}
                            </td>
                            <td className="py-2 px-2 text-right font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                              {formatEur(raw.netPayEur, 2)}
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
                                  onClick={() =>
                                    setPendingDeleteId({ id: raw.id, label: m.label })
                                  }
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
              )
            ) : savedProfile.ralHistory.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-5 text-center space-y-2">
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Nessuna RAL annuale inserita manualmente. Aggiungi gli anni passati (da CUD / 730
                  o contratto) per costruire la curva di crescita pluriennale!
                </p>
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => openRalHistoryModal()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-600 text-white text-xs font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Aggiungi RAL anno
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                {[...savedProfile.ralHistory]
                  .sort((a, b) => b.year - a.year)
                  .map((item) => (
                    <div
                      key={item.year}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-sm text-slate-900 dark:text-slate-100">
                            {item.year}
                          </span>
                          <span className="font-mono font-semibold text-sm text-sky-700 dark:text-sky-300">
                            {formatEur(item.ralEur, 0)} RAL
                          </span>
                          {item.netAnnualEur !== undefined && (
                            <span className="font-mono text-xs text-emerald-700 dark:text-emerald-300">
                              · {formatEur(item.netAnnualEur, 0)} netti
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {[item.company, item.level, item.notes].filter(Boolean).join(' · ') ||
                            'Dato carriera'}
                        </div>
                      </div>
                      {!readOnly && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openRalHistoryModal(item)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
                            title="Modifica anno RAL"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveRalYear(item.year)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                            title="Rimuovi anno RAL"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
              </div>
            )}
          </div>
        )}
      </section>
    );
  };

  return (
    <div className="space-y-4 sm:space-y-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-0">
      <AccessUnlockBanner
        isSignedIn={!readOnly}
        onSignIn={onSignIn}
        pageName="Lavoro"
        unlockedFeatures={[
          'Analisi locale dei Cedolini PDF criptati nel Vault',
          'Inserimento buste paga, storico RAL/CUD e simulatore pensione INPS',
        ]}
      />

      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Briefcase className="w-5 h-5 text-brand-600 dark:text-brand-400" />
              Lavoro, Stipendio & Pensione
            </h1>
            <div className="inline-flex rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-1 text-xs">
              {(['maurizio', 'roberta'] as WorkHolderId[]).map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => setActiveHolder(h)}
                  className={`px-3 py-1 rounded-lg font-semibold transition-colors ${
                    activeHolder === h
                      ? 'bg-brand-600 text-white dark:bg-brand-500'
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
                savedProfile.companyName || 'Profilo carriera',
                savedProfile.ccnlName ? `CCNL ${savedProfile.ccnlName}` : '',
                savedProfile.currentLevel ? `Liv. ${savedProfile.currentLevel}` : '',
                `${analytics.currentAge} anni · Inizio lavoro ${savedProfile.workStartYear}`,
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
              Sync auto Cedolini attiva
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setGlossaryCategory('all');
              setShowGlossaryModal(true);
            }}
            className="min-h-[42px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl sm:rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <BookOpen className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Guida Voci Cedolino</span>
          </button>

          {!readOnly && (
            <>
              <button
                type="button"
                onClick={openNewPayslipModal}
                className="min-h-[42px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl sm:rounded-lg bg-brand-600 hover:bg-brand-500 text-white shadow-xs transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Busta Paga</span>
              </button>

              <button
                type="button"
                onClick={() => openRalHistoryModal()}
                className="min-h-[42px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl sm:rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <TrendingUp className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                <span>+ RAL Anno</span>
              </button>

              <button
                type="button"
                onClick={openProfileSettings}
                className="min-h-[42px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl sm:rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                <span>Profilo & Pensione</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Vault Locked Callout when cedolini PDFs await automatic catch-up sync */}
      {!readOnly &&
        pendingAutoSyncCount > 0 &&
        vaultState.configured &&
        !vaultState.unlocked && (
          <div className="rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/80 dark:bg-amber-500/10 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
            <div className="flex items-start gap-2.5 text-amber-900 dark:text-amber-200">
              <Lock className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              <div>
                <div className="font-semibold">
                  {pendingAutoSyncCount}{' '}
                  {pendingAutoSyncCount === 1
                    ? 'cedolino PDF in attesa di sincronizzazione automatica'
                    : 'cedolini PDF in attesa di sincronizzazione automatica'}
                </div>
                <div className="text-[11px] opacity-90">
                  Sblocca il Vault per decifrare in RAM ed estrarre automaticamente tutte le voci
                  e i dati contrattuali in Lavoro senza alcuna operazione manuale.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setVaultModalMode('unlock');
                setVaultModalOpen(true);
              }}
              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-semibold inline-flex items-center gap-1.5 shrink-0 self-start sm:self-center"
            >
              <Unlock className="w-3.5 h-3.5" />
              <span>Sblocca Vault</span>
            </button>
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
            onClick={() => setNotice(null)}
            className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Ordered Collapsible Sections */}
      <div className="space-y-4">
        {sectionOrder.map((secId) => renderSection(secId))}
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
        visibleIds={sectionOrder}
        sectionMetaMap={sectionMetaMap}
        initialIndex={dragInitialIndexRef.current}
        slotPitch={dragSlotPitch}
        getDragSlotRef={getDragSlotRef}
      />

      {/* Modal: Manual / Edit Payslip */}
      {showPayslipModal && (
        <SwipeableSheet
          onDismiss={() => {
            if (!savingPayslip) setShowPayslipModal(false);
          }}
          disabled={savingPayslip}
          mobileBreakpoint="sm"
          portal
          asForm
          onSubmit={handleSubmitPayslip}
          backdropClassName="fixed inset-0 z-[85] flex items-end sm:items-center justify-center p-0 sm:p-4 safe-sheet-backdrop bg-slate-950/60 backdrop-blur-xs"
          sheetClassName="w-full sm:max-w-lg max-h-[min(92dvh,100%)] flex flex-col rounded-t-3xl sm:rounded-2xl border-t sm:border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
        >
          <div className="sm:hidden pt-2.5 pb-0.5 flex justify-center shrink-0">
            <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
          </div>
          <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {editingPayslipId ? 'Modifica Busta Paga' : 'Nuova Busta Paga'}
              </h3>
              <button
                type="button"
                onClick={() => setShowPayslipModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3 text-xs">
              <div className="grid grid-cols-3 gap-2.5">
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Anno</span>
                  <input
                    type="number"
                    min={1990}
                    max={2060}
                    required
                    value={payYear}
                    onChange={(e) => setPayYear(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Mese</span>
                  <select
                    value={payMonth}
                    onChange={(e) => setPayMonth(Number(e.target.value))}
                    className="w-full px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    {ITALIAN_MONTHS.map((mName, idx) => (
                      <option key={mName} value={idx + 1}>
                        {mName}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Mensilità</span>
                  <select
                    value={paySpecialTag}
                    onChange={(e) =>
                      setPaySpecialTag(e.target.value as '' | 'Tredicesima' | 'Quattordicesima')
                    }
                    className="w-full px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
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
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Lordo competenze (€)
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="es. 3100,00"
                    value={payGross}
                    onChange={(e) => setPayGross(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <label className="space-y-1">
                  <span className="text-slate-600 dark:text-slate-400">IRPEF (€)</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={payIrpef}
                    onChange={(e) => setPayIrpef(e.target.value)}
                    className="w-full px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-600 dark:text-slate-400">INPS Dip. (€)</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={payInps}
                    onChange={(e) => setPayInps(e.target.value)}
                    className="w-full px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-600 dark:text-slate-400">TFR mese (€)</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={payTfr}
                    onChange={(e) => setPayTfr(e.target.value)}
                    className="w-full px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-600 dark:text-slate-400">Straord./Premi (€)</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={payOvertime}
                    onChange={(e) => setPayOvertime(e.target.value)}
                    className="w-full px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Azienda / Datore di Lavoro
                </span>
                <input
                  type="text"
                  value={payCompany}
                  onChange={(e) => setPayCompany(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Note</span>
                <input
                  type="text"
                  placeholder="es. Scatto anzianità, bonus, conguaglio..."
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </label>
            </div>
            <div className="px-4 sm:px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowPayslipModal(false)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Annulla
              </button>
              <button
                type="submit"
                disabled={savingPayslip}
                className="px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                {savingPayslip && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Salva Busta Paga</span>
              </button>
            </div>
        </SwipeableSheet>
      )}

      {/* Modal: RAL Annual History */}
      {showRalModal && (
        <SwipeableSheet
          onDismiss={() => {
            if (!savingRal) setShowRalModal(false);
          }}
          disabled={savingRal}
          mobileBreakpoint="sm"
          portal
          asForm
          onSubmit={handleSubmitRalHistory}
          backdropClassName="fixed inset-0 z-[85] flex items-end sm:items-center justify-center p-0 sm:p-4 safe-sheet-backdrop bg-slate-950/60 backdrop-blur-xs"
          sheetClassName="w-full sm:max-w-md max-h-[min(92dvh,100%)] flex flex-col rounded-t-3xl sm:rounded-2xl border-t sm:border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
        >
          <div className="sm:hidden pt-2.5 pb-0.5 flex justify-center shrink-0">
            <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
          </div>
          <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Inserisci RAL Annuale (CUD / Contratto)
              </h3>
              <button
                type="button"
                onClick={() => setShowRalModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3 text-xs overflow-y-auto">
              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Anno *</span>
                  <input
                    type="number"
                    min={1985}
                    max={2060}
                    required
                    value={ralYear}
                    onChange={(e) => setRalYear(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-sky-700 dark:text-sky-300">
                    RAL Lorda (€) *
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    placeholder="es. 38000"
                    value={ralGross}
                    onChange={(e) => setRalGross(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Netto Annuo Reale (€ opzionale)
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="Lascia vuoto per stimarlo automaticamente"
                  value={ralNetAnnual}
                  onChange={(e) => setRalNetAnnual(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                />
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Azienda</span>
                  <input
                    type="text"
                    value={ralCompany}
                    onChange={(e) => setRalCompany(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Livello / Ruolo
                  </span>
                  <input
                    type="text"
                    placeholder="es. B2 / Senior"
                    value={ralLevel}
                    onChange={(e) => setRalLevel(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Note</span>
                <input
                  type="text"
                  placeholder="es. Cambio lavoro, aumento merito, MBO..."
                  value={ralNotes}
                  onChange={(e) => setRalNotes(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </label>
            </div>
            <div className="px-4 sm:px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowRalModal(false)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Annulla
              </button>
              <button
                type="submit"
                disabled={savingRal}
                className="px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                {savingRal && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Salva RAL</span>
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
          backdropClassName="fixed inset-0 z-[85] flex items-end sm:items-center justify-center p-0 sm:p-4 safe-sheet-backdrop bg-slate-950/60 backdrop-blur-xs"
          sheetClassName="w-full sm:max-w-3xl max-h-[min(92dvh,100%)] flex flex-col rounded-t-3xl sm:rounded-2xl border-t sm:border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
        >
          <div className="sm:hidden pt-2.5 pb-0.5 flex justify-center shrink-0">
            <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
          </div>
          <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-2 shrink-0">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                  {formatPayslipPeriodLabel(inspectingPayslip)} ·{' '}
                  {formatCedolinoHolderLabel(inspectingPayslip.holder)}
                </h3>
                {inspectingPayslip.parsedFromPdf && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-200/80 dark:border-sky-500/25">
                    <Lock className="w-2.5 h-2.5" />
                    Certificato PDF · Non modificabile
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {inspectingPayslip.company || savedProfile.companyName || 'Datore di Lavoro'}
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
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <HelpCircle className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Significato voci</span>
              </button>
              <button
                type="button"
                onClick={() => setInspectingPayslipId(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4 text-xs">
            {/* Economic Highlights */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-500/25 bg-emerald-50/60 dark:bg-emerald-500/5 p-2.5">
                <div className="text-[10px] uppercase tracking-wide font-semibold text-emerald-700 dark:text-emerald-300">
                  Netto in Busta
                </div>
                <div className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                  {formatEur(inspectingPayslip.netPayEur, 2)}
                </div>
              </div>
              <div className="rounded-xl border border-sky-200/80 dark:border-sky-500/25 bg-sky-50/60 dark:bg-sky-500/5 p-2.5">
                <div className="text-[10px] uppercase tracking-wide font-semibold text-sky-700 dark:text-sky-300">
                  Tot. Competenze
                </div>
                <div className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                  {formatEur(inspectingPayslip.grossPayEur, 2)}
                </div>
              </div>
              <div className="rounded-xl border border-rose-200/80 dark:border-rose-500/25 bg-rose-50/60 dark:bg-rose-500/5 p-2.5">
                <div className="text-[10px] uppercase tracking-wide font-semibold text-rose-700 dark:text-rose-300">
                  Tot. Trattenute
                </div>
                <div className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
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
              <div className="rounded-xl border border-amber-200/80 dark:border-amber-500/25 bg-amber-50/60 dark:bg-amber-500/5 p-2.5">
                <div className="text-[10px] uppercase tracking-wide font-semibold text-amber-700 dark:text-amber-300">
                  Quota TFR Mese
                </div>
                <div className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                  {formatEur(inspectingPayslip.tfrMonthEur, 2)}
                </div>
              </div>
              <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-500/25 bg-indigo-50/60 dark:bg-indigo-500/5 p-2.5 col-span-2 sm:col-span-1">
                <div className="text-[10px] uppercase tracking-wide font-semibold text-indigo-700 dark:text-indigo-300">
                  Fondo TFR Tot.
                </div>
                <div className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                  {formatEur(inspectingPayslip.tfrFundTotalEur, 2)}
                </div>
              </div>
            </div>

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
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3 space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                  Inquadramento Contrattuale & Presenza
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {inspectingPayslip.contractType && (
                    <div>
                      <div className="text-[10px] text-slate-500">Tipo Contratto</div>
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        {formatContractTypeLabel(inspectingPayslip.contractType)}
                      </div>
                    </div>
                  )}
                  {inspectingPayslip.ccnlName && (
                    <div>
                      <div className="text-[10px] text-slate-500">CCNL</div>
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        {inspectingPayslip.ccnlName}
                      </div>
                    </div>
                  )}
                  {inspectingPayslip.level && (
                    <div>
                      <div className="text-[10px] text-slate-500">Livello</div>
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        {inspectingPayslip.level}
                      </div>
                    </div>
                  )}
                  {inspectingPayslip.hireDate && (
                    <div>
                      <div className="text-[10px] text-slate-500">Data Assunzione</div>
                      <div className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                        {inspectingPayslip.hireDate}
                      </div>
                    </div>
                  )}
                  {inspectingPayslip.partTimePct && (
                    <div>
                      <div className="text-[10px] text-slate-500">Orario Contratto</div>
                      <div className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                        {inspectingPayslip.partTimePct < 100
                          ? `Part-Time ${inspectingPayslip.partTimePct}%`
                          : 'Full-Time 100%'}
                      </div>
                    </div>
                  )}
                  {(inspectingPayslip.workedDays !== undefined ||
                    inspectingPayslip.workedHours !== undefined) && (
                    <div>
                      <div className="text-[10px] text-slate-500">Lavorato</div>
                      <div className="font-mono font-semibold text-slate-800 dark:text-slate-200">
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
                      <div className="text-[10px] text-slate-500">Destinazione TFR</div>
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        {inspectingPayslip.tfrDestinationDetected === 'fondo_pensione'
                          ? inspectingPayslip.fondoPensioneName || 'Fondo Pensione'
                          : inspectingPayslip.tfrDestinationDetected === 'inps_tesoreria'
                            ? 'INPS Tesoreria'
                            : 'In Azienda'}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Fixed Salary Elements */}
            {inspectingPayslip.fixedElements && inspectingPayslip.fixedElements.length > 0 && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                    Elementi Fissi della Retribuzione ({inspectingPayslip.fixedElements.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setGlossaryCategory('testata');
                      setShowGlossaryModal(true);
                    }}
                    className="text-[11px] font-medium text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap"
                  >
                    Cos’è la testata?
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {inspectingPayslip.fixedElements.map((fe, idx) => (
                    <div
                      key={`${fe.label}-${idx}`}
                      className="rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 px-2.5 py-2 space-y-0.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-slate-700 dark:text-slate-300 truncate">
                          {fe.label}
                        </span>
                        <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 shrink-0">
                          {formatEur(fe.amountEur, 2)}
                        </span>
                      </div>
                      {showLineExplanations && (
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-snug">
                          {explainPayslipLineItem(fe.label)}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Full Line Items Table */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="px-3 py-2 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                  Voci Analitiche del Cedolino ({inspectingPayslip.lineItems?.length || 0})
                </span>
                <div className="flex items-center gap-3">
                  {inspectingPayslip.lineItems && inspectingPayslip.lineItems.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowLineExplanations((v) => !v)}
                      className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap"
                    >
                      {showLineExplanations ? 'Nascondi spiegazioni' : 'Mostra spiegazioni'}
                    </button>
                  )}
                  {inspectingPayslip.parsedFromPdf &&
                    (inspectingPayslip.deepVersion || 0) < CURRENT_PAYSLIP_DEEP_VERSION &&
                    !readOnly &&
                    vaultState.configured &&
                    !vaultState.unlocked && (
                      <button
                        type="button"
                        onClick={() => {
                          setInspectingPayslipId(null);
                          setVaultModalMode('unlock');
                          setVaultModalOpen(true);
                        }}
                        className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 hover:underline inline-flex items-center gap-1"
                      >
                        <Unlock className="w-3 h-3" />
                        Sblocca Vault per aggiornare tutte le voci
                      </button>
                    )}
                </div>
              </div>
              {inspectingPayslip.lineItems && inspectingPayslip.lineItems.length > 0 ? (
                <div className="overflow-x-auto max-h-72 overflow-y-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead className="sticky top-0 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase text-slate-500">
                      <tr>
                        <th className="text-left py-1.5 px-2.5">Cod.</th>
                        <th className="text-left py-1.5 px-2">Descrizione Voce</th>
                        <th className="text-right py-1.5 px-2">Q.tà/Base</th>
                        <th className="text-right py-1.5 px-2">Competenze</th>
                        <th className="text-right py-1.5 px-2.5">Trattenute</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                      {inspectingPayslip.lineItems.map((li, i) => (
                        <tr key={`${li.code || 'row'}-${i}`}>
                          <td className="py-1.5 px-2.5 font-mono text-[11px] text-slate-400 whitespace-nowrap align-top">
                            {li.code || '—'}
                          </td>
                          <td className="py-1.5 px-2 text-slate-800 dark:text-slate-200 align-top">
                            <div className="font-medium">{li.description}</div>
                            {showLineExplanations && (
                              <div className="text-[10px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                                {explainPayslipLineItem(li.description, {
                                  isDeduction:
                                    li.trattenuteEur !== undefined && li.competenzeEur === undefined,
                                })}
                              </div>
                            )}
                          </td>
                          <td className="py-1.5 px-2 text-right font-mono text-slate-500 whitespace-nowrap align-top">
                            {li.quantityOrBase || '—'}
                          </td>
                          <td className="py-1.5 px-2 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-300 whitespace-nowrap align-top">
                            {li.competenzeEur !== undefined
                              ? `+${formatEur(li.competenzeEur, 2)}`
                              : '—'}
                          </td>
                          <td className="py-1.5 px-2.5 text-right font-mono tabular-nums text-rose-600 dark:text-rose-400 whitespace-nowrap align-top">
                            {li.trattenuteEur !== undefined
                              ? `-${formatEur(li.trattenuteEur, 2)}`
                              : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-3.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {inspectingPayslip.parsedFromPdf
                    ? 'Le voci analitiche vengono sincronizzate automaticamente dal PDF quando il Vault è sbloccato.'
                    : 'Busta paga inserita manualmente: carica il Cedolino PDF in Documenti per estrarre in automatico ogni singola voce.'}
                </div>
              )}
            </div>

            {/* Fiscal, INPS & YTD Details */}
            {(inspectingPayslip.taxableInpsEur !== undefined ||
              inspectingPayslip.taxableIrpefEur !== undefined ||
              inspectingPayslip.irpefGrossEur !== undefined ||
              inspectingPayslip.irpefDeductionsEur !== undefined ||
              inspectingPayslip.regionalSurtaxEur !== undefined ||
              inspectingPayslip.municipalSurtaxEur !== undefined ||
              inspectingPayslip.ytdGrossEur !== undefined ||
              inspectingPayslip.ytdInpsEur !== undefined ||
              inspectingPayslip.ytdIrpefEur !== undefined) && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                    Dettaglio Fiscale, Contributivo & Progressivi Annui (YTD)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setGlossaryCategory('fisco');
                      setShowGlossaryModal(true);
                    }}
                    className="text-[11px] font-medium text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap"
                  >
                    Spiega INPS / IRPEF / YTD
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                  {inspectingPayslip.taxableInpsEur !== undefined && (
                    <div className="flex justify-between gap-2 bg-slate-50 dark:bg-slate-950/60 px-2.5 py-1.5 rounded-lg">
                      <span className="text-slate-500">Imponibile INPS</span>
                      <span className="font-mono font-semibold">
                        {formatEur(inspectingPayslip.taxableInpsEur, 2)}
                      </span>
                    </div>
                  )}
                  {inspectingPayslip.taxableIrpefEur !== undefined && (
                    <div className="flex justify-between gap-2 bg-slate-50 dark:bg-slate-950/60 px-2.5 py-1.5 rounded-lg">
                      <span className="text-slate-500">Imponibile IRPEF</span>
                      <span className="font-mono font-semibold">
                        {formatEur(inspectingPayslip.taxableIrpefEur, 2)}
                      </span>
                    </div>
                  )}
                  {inspectingPayslip.irpefGrossEur !== undefined && (
                    <div className="flex justify-between gap-2 bg-slate-50 dark:bg-slate-950/60 px-2.5 py-1.5 rounded-lg">
                      <span className="text-slate-500">IRPEF Lorda</span>
                      <span className="font-mono font-semibold">
                        {formatEur(inspectingPayslip.irpefGrossEur, 2)}
                      </span>
                    </div>
                  )}
                  {inspectingPayslip.irpefDeductionsEur !== undefined && (
                    <div className="flex justify-between gap-2 bg-slate-50 dark:bg-slate-950/60 px-2.5 py-1.5 rounded-lg">
                      <span className="text-slate-500">Detrazioni Lav. Dip.</span>
                      <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-300">
                        {formatEur(inspectingPayslip.irpefDeductionsEur, 2)}
                      </span>
                    </div>
                  )}
                  {inspectingPayslip.regionalSurtaxEur !== undefined && (
                    <div className="flex justify-between gap-2 bg-slate-50 dark:bg-slate-950/60 px-2.5 py-1.5 rounded-lg">
                      <span className="text-slate-500">Addiz. Regionale</span>
                      <span className="font-mono font-semibold">
                        {formatEur(inspectingPayslip.regionalSurtaxEur, 2)}
                      </span>
                    </div>
                  )}
                  {inspectingPayslip.municipalSurtaxEur !== undefined && (
                    <div className="flex justify-between gap-2 bg-slate-50 dark:bg-slate-950/60 px-2.5 py-1.5 rounded-lg">
                      <span className="text-slate-500">Addiz. Comunale</span>
                      <span className="font-mono font-semibold">
                        {formatEur(inspectingPayslip.municipalSurtaxEur, 2)}
                      </span>
                    </div>
                  )}
                  {inspectingPayslip.ytdGrossEur !== undefined && (
                    <div className="flex justify-between gap-2 bg-indigo-50/50 dark:bg-indigo-500/5 px-2.5 py-1.5 rounded-lg">
                      <span className="text-slate-500">Imponibile YTD</span>
                      <span className="font-mono font-semibold text-indigo-700 dark:text-indigo-300">
                        {formatEur(inspectingPayslip.ytdGrossEur, 2)}
                      </span>
                    </div>
                  )}
                  {inspectingPayslip.ytdInpsEur !== undefined && (
                    <div className="flex justify-between gap-2 bg-indigo-50/50 dark:bg-indigo-500/5 px-2.5 py-1.5 rounded-lg">
                      <span className="text-slate-500">INPS YTD</span>
                      <span className="font-mono font-semibold text-indigo-700 dark:text-indigo-300">
                        {formatEur(inspectingPayslip.ytdInpsEur, 2)}
                      </span>
                    </div>
                  )}
                  {inspectingPayslip.ytdIrpefEur !== undefined && (
                    <div className="flex justify-between gap-2 bg-indigo-50/50 dark:bg-indigo-500/5 px-2.5 py-1.5 rounded-lg">
                      <span className="text-slate-500">IRPEF YTD</span>
                      <span className="font-mono font-semibold text-indigo-700 dark:text-indigo-300">
                        {formatEur(inspectingPayslip.ytdIrpefEur, 2)}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Leave Balances (Ferie / ROL / Ex-Festività) */}
            {inspectingPayslip.leaveBalances &&
              (inspectingPayslip.leaveBalances.ferieResiduo !== undefined ||
                inspectingPayslip.leaveBalances.ferieMaturate !== undefined ||
                inspectingPayslip.leaveBalances.rolResiduo !== undefined ||
                inspectingPayslip.leaveBalances.rolMaturate !== undefined ||
                inspectingPayslip.leaveBalances.exFestResiduo !== undefined) && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                    Situazione Ferie, ROL & Ex-Festività
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {(
                      [
                        inspectingPayslip.leaveBalances.ferieResiduo !== undefined ||
                        inspectingPayslip.leaveBalances.ferieMaturate !== undefined ||
                        inspectingPayslip.leaveBalances.feriePrev !== undefined
                          ? {
                              label: 'Ferie',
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
                              label: 'ROL / Permessi',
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
                          className="rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-2.5 space-y-1"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-slate-800 dark:text-slate-200">
                              {item.label}
                            </span>
                            <span className="font-mono font-bold text-sky-700 dark:text-sky-300">
                              {item.residuo ?? '—'} {inspectingPayslip.leaveBalances?.unit || ''}
                            </span>
                          </div>
                          {(item.ap !== undefined ||
                            item.maturate !== undefined ||
                            item.godute !== undefined) && (
                            <div className="text-[10px] font-mono text-slate-500 flex flex-wrap gap-2">
                              {item.ap !== undefined && <span>A.P.: {item.ap}</span>}
                              {item.maturate !== undefined && <span>Mat.: {item.maturate}</span>}
                              {item.godute !== undefined && <span>God.: {item.godute}</span>}
                            </div>
                          )}
                        </div>
                      ) : null
                    )}
                  </div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 pt-0.5">
                    A.P. = residuo Anno Precedente · Mat. = maturate nell’anno · God. = fruite
                    nell’anno · Residuo = saldo disponibile (A.P. + Mat. − God.).
                  </p>
                </div>
              )}

            {/* Personal Notes (only editable annotation) */}
            {!readOnly ? (
              <form onSubmit={handleSaveInspectNote} className="space-y-1.5 pt-1">
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                    Nota personale (opzionale — non modifica i dati certificati PDF)
                  </span>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={inspectNoteDraft}
                      onChange={(e) => setInspectNoteDraft(e.target.value)}
                      placeholder="es. Rimborso spese trasferta, premio produzione..."
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                    <button
                      type="submit"
                      disabled={savingInspectNote}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-semibold text-xs inline-flex items-center gap-1"
                    >
                      {savingInspectNote && <Loader2 className="w-3 h-3 animate-spin" />}
                      Salva nota
                    </button>
                  </div>
                </label>
              </form>
            ) : (
              inspectingPayslip.notes && (
                <div className="text-[11px] text-slate-600 dark:text-slate-400">
                  <strong>Note:</strong> {inspectingPayslip.notes}
                </div>
              )
            )}
          </div>

          <div className="px-4 sm:px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setInspectingPayslipId(null)}
              className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold"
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
          backdropClassName="fixed inset-0 z-[85] flex items-end sm:items-center justify-center p-0 sm:p-4 safe-sheet-backdrop bg-slate-950/60 backdrop-blur-xs"
          sheetClassName="w-full sm:max-w-2xl max-h-[min(92dvh,100%)] flex flex-col rounded-t-3xl sm:rounded-2xl border-t sm:border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
        >
          <div className="sm:hidden pt-2.5 pb-0.5 flex justify-center shrink-0">
            <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
          </div>
          <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Profilo Lavoro & Parametri Pensione · {formatCedolinoHolderLabel(activeHolder)}
              </h3>
              <button
                type="button"
                onClick={() => setShowProfileModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4 text-xs">
              {Object.keys(activeProfileLocks).length > 0 && (
                <div className="rounded-xl border border-sky-200 dark:border-sky-500/30 bg-sky-50/70 dark:bg-sky-500/10 px-3.5 py-2.5 flex items-start gap-2.5 text-sky-900 dark:text-sky-200">
                  <Lock className="w-4 h-4 shrink-0 mt-0.5 text-sky-600 dark:text-sky-400" />
                  <div className="text-[11px] leading-relaxed">
                    <strong>Campi certificati dal Cedolino PDF:</strong> i parametri contrattuali
                    rilevati nei tuoi cedolini (es. azienda, contratto, CCNL, livello, assunzione,
                    TFR) sono bloccati in sola lettura e si aggiornano in automatico quando carichi
                    nuovi cedolini.
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Anno Nascita
                  </span>
                  <input
                    type="number"
                    min={1945}
                    max={2010}
                    value={profileDraft.birthYear}
                    onChange={(e) =>
                      setProfileDraft((p) => ({ ...p, birthYear: Number(e.target.value) }))
                    }
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Genere</span>
                  <select
                    value={profileDraft.gender}
                    onChange={(e) =>
                      setProfileDraft((p) => ({ ...p, gender: e.target.value as 'M' | 'F' }))
                    }
                    className="w-full px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    <option value="M">Uomo (42a 10m ant.)</option>
                    <option value="F">Donna (41a 10m ant.)</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center justify-between gap-1">
                    <span>Inizio Lavoro</span>
                    {activeProfileLocks.workStartYear && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] text-sky-600 dark:text-sky-400">
                        <Lock className="w-2.5 h-2.5" />
                        PDF
                      </span>
                    )}
                  </span>
                  <input
                    type="number"
                    min={1970}
                    max={2040}
                    disabled={Boolean(activeProfileLocks.workStartYear)}
                    value={profileDraft.workStartYear}
                    onChange={(e) =>
                      setProfileDraft((p) => ({ ...p, workStartYear: Number(e.target.value) }))
                    }
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono disabled:opacity-75 disabled:cursor-not-allowed disabled:bg-slate-100 dark:disabled:bg-slate-900"
                  />
                  {activeProfileLocks.workStartYear && (
                    <span className="block text-[10px] text-sky-700 dark:text-sky-300 truncate">
                      {activeProfileLocks.workStartYear.sourceLabel}
                    </span>
                  )}
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Anni Extra Pregressi
                  </span>
                  <input
                    type="number"
                    step="0.5"
                    min={0}
                    max={40}
                    value={profileDraft.priorContributiveYears}
                    onChange={(e) =>
                      setProfileDraft((p) => ({
                        ...p,
                        priorContributiveYears: Number(e.target.value) || 0,
                      }))
                    }
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center justify-between gap-1">
                    <span>Azienda</span>
                    {activeProfileLocks.companyName && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] text-sky-600 dark:text-sky-400">
                        <Lock className="w-2.5 h-2.5" />
                        PDF
                      </span>
                    )}
                  </span>
                  <input
                    type="text"
                    disabled={Boolean(activeProfileLocks.companyName)}
                    value={profileDraft.companyName || ''}
                    onChange={(e) =>
                      setProfileDraft((p) => ({ ...p, companyName: e.target.value }))
                    }
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 disabled:opacity-75 disabled:cursor-not-allowed disabled:bg-slate-100 dark:disabled:bg-slate-900"
                  />
                  {activeProfileLocks.companyName && (
                    <span className="block text-[10px] text-sky-700 dark:text-sky-300 truncate">
                      {activeProfileLocks.companyName.sourceLabel}
                    </span>
                  )}
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center justify-between gap-1">
                    <span>CCNL</span>
                    {activeProfileLocks.ccnlName && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] text-sky-600 dark:text-sky-400">
                        <Lock className="w-2.5 h-2.5" />
                        PDF
                      </span>
                    )}
                  </span>
                  <input
                    type="text"
                    disabled={Boolean(activeProfileLocks.ccnlName)}
                    value={profileDraft.ccnlName || ''}
                    onChange={(e) => setProfileDraft((p) => ({ ...p, ccnlName: e.target.value }))}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 disabled:opacity-75 disabled:cursor-not-allowed disabled:bg-slate-100 dark:disabled:bg-slate-900"
                  />
                  {activeProfileLocks.ccnlName && (
                    <span className="block text-[10px] text-sky-700 dark:text-sky-300 truncate">
                      {activeProfileLocks.ccnlName.sourceLabel}
                    </span>
                  )}
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center justify-between gap-1">
                    <span>Livello / Inquadramento</span>
                    {activeProfileLocks.currentLevel && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] text-sky-600 dark:text-sky-400">
                        <Lock className="w-2.5 h-2.5" />
                        PDF
                      </span>
                    )}
                  </span>
                  <input
                    type="text"
                    disabled={Boolean(activeProfileLocks.currentLevel)}
                    value={profileDraft.currentLevel || ''}
                    onChange={(e) =>
                      setProfileDraft((p) => ({ ...p, currentLevel: e.target.value }))
                    }
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 disabled:opacity-75 disabled:cursor-not-allowed disabled:bg-slate-100 dark:disabled:bg-slate-900"
                  />
                  {activeProfileLocks.currentLevel && (
                    <span className="block text-[10px] text-sky-700 dark:text-sky-300 truncate">
                      {activeProfileLocks.currentLevel.sourceLabel}
                    </span>
                  )}
                </label>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center justify-between gap-1">
                    <span>Contratto</span>
                    {activeProfileLocks.contractType && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] text-sky-600 dark:text-sky-400">
                        <Lock className="w-2.5 h-2.5" />
                        PDF
                      </span>
                    )}
                  </span>
                  <select
                    disabled={Boolean(activeProfileLocks.contractType)}
                    value={profileDraft.contractType}
                    onChange={(e) =>
                      setProfileDraft((p) => ({
                        ...p,
                        contractType: e.target.value as WorkCareerProfile['contractType'],
                      }))
                    }
                    className="w-full px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 disabled:opacity-75 disabled:cursor-not-allowed disabled:bg-slate-100 dark:disabled:bg-slate-900"
                  >
                    <option value="indeterminato">Tempo Indeterminato</option>
                    <option value="determinato">Tempo Determinato</option>
                    <option value="pa">Pubblica Amministrazione</option>
                    <option value="apprendistato">Apprendistato</option>
                    <option value="autonomo">Autonomo / P.IVA</option>
                  </select>
                  {activeProfileLocks.contractType && (
                    <span className="block text-[10px] text-sky-700 dark:text-sky-300 truncate">
                      {activeProfileLocks.contractType.sourceLabel}
                    </span>
                  )}
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center justify-between gap-1">
                    <span>Mensilità</span>
                    {activeProfileLocks.mensilitaCount && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] text-sky-600 dark:text-sky-400">
                        <Lock className="w-2.5 h-2.5" />
                        PDF
                      </span>
                    )}
                  </span>
                  <select
                    disabled={Boolean(activeProfileLocks.mensilitaCount)}
                    value={profileDraft.mensilitaCount}
                    onChange={(e) =>
                      setProfileDraft((p) => ({
                        ...p,
                        mensilitaCount: Number(e.target.value) as 12 | 13 | 14,
                      }))
                    }
                    className="w-full px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 disabled:opacity-75 disabled:cursor-not-allowed disabled:bg-slate-100 dark:disabled:bg-slate-900"
                  >
                    <option value={12}>12 mensilità</option>
                    <option value={13}>13 mensilità</option>
                    <option value={14}>14 mensilità</option>
                  </select>
                  {activeProfileLocks.mensilitaCount && (
                    <span className="block text-[10px] text-sky-700 dark:text-sky-300 truncate">
                      {activeProfileLocks.mensilitaCount.sourceLabel}
                    </span>
                  )}
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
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
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </label>
              </div>

              <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-500/25 bg-indigo-50/40 dark:bg-indigo-500/5 p-3 space-y-2.5">
                <div className="font-bold text-indigo-800 dark:text-indigo-200">
                  Dati INPS & TFR / Fondo Pensione
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      Montante INPS Reale (€)
                    </span>
                    <input
                      type="number"
                      min={0}
                      step="100"
                      placeholder="0 = stimato"
                      value={profileDraft.priorInpsMontanteEur || ''}
                      onChange={(e) =>
                        setProfileDraft((p) => ({
                          ...p,
                          priorInpsMontanteEur: Number(e.target.value) || 0,
                        }))
                      }
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center justify-between gap-1">
                      <span>Destinazione TFR</span>
                      {activeProfileLocks.tfrDestination && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] text-sky-600 dark:text-sky-400">
                          <Lock className="w-2.5 h-2.5" />
                          PDF
                        </span>
                      )}
                    </span>
                    <select
                      disabled={Boolean(activeProfileLocks.tfrDestination)}
                      value={profileDraft.tfrDestination}
                      onChange={(e) =>
                        setProfileDraft((p) => ({
                          ...p,
                          tfrDestination: e.target.value as WorkCareerProfile['tfrDestination'],
                        }))
                      }
                      className="w-full px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 disabled:opacity-75 disabled:cursor-not-allowed disabled:bg-slate-100 dark:disabled:bg-slate-900"
                    >
                      <option value="azienda">Azienda</option>
                      <option value="inps_tesoreria">INPS Tesoreria</option>
                      <option value="fondo_pensione">Fondo Pensione</option>
                    </select>
                    {activeProfileLocks.tfrDestination && (
                      <span className="block text-[10px] text-sky-700 dark:text-sky-300 truncate">
                        {activeProfileLocks.tfrDestination.sourceLabel}
                      </span>
                    )}
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      Saldo TFR / Fondo Attuale (€)
                    </span>
                    <input
                      type="number"
                      min={0}
                      step="100"
                      value={profileDraft.fondoPensioneBalanceEur || ''}
                      onChange={(e) =>
                        setProfileDraft((p) => ({
                          ...p,
                          fondoPensioneBalanceEur: Number(e.target.value) || 0,
                        }))
                      }
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <label className="space-y-1">
                    <span className="text-slate-600 dark:text-slate-400 flex items-center justify-between gap-1">
                      <span>Nome Fondo</span>
                      {activeProfileLocks.fondoPensioneName && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] text-sky-600 dark:text-sky-400">
                          <Lock className="w-2.5 h-2.5" />
                          PDF
                        </span>
                      )}
                    </span>
                    <input
                      type="text"
                      placeholder="es. Cometa / Fonte"
                      disabled={Boolean(activeProfileLocks.fondoPensioneName)}
                      value={profileDraft.fondoPensioneName || ''}
                      onChange={(e) =>
                        setProfileDraft((p) => ({ ...p, fondoPensioneName: e.target.value }))
                      }
                      className="w-full px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 disabled:opacity-75 disabled:cursor-not-allowed disabled:bg-slate-100 dark:disabled:bg-slate-900"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-600 dark:text-slate-400">Extra Fondo %</span>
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
                      className="w-full px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-600 dark:text-slate-400">Crescita RAL %</span>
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
                      className="w-full px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-600 dark:text-slate-400">Rendimento Fondo %</span>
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
                      className="w-full px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                    />
                  </label>
                </div>
              </div>
            </div>
            <div className="px-4 sm:px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowProfileModal(false)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Annulla
              </button>
              <button
                type="submit"
                disabled={savingProfile}
                className="px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                {savingProfile && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Salva Profilo</span>
              </button>
            </div>
        </SwipeableSheet>
      )}

      {/* Delete confirmation modal */}
      {pendingDeleteId && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Eliminare {pendingDeleteId.label}?
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Verrà rimosso solo il record statistico da Lavoro (il PDF originale in Documenti
                  resterà intatto).
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setPendingDeleteId(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Annulla
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Elimina</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Vault Unlock Modal (for encrypted cedolini PDFs awaiting automatic sync) */}
      {!readOnly && onSaveVaultE2eeConfig && (
        <VaultLockModal
          open={vaultModalOpen}
          mode={vaultModalMode}
          uid={ownerUid}
          userEmail={userEmail}
          reasonMessage="Sblocca il Vault per decifrare in RAM e sincronizzare automaticamente i dati dai tuoi cedolini PDF."
          onSaveConfig={onSaveVaultE2eeConfig}
          onUnlocked={() => {
            setVaultModalOpen(false);
            setNotice({
              tone: 'ok',
              text: 'Vault sbloccato: sincronizzazione automatica dei cedolini in corso.',
            });
          }}
          onClose={() => {
            setVaultModalOpen(false);
          }}
        />
      )}
      {/* Modal: Guida Voci Cedolino */}
      {showGlossaryModal && (
        <SwipeableSheet
          onDismiss={() => setShowGlossaryModal(false)}
          mobileBreakpoint="sm"
          portal
          backdropClassName="fixed inset-0 z-[90] flex items-end sm:items-center justify-center p-0 sm:p-4 safe-sheet-backdrop bg-slate-950/60 backdrop-blur-xs"
          sheetClassName="w-full sm:max-w-3xl max-h-[min(92dvh,100%)] flex flex-col rounded-t-3xl sm:rounded-2xl border-t sm:border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
        >
          <div className="sm:hidden pt-2.5 pb-0.5 flex justify-center shrink-0">
            <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
          </div>
          <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Guida alle Voci del Cedolino</span>
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Significato pratico di testata, competenze, trattenute, INPS, IRPEF, TFR e ferie.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowGlossaryModal(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-4 sm:px-5 py-3 border-b border-slate-200/80 dark:border-slate-800 space-y-2.5 shrink-0">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={glossaryQuery}
                onChange={(e) => setGlossaryQuery(e.target.value)}
                placeholder="Cerca una voce (es. superminimo, ROL, IVS, YTD, TFR, conguaglio...)"
                className="w-full min-h-[42px] sm:min-h-[38px] pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {(
                [
                  { id: 'all', label: 'Tutte' },
                  { id: 'testata', label: 'Testata & Fissi' },
                  { id: 'corpo', label: 'Corpo & Busta' },
                  { id: 'fisco', label: 'INPS, IRPEF & YTD' },
                  { id: 'tfr_ferie', label: 'TFR & Ferie/ROL' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setGlossaryCategory(tab.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    glossaryCategory === tab.id
                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700/70'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-3">
            {filteredGlossaryEntries.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                Nessuna voce trovata per "{glossaryQuery}". Prova con termini come "IRPEF",
                "INPS", "superminimo", "TFR" o "ROL".
              </div>
            ) : (
              filteredGlossaryEntries.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5 space-y-1.5"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h4 className="text-xs sm:text-[13px] font-bold text-slate-900 dark:text-slate-100">
                      {entry.term}
                    </h4>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {PAYSLIP_GLOSSARY_CATEGORY_LABELS[entry.category]}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                    {entry.shortMeaning}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {entry.detail}
                  </p>
                  {entry.formula && (
                    <div className="pt-1 text-[11px] font-mono text-slate-700 dark:text-slate-300">
                      Formula: {entry.formula}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="px-4 sm:px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end shrink-0">
            <button
              type="button"
              onClick={() => setShowGlossaryModal(false)}
              className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold"
            >
              Chiudi
            </button>
          </div>
        </SwipeableSheet>
      )}
    </div>
  );
}
