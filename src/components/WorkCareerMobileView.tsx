import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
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
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Eye,
  FileText,
  FileUp,
  Landmark,
  Layers,
  LayoutGrid,
  List,
  Loader2,
  MoreHorizontal,
  Pencil,
  PiggyBank,
  Plus,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import {
  HomeDocumentRecord,
  WorkCareerProfile,
  WorkHolderId,
  WorkPayslipEntry,
  WorkRalHistoryItem,
} from '../types/home';
import {
  WorkAnnualSeriesPoint,
  WorkCareerAnalytics,
  WorkMonthlySeriesPoint,
} from '../utils/workCareerStore';
import {
  formatCedolinoHolderLabel,
  getOfficialCareerDocKind,
  OfficialCareerDocKind,
} from '../utils/recurringDocuments';
import { resolveDocumentDisplayFileName } from '../utils/documentVault';
import {
  getAppSettings,
  subscribeAppSettings,
  updateAppSettings,
} from '../utils/appSettings';
import { triggerHaptic } from '../utils/haptics';
import { scheduleResetLockedMobileViewportScroll } from '../utils/mobileKeyboardScroll';
import { AccessUnlockBanner } from './AccessUnlockBanner';
import { SplitSortDirection, SplitSortOption } from './SplitSortControl';
import { SettingsSortList } from './SettingsSortList';
import { SwipeableSheet } from './SwipeableSheet';
import { WorkHealthCuContribution, WorkHealthSection } from './WorkHealthSection';
import { WorkBenefitsSection } from './WorkBenefitsSection';
import { WorkWelfareSection } from './WorkWelfareSection';
import {
  WorkHealthClaimRecord,
  WorkHealthPolicyInfo,
  WorkWelfareConfig,
  WorkWelfareEntry,
} from '../types/home';

export type WorkMobileTab = 'riepilogo' | 'sanita' | 'welfare' | 'benefits' | 'grafici' | 'archivio' | 'pensione';
export type WorkPayslipSortKey = 'period' | 'net_pay';

type MobileWorkLayoutMode = 'grid' | 'list';
type WorkArtKind = 'net' | 'benefit' | 'school' | 'ral' | 'tfr';
type ActiveWorkSheet = 'section' | 'settings' | 'controls' | null;

const WORK_MOBILE_LAYOUT_KEY = 'myhome_work_mobile_layout_v1';
const WORK_MOBILE_SHOW_KPI_KEY = 'myhome_work_mobile_show_kpi_v1';

function readStoredLayout(): MobileWorkLayoutMode {
  if (typeof window === 'undefined') return 'grid';
  try {
    return window.localStorage.getItem(WORK_MOBILE_LAYOUT_KEY) === 'list' ? 'list' : 'grid';
  } catch {
    return 'grid';
  }
}

function readStoredBool(key: string, defaultValue: boolean): boolean {
  if (typeof window === 'undefined') return defaultValue;
  try {
    const val = window.localStorage.getItem(key);
    if (val === null) return defaultValue;
    return val !== 'false';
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

const CARD_SURFACE_INDIGO =
  'border-indigo-400/75 dark:border-indigo-400/45 bg-gradient-to-b from-indigo-50/90 to-indigo-100/45 dark:from-indigo-950/40 dark:to-indigo-900/45 shadow-[0_5px_14px_-3px_rgba(99,102,241,0.15),0_1px_3px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(165,180,252,0.14)]';

const WorkMetricArt = React.memo(function WorkMetricArt({
  kind,
  className = 'w-11 h-11',
}: {
  kind: WorkArtKind;
  className?: string;
}) {
  const renderArt = () => {
    switch (kind) {
      case 'net':
        return (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#d1fae5" stroke="#059669" strokeWidth="1.3" />
            <rect
              x="11.8"
              y="14.2"
              width="16.4"
              height="11.6"
              rx="2.4"
              fill="#34d399"
              stroke="#047857"
              strokeWidth="1.2"
            />
            <circle cx="20" cy="20" r="3.1" fill="#ecfdf5" stroke="#047857" strokeWidth="1.1" />
            <path
              d="M14.2 17.2 H15.6 M24.4 22.8 H25.8"
              stroke="#ecfdf5"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </>
        );
      case 'school':
        return (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#ccfbf1" stroke="#0d9488" strokeWidth="1.3" />
            <path
              d="M20 12.6 L28.5 16.8 L20 21 L11.5 16.8 Z"
              fill="#2dd4bf"
              stroke="#0f766e"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path
              d="M14.5 18.8 V23.6 C14.5 25.1 17 26.4 20 26.4 C23 26.4 25.5 25.1 25.5 23.6 V18.8"
              fill="#5eead4"
              stroke="#0f766e"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path d="M27.4 17.4 V23.2" stroke="#0f766e" strokeWidth="1.3" strokeLinecap="round" />
          </>
        );
      case 'benefit':
        return (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#fef3c7" stroke="#d97706" strokeWidth="1.3" />
            <rect
              x="12"
              y="14.5"
              width="16"
              height="11"
              rx="2.3"
              fill="#fbbf24"
              stroke="#b45309"
              strokeWidth="1.2"
            />
            <path
              d="M15.4 18.2 H24.6 M15.4 21.8 H21.6"
              stroke="#fffbeb"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </>
        );
      case 'ral':
        return (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.3" />
            <rect x="13" y="21" width="3.4" height="5.5" rx="1" fill="#38bdf8" stroke="#0369a1" strokeWidth="1" />
            <rect x="18.3" y="17.5" width="3.4" height="9" rx="1" fill="#0ea5e9" stroke="#0369a1" strokeWidth="1" />
            <rect x="23.6" y="13.5" width="3.4" height="13" rx="1" fill="#0284c7" stroke="#075985" strokeWidth="1" />
          </>
        );
      case 'tfr':
      default:
        return (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#e0e7ff" stroke="#4f46e5" strokeWidth="1.3" />
            <path
              d="M20 12 L26.5 14.8 V20 C26.5 24.2 23.6 26.8 20 28.2 C16.4 26.8 13.5 24.2 13.5 20 V14.8 Z"
              fill="#818cf8"
              stroke="#3730a3"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path
              d="M17.2 20.2 L19.2 22.2 L23.2 18"
              fill="none"
              stroke="#ffffff"
              strokeWidth="1.9"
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

export interface WorkCareerMobileViewProps {
  activeHolder: WorkHolderId;
  onChangeActiveHolder: (holder: WorkHolderId) => void;
  savedProfile: WorkCareerProfile;
  effectiveProfile: WorkCareerProfile;
  isTeacherPa: boolean;
  readOnly: boolean;
  onSignIn?: () => void;
  analytics: WorkCareerAnalytics;
  availableWorkYears: number[];
  selectedWorkYear: 'all' | number;
  onSelectWorkYear: (yr: 'all' | number) => void;
  scopedYearKpis: {
    year: number;
    latestRow: WorkMonthlySeriesPoint | null;
    avgOrdNet: number | null;
    sumNet: number;
    payslipCount: number;
    annRow: WorkAnnualSeriesPoint | null;
    sumTicketsEur: number;
    sumTicketsCount: number;
    latestTicket: WorkMonthlySeriesPoint | null;
    sumAccessoriScuola: number;
    latestAccessori: number | null;
    latestRpd: number | null;
    sumTfrEur: number;
  } | null;
  netGrowthMode: 'monthly' | 'annual';
  onChangeNetGrowthMode: (mode: 'monthly' | 'annual') => void;
  netTrendExcludeSpecial: boolean;
  onToggleNetTrendExcludeSpecial: () => void;
  netGrowthAnalytics: {
    hasSpecialMonthly: boolean;
    monthlyPoints: Array<
      WorkMonthlySeriesPoint & { deltaFromStartEur: number; deltaFromStartPct: number }
    >;
    firstMonthly:
      | (WorkMonthlySeriesPoint & { deltaFromStartEur: number; deltaFromStartPct: number })
      | null;
    lastMonthly:
      | (WorkMonthlySeriesPoint & { deltaFromStartEur: number; deltaFromStartPct: number })
      | null;
    monthlyGainEur: number | null;
    monthlyGainPct: number | null;
    annualPoints: Array<
      WorkAnnualSeriesPoint & {
        yearLabel: string;
        deltaFromStartEur: number;
        cumulativeNetPct: number;
      }
    >;
    firstAnnual:
      | (WorkAnnualSeriesPoint & {
          yearLabel: string;
          deltaFromStartEur: number;
          cumulativeNetPct: number;
        })
      | null;
    lastAnnual:
      | (WorkAnnualSeriesPoint & {
          yearLabel: string;
          deltaFromStartEur: number;
          cumulativeNetPct: number;
        })
      | null;
    annualGainEur: number | null;
    annualGainPct: number | null;
  };
  filteredMonthlySeries: WorkMonthlySeriesPoint[];
  filteredTicketSeries: WorkMonthlySeriesPoint[];
  hasAnyTicketData: boolean;
  ticketDisplayStats: {
    latestSlice: WorkMonthlySeriesPoint | null;
    targetYear: number;
    yearEur: number;
    yearCount: number;
    avgMonthEur: number;
    periodTotalEur: number;
    periodCount: number;
    monthsWithTicketsCount: number;
  };
  yearFilteredAnnualSeries: WorkAnnualSeriesPoint[];
  yearFilteredPayslipSeries: WorkMonthlySeriesPoint[];
  sortedFilteredPayslipSeries: WorkMonthlySeriesPoint[];
  payslipBySourceDocId: Map<string, WorkPayslipEntry>;
  yearFilteredOfficialCareerDocs: HomeDocumentRecord[];
  cuAnnualYears: WorkAnnualSeriesPoint[];
  selectedBreakdownPeriod: 'latest' | 'all' | number | `cu_${number}`;
  onChangeBreakdownPeriod: (p: 'latest' | 'all' | number | `cu_${number}`) => void;
  breakdownMetrics: {
    titleLabel: string;
    isCuCertified: boolean;
    cuYear?: number;
    cuTaxableIrpefEur?: number;
    cuWelfareBenefitEur?: number;
    cuHealthFundEur?: number;
    netEur: number;
    irpefEur: number;
    inpsWorkerEur: number;
    tfrEur: number;
    ticketEur: number;
    inpsEmployerEur: number;
    grossEur: number;
  } | null;
  breakdownPieData: Array<{ name: string; value: number; color: string }>;
  scenarioComparisonChartData: Array<{
    name: string;
    shortName: string;
    Stipendio: number;
    InpsNetto: number;
    Integrativa: number;
    totale: number;
  }>;
  payslips: WorkPayslipEntry[];
  cedolinoDocById: Map<string, HomeDocumentRecord>;
  officialDocById: Map<string, HomeDocumentRecord>;
  holderOfficialCareerDocs: HomeDocumentRecord[];
  isRalItemFromCu: (r: WorkRalHistoryItem) => boolean;
  payslipSort: { key: WorkPayslipSortKey; dir: SplitSortDirection };
  payslipSortOptions: readonly SplitSortOption<WorkPayslipSortKey>[];
  onChangePayslipSort: (sort: { key: WorkPayslipSortKey; dir: SplitSortDirection }) => void;
  dataTab: 'cedolini' | 'cu_docs' | 'ral';
  onChangeDataTab: (tab: 'cedolini' | 'cu_docs' | 'ral') => void;
  whatIfSalaryGrowth: number | null;
  onChangeWhatIfSalaryGrowth: (v: number | null) => void;
  whatIfFundYield: number | null;
  onChangeWhatIfFundYield: (v: number | null) => void;
  whatIfExtraPct: number | null;
  onChangeWhatIfExtraPct: (v: number | null) => void;
  whatIfTargetAge: number | null;
  onChangeWhatIfTargetAge: (v: number | null) => void;
  whatIfTfrMode: WorkCareerProfile['tfrDestination'] | null;
  onChangeWhatIfTfrMode: (v: WorkCareerProfile['tfrDestination'] | null) => void;
  hasWhatIfChanges: boolean;
  savingWhatIf: boolean;
  onResetWhatIf: () => void;
  onSaveWhatIfToProfile: () => Promise<void>;
  uploadingOfficialDocs: boolean;
  onTriggerOfficialUpload: () => void;
  notice: { tone: 'ok' | 'info' | 'warn'; text: string } | null;
  onDismissNotice: () => void;
  onOpenGlossary: () => void;
  onOpenProfileSettings: () => void;
  onInspectPayslip: (entry: WorkPayslipEntry) => void;
  onEditPayslip: (entry: WorkPayslipEntry) => void;
  onOpenInteractivePayslip: (entryId: string) => void;
  onInspectCuDoc: (docId: string) => void;
  onOpenInteractiveCuDoc: (docId: string) => void;
  onRequestDeletePayslip: (params: {
    id: string;
    label: string;
    sourceDocId?: string;
    deleteType?: 'payslip' | 'official_doc';
  }) => void;
  onRequestDeleteRalYear: (year: number) => void;
  onOpenDocuments?: () => void;
  showHealthSection?: boolean;
  healthPolicy?: WorkHealthPolicyInfo;
  healthClaims?: WorkHealthClaimRecord[];
  healthCuContributions?: WorkHealthCuContribution[];
  healthPayslipMentionCount?: number;
  onSaveHealthPolicy?: (policy: WorkHealthPolicyInfo) => Promise<void>;
  onUpsertHealthClaim?: (
    claim: Omit<WorkHealthClaimRecord, 'id'>,
    existingId?: string
  ) => Promise<void>;
  onDeleteHealthClaim?: (claimId: string) => Promise<void>;
  showWelfareSection?: boolean;
  showBenefitsSection?: boolean;
  welfareConfig?: WorkWelfareConfig;
  welfareEntries?: WorkWelfareEntry[];
  onSaveWelfareConfig?: (config: WorkWelfareConfig) => Promise<void>;
  onUpsertWelfareEntry?: (
    entry: Omit<WorkWelfareEntry, 'id'>,
    existingId?: string
  ) => Promise<void>;
  onDeleteWelfareEntry?: (entryId: string) => Promise<void>;
}

interface WorkKpiCardConfig {
  id: string;
  art: WorkArtKind;
  cornerLabel: string;
  cornerClass: string;
  title: string;
  value: string;
  sub: string;
  surfaceClass: string;
  onClick?: () => void;
}

const barTooltipCursor = {
  fill: 'rgba(56, 189, 248, 0.08)',
  stroke: 'rgba(56, 189, 248, 0.32)',
  strokeWidth: 1,
  rx: 4,
  ry: 4,
};

const tooltipContentStyle: React.CSSProperties = {
  backgroundColor: 'var(--chart-tooltip-bg)',
  border: '1px solid var(--chart-tooltip-border)',
  borderRadius: '10px',
  fontSize: '12px',
  color: 'var(--chart-tooltip-text)',
};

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

function formatContractTypeLabel(type: WorkCareerProfile['contractType']): string {
  switch (type) {
    case 'pa':
      return 'Pubblico Impiego (PA)';
    case 'determinato':
      return 'Tempo Determinato';
    case 'autonomo':
      return 'Autonomo / P.IVA';
    default:
      return 'Tempo Indeterminato';
  }
}

function formatOfficialDocKindShort(kind: OfficialCareerDocKind | null): string {
  if (kind === 'inps_estratto') return 'Estratto Conto INPS';
  if (kind === 'cu_cud') return 'Certificazione Unica (CU)';
  if (kind === 'fondo_pensione') return 'Fondo Pensione';
  if (kind === 'cedolino') return 'Cedolino';
  return 'Documento Carriera';
}

export function WorkCareerMobileView({
  activeHolder,
  onChangeActiveHolder,
  savedProfile,
  effectiveProfile,
  isTeacherPa,
  readOnly,
  onSignIn,
  analytics,
  availableWorkYears,
  selectedWorkYear,
  onSelectWorkYear,
  scopedYearKpis,
  netGrowthMode,
  onChangeNetGrowthMode,
  netTrendExcludeSpecial,
  onToggleNetTrendExcludeSpecial,
  netGrowthAnalytics,
  filteredMonthlySeries,
  filteredTicketSeries,
  hasAnyTicketData,
  ticketDisplayStats,
  yearFilteredAnnualSeries,
  yearFilteredPayslipSeries,
  sortedFilteredPayslipSeries,
  yearFilteredOfficialCareerDocs,
  cuAnnualYears,
  selectedBreakdownPeriod,
  onChangeBreakdownPeriod,
  breakdownMetrics,
  breakdownPieData,
  scenarioComparisonChartData,
  payslips,
  cedolinoDocById,
  officialDocById,
  holderOfficialCareerDocs,
  isRalItemFromCu,
  payslipSort,
  payslipSortOptions,
  onChangePayslipSort,
  dataTab,
  onChangeDataTab,
  whatIfSalaryGrowth,
  onChangeWhatIfSalaryGrowth,
  whatIfFundYield,
  onChangeWhatIfFundYield,
  whatIfExtraPct,
  onChangeWhatIfExtraPct,
  whatIfTargetAge,
  onChangeWhatIfTargetAge,
  whatIfTfrMode,
  onChangeWhatIfTfrMode,
  hasWhatIfChanges,
  savingWhatIf,
  onResetWhatIf,
  onSaveWhatIfToProfile,
  uploadingOfficialDocs,
  onTriggerOfficialUpload,
  notice,
  onDismissNotice,
  onOpenGlossary,
  onOpenProfileSettings,
  onInspectPayslip,
  onEditPayslip,
  onOpenInteractivePayslip,
  onInspectCuDoc,
  onOpenInteractiveCuDoc,
  onRequestDeletePayslip,
  onRequestDeleteRalYear,
  onOpenDocuments,
  showHealthSection = false,
  healthPolicy,
  healthClaims = [],
  healthCuContributions = [],
  healthPayslipMentionCount = 0,
  onSaveHealthPolicy,
  onUpsertHealthClaim,
  onDeleteHealthClaim,
  showWelfareSection = false,
  showBenefitsSection = false,
  welfareConfig,
  welfareEntries = [],
  onSaveWelfareConfig,
  onUpsertWelfareEntry,
  onDeleteWelfareEntry,
}: WorkCareerMobileViewProps) {
  const [activeTab, setActiveTab] = useState<WorkMobileTab>('riepilogo');
  const [searchQuery, setSearchQuery] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeSheet, setActiveSheet] = useState<ActiveWorkSheet>(null);
  const [actionPayslip, setActionPayslip] = useState<WorkPayslipEntry | null>(null);
  const [actionOfficialDoc, setActionOfficialDoc] = useState<HomeDocumentRecord | null>(null);
  const [layoutMode, setLayoutMode] = useState<MobileWorkLayoutMode>(
    () => getAppSettings().workMobileLayout
  );
  const [showKpis, setShowKpis] = useState<boolean>(
    () => getAppSettings().workMobileShowKpis
  );
  const layoutModeRef = useRef(layoutMode);
  layoutModeRef.current = layoutMode;
  const showKpisRef = useRef(showKpis);
  showKpisRef.current = showKpis;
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

  useEffect(() => {
    return subscribeAppSettings((next) => {
      if (next.workMobileLayout !== layoutModeRef.current) {
        setLayoutMode(next.workMobileLayout);
      }
      if (next.workMobileShowKpis !== showKpisRef.current) {
        setShowKpis(next.workMobileShowKpis);
      }
    });
  }, []);

  // Persist layout & KPI visibility
  useEffect(() => {
    try {
      window.localStorage.setItem(WORK_MOBILE_LAYOUT_KEY, layoutMode);
    } catch {
      // ignore storage errors
    }
    if (getAppSettings().workMobileLayout !== layoutMode) {
      updateAppSettings({ workMobileLayout: layoutMode });
    }
  }, [layoutMode]);

  useEffect(() => {
    try {
      window.localStorage.setItem(WORK_MOBILE_SHOW_KPI_KEY, String(showKpis));
    } catch {
      // ignore storage errors
    }
    if (getAppSettings().workMobileShowKpis !== showKpis) {
      updateAppSettings({ workMobileShowKpis: showKpis });
    }
  }, [showKpis]);

  // Long-press haptic refs
  const longPressTimerRef = useRef<number | null>(null);
  const holdVisualTimerRef = useRef<number | null>(null);
  const popResetTimerRef = useRef<number | null>(null);
  const longPressStartRef = useRef<{ x: number; y: number } | null>(null);
  const longPressFiredRef = useRef(false);
  const longPressFiredAtRef = useRef(0);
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

  // Android hardware-back support & scroll lock reset for drawer & swipeable sheets
  const overlayOpen = Boolean(drawerOpen || activeSheet || actionPayslip || actionOfficialDoc);
  const wasOverlayOpenRef = useRef(false);
  const closedByPopstateRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (overlayOpen && !wasOverlayOpenRef.current) {
      wasOverlayOpenRef.current = true;
      closedByPopstateRef.current = false;
      try {
        window.history.pushState({ myhomeWorkMobileOverlay: true }, '');
      } catch {
        // ignore
      }
    } else if (!overlayOpen && wasOverlayOpenRef.current) {
      wasOverlayOpenRef.current = false;
      scheduleResetLockedMobileViewportScroll();
      if (!closedByPopstateRef.current && window.history.state?.myhomeWorkMobileOverlay) {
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
      if (actionPayslip) {
        setActionPayslip(null);
      } else if (actionOfficialDoc) {
        setActionOfficialDoc(null);
      } else if (activeSheet) {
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
  }, [overlayOpen, activeSheet, actionPayslip, actionOfficialDoc, drawerOpen]);

  // VisualViewport rAF sync for 60fps iOS Safari keyboard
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

  // Instant first-tap activation on iOS even during/after scroll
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

  function closeSearchDrawer() {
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
      closeSearchDrawer();
    } else {
      setDragOffsetY(0);
    }
  }

  function handleSearchFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    closeSearchDrawer();
  }

  // Search matching items across payslips + official CU/INPS/Fondo docs
  const normalizedSearch = searchQuery.trim().toLowerCase();
  const matchedPayslips = useMemo(() => {
    const base = sortedFilteredPayslipSeries;
    if (!normalizedSearch) return base.slice(0, 10);
    return base.filter((m) => {
      const haystack = [m.label, m.shortLabel, m.company || '', m.specialTag || '', String(m.year)]
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalizedSearch);
    });
  }, [sortedFilteredPayslipSeries, normalizedSearch]);

  const matchedOfficialDocs = useMemo(() => {
    const base = yearFilteredOfficialCareerDocs;
    if (!normalizedSearch) return base.slice(0, 6);
    return base.filter((d) => {
      const k = getOfficialCareerDocKind(d);
      const haystack = [d.title, d.fileName || '', d.provider || '', formatOfficialDocKindShort(k)]
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalizedSearch);
    });
  }, [yearFilteredOfficialCareerDocs, normalizedSearch]);

  // Derived hero KPI values
  const heroNetTitle = scopedYearKpis
    ? scopedYearKpis.avgOrdNet !== null
      ? formatEur(scopedYearKpis.avgOrdNet, 0)
      : formatEur(scopedYearKpis.sumNet, 0)
    : analytics.latestMonthlyNetEur !== null
      ? formatEur(analytics.latestMonthlyNetEur, 0)
      : formatEur(analytics.annualSeries[analytics.annualSeries.length - 1]?.avgMonthlyNetEur, 0);

  const heroNetSubtitle = scopedYearKpis
    ? scopedYearKpis.payslipCount > 0
      ? `Tot. ${formatEur(scopedYearKpis.sumNet, 0)} · ${scopedYearKpis.payslipCount} buste`
      : scopedYearKpis.annRow?.netAnnualEur
        ? `Netto anno ${formatEur(scopedYearKpis.annRow.netAnnualEur, 0)}`
        : `Anno ${scopedYearKpis.year}`
    : analytics.avgMonthlyNet12mEur !== null
      ? `Media 12m: ${formatEur(analytics.avgMonthlyNet12mEur, 0)}`
      : 'Carica cedolini PDF';

  const heroSecondLabel = isTeacherPa
    ? 'Accessori & R.P.D.'
    : scopedYearKpis
      ? `Buoni Pasto ${scopedYearKpis.year}`
      : 'Buoni Pasto';

  const heroSecondValue = isTeacherPa
    ? formatEur(
        scopedYearKpis
          ? scopedYearKpis.sumAccessoriScuola
          : analytics.totalAccessoriScuolaEur > 0
            ? analytics.totalAccessoriScuolaEur
            : analytics.latestRpdFixedEur,
        0
      )
    : formatEur(
        scopedYearKpis ? scopedYearKpis.sumTicketsEur : analytics.totalMealVouchersEur,
        0
      );

  const heroSecondSub = isTeacherPa
    ? analytics.latestRpdFixedEur
      ? `RPD ${formatEur(analytics.latestRpdFixedEur, 0)} + 500€ Carta`
      : '500 €/anno Carta Docente'
    : scopedYearKpis
      ? `${scopedYearKpis.sumTicketsCount} ticket nel ${scopedYearKpis.year}`
      : analytics.latestMealVoucherUnitEur
        ? `${analytics.totalMealVouchersCount} ticket · ${formatEur(analytics.latestMealVoucherUnitEur, 2)}/gg`
        : `${analytics.totalMealVouchersCount} ticket rilevati`;

  const heroRalValue = scopedYearKpis
    ? formatEur(scopedYearKpis.annRow?.ralEur, 0)
    : formatEur(analytics.currentRalEur, 0);

  const heroRalSub = scopedYearKpis
    ? scopedYearKpis.annRow?.yoyRalPct !== null && scopedYearKpis.annRow?.yoyRalPct !== undefined
      ? `YoY ${formatPct(scopedYearKpis.annRow.yoyRalPct, true)}`
      : scopedYearKpis.annRow?.company || 'Lordo annuo anno'
    : analytics.totalRalGrowthPct !== null
      ? `Crescita ${formatPct(analytics.totalRalGrowthPct, true)} tot`
      : `CAGR ${formatPct(analytics.ralCagrPct, true)}`;

  const heroTfrValue = scopedYearKpis
    ? formatEur(scopedYearKpis.sumTfrEur, 0)
    : analytics.latestTfrFundTotalEur
      ? formatEur(analytics.latestTfrFundTotalEur, 0)
      : formatEur(analytics.estimatedAnnualTfrEur, 0);

  const heroTfrSub = scopedYearKpis
    ? `Accant. ${scopedYearKpis.year} · ${formatYearsMonths(analytics.totalContributiveYearsToday)}`
    : analytics.tfrFundSource === 'fondo_pensione'
      ? `${effectiveProfile.fondoPensioneName || 'Fondo'} · ${formatYearsMonths(analytics.totalContributiveYearsToday)}`
      : `${formatYearsMonths(analytics.totalContributiveYearsToday)} contrib.`;

  const heroKpiCards = useMemo<WorkKpiCardConfig[]>(
    () => [
      {
        id: 'net',
        art: 'net',
        cornerLabel: scopedYearKpis ? `NETTO ${scopedYearKpis.year}` : 'NETTO',
        cornerClass:
          'border-emerald-300/75 dark:border-emerald-400/35 bg-emerald-100/85 dark:bg-emerald-950/85 text-emerald-900 dark:text-emerald-200',
        title: scopedYearKpis ? `Netto ${scopedYearKpis.year}` : 'Netto in Banca',
        value: heroNetTitle,
        sub: heroNetSubtitle,
        surfaceClass: CARD_SURFACE_EMERALD,
        onClick: () => {
          triggerHaptic('selection');
          setActiveTab('grafici');
        },
      },
      {
        id: 'benefit',
        art: isTeacherPa ? 'school' : 'benefit',
        cornerLabel: isTeacherPa ? 'SCUOLA' : 'TICKET',
        cornerClass:
          'border-amber-300/80 dark:border-amber-400/35 bg-amber-100/85 dark:bg-amber-950/85 text-amber-900 dark:text-amber-200',
        title: heroSecondLabel,
        value: heroSecondValue,
        sub: heroSecondSub,
        surfaceClass: CARD_SURFACE_AMBER,
        onClick: () => {
          triggerHaptic('selection');
          setActiveTab('grafici');
        },
      },
      {
        id: 'ral',
        art: 'ral',
        cornerLabel: scopedYearKpis ? `RAL ${scopedYearKpis.year}` : 'LORDO',
        cornerClass:
          'border-sky-300/75 dark:border-sky-400/35 bg-sky-100/85 dark:bg-sky-950/85 text-sky-900 dark:text-sky-200',
        title: scopedYearKpis ? `RAL ${scopedYearKpis.year}` : 'Lordo Annuo (RAL)',
        value: heroRalValue,
        sub: heroRalSub,
        surfaceClass: CARD_SURFACE_SKY,
        onClick: () => {
          triggerHaptic('selection');
          setActiveTab('archivio');
          onChangeDataTab('ral');
        },
      },
      {
        id: 'tfr',
        art: 'tfr',
        cornerLabel: isTeacherPa ? 'TFS / ANNI' : 'TFR / ANNI',
        cornerClass:
          'border-indigo-300/75 dark:border-indigo-400/35 bg-indigo-100/85 dark:bg-indigo-950/85 text-indigo-900 dark:text-indigo-200',
        title: isTeacherPa ? 'TFS / TFR & Anni' : 'TFR & Anni',
        value: heroTfrValue,
        sub: heroTfrSub,
        surfaceClass: CARD_SURFACE_INDIGO,
        onClick: () => {
          triggerHaptic('selection');
          setActiveTab('pensione');
        },
      },
    ],
    [
      scopedYearKpis,
      heroNetTitle,
      heroNetSubtitle,
      isTeacherPa,
      heroSecondLabel,
      heroSecondValue,
      heroSecondSub,
      heroRalValue,
      heroRalSub,
      heroTfrValue,
      heroTfrSub,
      onChangeDataTab,
    ]
  );

  // Pension progress bars
  const anticipataProgressPct = Math.min(
    100,
    Math.max(
      4,
      Math.round(
        (analytics.totalContributiveYearsToday / analytics.earlyRetirementRequiredYears) * 100
      )
    )
  );
  const oldAgeRemainingYears = Math.max(0, analytics.oldAgeRetirementAge - analytics.currentAge);
  const oldAgeProgressPct = Math.min(
    100,
    Math.max(4, Math.round((analytics.currentAge / analytics.oldAgeRetirementAge) * 100))
  );

  // Official PDF doc summary statuses
  const hasInpsDoc = holderOfficialCareerDocs.some(
    (d) => getOfficialCareerDocKind(d) === 'inps_estratto'
  );
  const hasCuDoc = holderOfficialCareerDocs.some(
    (d) => getOfficialCareerDocKind(d) === 'cu_cud'
  );
  const hasFondoDoc = holderOfficialCareerDocs.some(
    (d) => getOfficialCareerDocKind(d) === 'fondo_pensione'
  );

  const activeSettingsOrFilterBadgeCount =
    (selectedWorkYear !== 'all' ? 1 : 0) +
    (payslipSort.key !== 'period' || payslipSort.dir !== 'desc' ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0);

  const tabs: Array<{ id: WorkMobileTab; label: string }> = [
    { id: 'riepilogo', label: 'Riepilogo' },
    ...(showHealthSection && healthPolicy
      ? [
          {
            id: 'sanita' as WorkMobileTab,
            label:
              healthClaims.length > 0 ? `Sanità (${healthClaims.length})` : 'Sanità · MétaSalute',
          },
        ]
      : []),
    ...(showWelfareSection && welfareConfig
      ? [
          {
            id: 'welfare' as WorkMobileTab,
            label:
              welfareEntries.length > 0 ? `Welfare (${welfareEntries.length})` : 'Welfare',
          },
        ]
      : []),
    ...(showBenefitsSection && welfareConfig
      ? [
          {
            id: 'benefits' as WorkMobileTab,
            label: 'Benefits',
          },
        ]
      : []),
    { id: 'grafici', label: 'Grafici' },
    { id: 'archivio', label: `Archivio (${yearFilteredPayslipSeries.length})` },
    { id: 'pensione', label: 'Pensione' },
  ];

  const tabButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    const el = tabButtonRefs.current[activeTab];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [activeTab]);

  // Helper to jump to payslip / doc from search drawer
  function handleJumpToPayslip(entry: WorkPayslipEntry) {
    closeSearchDrawer();
    triggerHaptic('selection');
    onInspectPayslip(entry);
  }

  function handleJumpToDoc(doc: HomeDocumentRecord) {
    closeSearchDrawer();
    triggerHaptic('selection');
    if (getOfficialCareerDocKind(doc) === 'cu_cud') {
      onInspectCuDoc(doc.id);
    } else {
      setActiveTab('archivio');
      onChangeDataTab('cu_docs');
    }
  }

  // ==================== PORTALED FLOATING LIQUID-GLASS CAPSULE & SEARCH DRAWER ====================
  const bottomDockPortalNode = (
    <div
      ref={portalRef}
      className={`group/portal md:hidden fixed left-0 right-0 flex flex-col justify-end ${
        drawerOpen
          ? 'top-0 bottom-0 z-[75]'
          : 'bottom-0 z-[70] px-3 pb-[calc(0.65rem+env(safe-area-inset-bottom))] pointer-events-none'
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
            closeSearchDrawer();
          }}
          className="absolute inset-0 w-full h-full appearance-none border-0 p-0 m-0 touch-none select-none !cursor-default pointer-events-auto bg-stone-950/60 backdrop-blur-[2px] animate-sheet-backdrop-in"
        />
      )}

      <div
        className={
          drawerOpen
            ? `relative z-10 pointer-events-auto touch-manipulation max-h-[calc(100%-max(3.5rem,env(safe-area-inset-top)))] min-h-0 flex flex-col bg-white dark:bg-spesa-card/96 border-t border-slate-200 dark:border-spesa-border-strong rounded-t-3xl shadow-[0_-10px_28px_-8px_rgba(15,23,42,0.22)] dark:shadow-[0_-10px_28px_-8px_rgba(0,0,0,0.85)] ${
                !isDragging && dragOffsetY === 0 ? 'animate-search-drawer-up' : ''
              }`
            : 'w-full min-w-0'
        }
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
                  onClick={closeSearchDrawer}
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
              {/* Quick Navigation Shortcuts */}
              <div className="grid grid-cols-2 gap-2">
                {!readOnly && (
                  <button
                    type="button"
                    disabled={uploadingOfficialDocs}
                    onClick={() => {
                      triggerHaptic('light');
                      closeSearchDrawer();
                      onTriggerOfficialUpload();
                    }}
                    className="min-h-[46px] px-3.5 py-2 rounded-2xl bg-emerald-600 dark:bg-emerald-500 text-white dark:text-stone-950 font-semibold text-xs flex items-center gap-2 active:scale-[0.98] disabled:opacity-60"
                  >
                    <FileUp className="w-4 h-4 shrink-0" />
                    <span className="truncate">Carica PDF</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    closeSearchDrawer();
                    onOpenGlossary();
                  }}
                  className={`min-h-[46px] px-3.5 py-2 rounded-2xl border border-slate-200 dark:border-spesa-border bg-slate-50 dark:bg-spesa-canvas/65 text-slate-800 dark:text-stone-200 font-semibold text-xs flex items-center gap-2 active:scale-[0.98] ${
                    readOnly ? 'col-span-2' : ''
                  }`}
                >
                  <BookOpen className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="truncate">Guida Voci</span>
                </button>
              </div>

              {/* Search Results */}
              {matchedPayslips.length === 0 && matchedOfficialDocs.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 dark:border-spesa-border p-4 text-center text-xs text-slate-500 dark:text-stone-400">
                  Nessun cedolino o documento trovato per &ldquo;{searchQuery.trim()}&rdquo;
                </div>
              ) : (
                <>
                  {matchedPayslips.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="px-0.5 flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-500 dark:text-stone-400">
                          {normalizedSearch ? 'Cedolini trovati' : 'Ultimi cedolini'} ({matchedPayslips.length})
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('light');
                            closeSearchDrawer();
                            setActiveTab('archivio');
                            onChangeDataTab('cedolini');
                          }}
                          className="min-h-[32px] px-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
                        >
                          Vedi tutti
                        </button>
                      </div>
                      <div className="rounded-2xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50/75 dark:bg-spesa-canvas/65 divide-y divide-slate-200/75 dark:divide-spesa-border overflow-hidden">
                        {matchedPayslips.slice(0, 8).map((m) => {
                          const entry = payslips.find((p) => p.id === m.entryId);
                          return (
                            <button
                              key={m.key}
                              type="button"
                              onClick={() => entry && handleJumpToPayslip(entry)}
                              className="w-full min-h-[52px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
                            >
                              <div className="min-w-0">
                                <div className="text-sm font-semibold text-slate-900 dark:text-stone-100 truncate">
                                  {m.label}
                                  {m.specialTag ? ` · ${m.specialTag}` : ''}
                                </div>
                                <div className="text-xs text-slate-500 dark:text-stone-400 truncate">
                                  {m.company || savedProfile.companyName || 'Cedolino'}
                                </div>
                              </div>
                              <span className="font-mono font-bold text-xs text-emerald-600 dark:text-emerald-400 tabular-nums shrink-0">
                                {formatEur(m.netPayEur, 2)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {matchedOfficialDocs.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="px-0.5 flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-500 dark:text-stone-400">
                          CU, INPS &amp; Fondo ({matchedOfficialDocs.length})
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('light');
                            closeSearchDrawer();
                            setActiveTab('archivio');
                            onChangeDataTab('cu_docs');
                          }}
                          className="min-h-[32px] px-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
                        >
                          Vedi archivio
                        </button>
                      </div>
                      <div className="rounded-2xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50/75 dark:bg-spesa-canvas/65 divide-y divide-slate-200/75 dark:divide-spesa-border overflow-hidden">
                        {matchedOfficialDocs.slice(0, 6).map((d) => (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => handleJumpToDoc(d)}
                            className="w-full min-h-[52px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
                          >
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-slate-900 dark:text-stone-100 truncate">
                                {resolveDocumentDisplayFileName(
                                  d.title,
                                  d.fileName,
                                  'Documento'
                                )}
                              </div>
                              <div className="text-xs text-slate-500 dark:text-stone-400 truncate">
                                {formatOfficialDocKindShort(getOfficialCareerDocKind(d))}
                              </div>
                            </div>
                            <ChevronRight className="w-4 h-4 text-slate-400 dark:text-stone-400 shrink-0" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {/* Single-Row Floating Liquid-Glass Capsule (idle) OR Full-Width Search Input (drawer open) */}
        {drawerOpen ? (
          <form
            ref={idleFormRef}
            onSubmit={handleSearchFormSubmit}
            onTouchStart={(e) => handleSwipeStart(e, false)}
            onTouchMove={(e) => handleSwipeMove(e, false)}
            onTouchEnd={handleSwipeEnd}
            className="relative z-10 px-3.5 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] group-data-[kb=1]/portal:py-2 border-t border-slate-100 dark:border-spesa-border"
          >
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 dark:text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={inputRef}
                type="search"
                enterKeyHint="search"
                value={searchQuery}
                onFocus={() => setDrawerOpen(true)}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cerca cedolini, CU o INPS..."
                className="w-full h-11 pl-10 pr-9 rounded-2xl bg-slate-100 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border-strong text-base text-slate-900 dark:text-stone-100 placeholder:text-slate-400 dark:placeholder:text-stone-500 font-normal focus:outline-none focus:border-emerald-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  data-bar-action="true"
                  aria-label="Cancella ricerca"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSearchQuery('');
                    inputRef.current?.focus({ preventScroll: true });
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
                ref={inputRef}
                type="search"
                size={1}
                enterKeyHint="search"
                value={searchQuery}
                onFocus={() => setDrawerOpen(true)}
                onChange={(e) => {
                  if (!drawerOpen) setDrawerOpen(true);
                  setSearchQuery(e.target.value);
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
                    setSearchQuery('');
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
                disabled={uploadingOfficialDocs}
                onClick={() => {
                  triggerHaptic('light');
                  onTriggerOfficialUpload();
                }}
                aria-label="Carica PDF Cedolino o CU"
                title="Carica PDF Cedolino o CU"
                className="shrink-0 w-9 h-9 rounded-full bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:text-stone-950 text-white inline-flex items-center justify-center shadow-xs active:scale-95 transition-all disabled:opacity-60"
              >
                {uploadingOfficialDocs ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Plus className="w-4 h-4" />
                )}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="md:hidden pb-[calc(6.5rem+env(safe-area-inset-bottom))] space-y-3.5 select-none [-webkit-touch-callout:none]">
      {/* ==================== NATIVE MOBILE HEADER ==================== */}
      <header className="flex items-center justify-between gap-2 pt-0.5">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-stone-100 leading-tight truncate">
          {isTeacherPa ? 'Scuola' : 'Lavoro'}
        </h1>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setActiveSheet('section');
            }}
            aria-label="Scegli titolare e sezione Lavoro"
            className="min-h-[44px] max-w-[168px] px-3 rounded-xl bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong text-[11px] font-bold uppercase tracking-wide text-slate-700 dark:text-stone-200 inline-flex items-center gap-1.5 active:scale-[0.97] transition-transform"
          >
            <span className="truncate">
              {formatCedolinoHolderLabel(activeHolder)} ·{' '}
              {activeTab === 'riepilogo'
                ? 'Riepilogo'
                : activeTab === 'sanita'
                  ? 'Sanità'
                  : activeTab === 'welfare'
                    ? 'Welfare'
                    : activeTab === 'benefits'
                      ? 'Benefits'
                      : activeTab === 'grafici'
                        ? 'Grafici'
                        : activeTab === 'archivio'
                          ? 'Archivio'
                          : 'Pensione'}
            </span>
            <ChevronDown className="w-3.5 h-3.5 shrink-0 text-slate-400 dark:text-stone-400" />
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setActiveSheet('settings');
            }}
            aria-label="Vista e impostazioni Lavoro"
            className="relative w-11 h-11 inline-flex items-center justify-center rounded-xl bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong text-slate-700 dark:text-stone-200 active:scale-[0.97] transition-transform"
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
        onSignIn={onSignIn}
        pageName="Lavoro"
        unlockedFeatures={[
          'Lettura automatica dai cedolini PDF criptati nel Vault',
          isTeacherPa
            ? 'Storico RAL/CU NoiPA, Accessori Scuola, TFS e simulatore pensione'
            : 'Storico RAL/CUD, Ticket Buoni Pasto e simulatore pensione',
        ]}
      />

      {/* Feedback Notice */}
      {notice && (
        <div
          role={notice.tone === 'warn' ? 'alert' : 'status'}
          className={`rounded-2xl border px-3.5 py-2.5 text-xs flex items-center justify-between gap-2 ${
            notice.tone === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-500/12 border-emerald-200 dark:border-emerald-500/35 text-emerald-800 dark:text-emerald-200'
              : notice.tone === 'warn'
                ? 'bg-amber-50 dark:bg-amber-500/12 border-amber-200 dark:border-amber-500/35 text-amber-800 dark:text-amber-200'
                : 'bg-sky-50 dark:bg-sky-500/12 border-sky-200 dark:border-sky-500/35 text-sky-800 dark:text-sky-200'
          }`}
        >
          <span className="leading-snug">{notice.text}</span>
          <button
            type="button"
            aria-label="Chiudi avviso"
            onClick={onDismissNotice}
            className="min-w-[40px] min-h-[40px] -mr-1.5 inline-flex items-center justify-center rounded-xl hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ==================== TAB 1: RIEPILOGO ==================== */}
      {activeTab === 'riepilogo' && (
        <div className="space-y-3.5">
          {/* Beveled Hero Bento KPI Grid / List */}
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

                        <WorkMetricArt kind={card.art} className="w-11 h-11" />

                        <div className="w-full space-y-0.5">
                          <div className="text-[11px] font-semibold text-slate-500 dark:text-stone-400 truncate">
                            {card.title}
                          </div>
                          <div className="font-mono text-[19px] font-bold tracking-tight text-slate-900 dark:text-stone-50 leading-tight tabular-nums truncate">
                            {card.value}
                          </div>
                          <div className="text-[10.5px] font-medium text-slate-500 dark:text-stone-400 truncate tabular-nums">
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
                          <WorkMetricArt kind={card.art} className="w-10 h-10 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="text-xs font-semibold text-slate-700 dark:text-stone-200 truncate">
                                {card.title}
                              </span>
                              <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400 dark:text-stone-500 shrink-0">
                                · {card.cornerLabel}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-stone-400 truncate mt-0.5 tabular-nums">
                              {card.sub}
                            </div>
                          </div>
                        </div>

                        <div className="text-right font-mono tabular-nums shrink-0">
                          <div className="text-base font-bold text-slate-900 dark:text-stone-50 leading-tight">
                            {card.value}
                          </div>
                        </div>
                      </TagEl>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* Pension Preview Card */}
          <div className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} p-4 space-y-3`}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
                  Pensione stimata a {effectiveProfile.targetRetirementAge} anni (
                  {analytics.targetRetirementYear})
                </div>
                <div className="text-2xl font-mono font-bold text-slate-900 dark:text-stone-100 tabular-nums mt-0.5">
                  {formatEur(analytics.targetProjection?.estimatedMonthlyPensionTotalNetEur, 0)}
                  <span className="text-xs font-sans font-normal text-slate-500 dark:text-stone-400">
                    {' '}
                    / mese netti
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  setActiveTab('pensione');
                }}
                className="min-h-[40px] px-3 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 text-xs font-semibold inline-flex items-center gap-1 shrink-0"
              >
                <span>Simula</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-spesa-border">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] tabular-nums">
                  <span className="text-slate-600 dark:text-stone-300 font-medium">
                    Anticipata ({analytics.earlyRetirementYear} · {analytics.earlyRetirementAge}a)
                  </span>
                  <span className="font-mono text-slate-700 dark:text-stone-200">
                    {analytics.totalContributiveYearsToday.toFixed(1).replace('.', ',')} /{' '}
                    {analytics.earlyRetirementRequiredYears.toFixed(1).replace('.', ',')} anni
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-spesa-subtle overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-500 dark:bg-emerald-400"
                    style={{ width: `${anticipataProgressPct}%` }}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] tabular-nums">
                  <span className="text-slate-600 dark:text-stone-300 font-medium">
                    Vecchiaia ({analytics.oldAgeRetirementYear} · {analytics.oldAgeRetirementAge}a)
                  </span>
                  <span className="font-mono text-slate-700 dark:text-stone-200">
                    tra {oldAgeRemainingYears} anni
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-spesa-subtle overflow-hidden">
                  <div
                    className="h-full rounded-full bg-indigo-500 dark:bg-indigo-400"
                    style={{ width: `${oldAgeProgressPct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Leave / PA Quick Strip when available */}
          {(analytics.latestLeaveBalances || isTeacherPa) && (
            <div className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} p-4 space-y-2.5`}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-stone-100">
                  {isTeacherPa ? 'Dettaglio Scuola & Ferie' : 'Saldo Ferie, Permessi & ROL'}
                </span>
                <span className="text-[11px] font-mono text-slate-500 dark:text-stone-400 tabular-nums">
                  {analytics.latestLeaveBalances?.unit === 'giorni'
                    ? 'Saldo in giorni'
                    : analytics.latestLeaveBalances?.unit === 'ore'
                      ? 'Saldo in ore'
                      : 'Ultimo cedolino'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                {analytics.latestLeaveBalances?.ferieResiduo !== undefined && (
                  <div className="rounded-xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border p-2.5">
                    <div className="text-[10px] text-slate-500 dark:text-stone-400">Ferie Res.</div>
                    <div className="font-mono font-bold text-sm text-slate-900 dark:text-stone-100 tabular-nums mt-0.5">
                      {analytics.latestLeaveBalances.ferieResiduo}
                      {analytics.latestLeaveBalances.unit === 'giorni'
                        ? ' g'
                        : analytics.latestLeaveBalances.unit === 'ore'
                          ? ' h'
                          : ''}
                    </div>
                  </div>
                )}
                {analytics.latestLeaveBalances?.rolResiduo !== undefined && (
                  <div className="rounded-xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border p-2.5">
                    <div className="text-[10px] text-slate-500 dark:text-stone-400">ROL Res.</div>
                    <div className="font-mono font-bold text-sm text-slate-900 dark:text-stone-100 tabular-nums mt-0.5">
                      {analytics.latestLeaveBalances.rolResiduo}
                      {analytics.latestLeaveBalances.unit === 'giorni'
                        ? ' g'
                        : analytics.latestLeaveBalances.unit === 'ore'
                          ? ' h'
                          : ''}
                    </div>
                  </div>
                )}
                {analytics.latestLeaveBalances?.exFestResiduo !== undefined && (
                  <div className="rounded-xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border p-2.5">
                    <div className="text-[10px] text-slate-500 dark:text-stone-400">Ex Fest.</div>
                    <div className="font-mono font-bold text-sm text-slate-900 dark:text-stone-100 tabular-nums mt-0.5">
                      {analytics.latestLeaveBalances.exFestResiduo}
                      {analytics.latestLeaveBalances.unit === 'giorni'
                        ? ' g'
                        : analytics.latestLeaveBalances.unit === 'ore'
                          ? ' h'
                          : ''}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Official PDF Sync & Upload Card */}
          <div className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} p-4 space-y-3`}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 dark:text-stone-100 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Documenti ufficiali PDF (Cifrati E2EE)</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-stone-400 mt-0.5 leading-relaxed">
                  Carica cedolini, CU, Estratto Conto INPS o Fondo Pensione: ogni dato si aggiorna
                  da solo.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-[11px]">
              <div
                className={`rounded-xl border px-2.5 py-2 flex items-center gap-1.5 ${
                  hasInpsDoc
                    ? 'bg-emerald-50/70 dark:bg-emerald-500/12 border-emerald-200 dark:border-emerald-500/35 text-emerald-800 dark:text-emerald-200'
                    : 'bg-slate-50 dark:bg-spesa-canvas/65 border-slate-200 dark:border-spesa-border text-slate-500 dark:text-stone-400'
                }`}
              >
                {hasInpsDoc ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Landmark className="w-3.5 h-3.5 shrink-0" />
                )}
                <span className="truncate font-semibold">INPS</span>
              </div>
              <div
                className={`rounded-xl border px-2.5 py-2 flex items-center gap-1.5 ${
                  hasCuDoc
                    ? 'bg-emerald-50/70 dark:bg-emerald-500/12 border-emerald-200 dark:border-emerald-500/35 text-emerald-800 dark:text-emerald-200'
                    : 'bg-slate-50 dark:bg-spesa-canvas/65 border-slate-200 dark:border-spesa-border text-slate-500 dark:text-stone-400'
                }`}
              >
                {hasCuDoc ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <FileText className="w-3.5 h-3.5 shrink-0" />
                )}
                <span className="truncate font-semibold">CU / CUD</span>
              </div>
              <div
                className={`rounded-xl border px-2.5 py-2 flex items-center gap-1.5 ${
                  hasFondoDoc
                    ? 'bg-emerald-50/70 dark:bg-emerald-500/12 border-emerald-200 dark:border-emerald-500/35 text-emerald-800 dark:text-emerald-200'
                    : 'bg-slate-50 dark:bg-spesa-canvas/65 border-slate-200 dark:border-spesa-border text-slate-500 dark:text-stone-400'
                }`}
              >
                {hasFondoDoc ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <PiggyBank className="w-3.5 h-3.5 shrink-0" />
                )}
                <span className="truncate font-semibold">Fondo</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {!readOnly && (
                <button
                  type="button"
                  disabled={uploadingOfficialDocs}
                  onClick={() => {
                    triggerHaptic('selection');
                    onTriggerOfficialUpload();
                  }}
                  className="flex-1 min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:text-stone-950 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {uploadingOfficialDocs ? (
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  ) : (
                    <FileUp className="w-4 h-4 shrink-0" />
                  )}
                  <span>Carica PDF</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  setActiveTab('archivio');
                }}
                className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
              >
                <span>Apri Archivio</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Latest Payslips Shortcut */}
          {sortedFilteredPayslipSeries.length > 0 && (
            <div className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} overflow-hidden`}>
              <div className="px-4 py-3 border-b border-slate-100 dark:border-spesa-border flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-stone-100">
                  Ultimi cedolini rilevati
                </span>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setActiveTab('archivio');
                    onChangeDataTab('cedolini');
                  }}
                  className="min-h-[36px] px-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1"
                >
                  <span>Vedi tutti</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-spesa-border">
                {sortedFilteredPayslipSeries.slice(0, 3).map((m) => {
                  const fullEntry = payslips.find((p) => p.id === m.entryId);
                  return (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() => fullEntry && onInspectPayslip(fullEntry)}
                      className="w-full min-h-[60px] px-4 py-3 flex items-center justify-between gap-3 text-left active:bg-slate-50 dark:active:bg-spesa-subtle/55"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-stone-100 truncate">
                          {m.label}
                          {m.specialTag ? ` · ${m.specialTag}` : ''}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-stone-400 truncate mt-0.5 tabular-nums">
                          {[
                            m.company || savedProfile.companyName || 'Cedolino',
                            m.grossPayEur > 0 ? `Lordo ${formatEur(m.grossPayEur, 0)}` : '',
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono font-bold text-sm text-emerald-600 dark:text-emerald-400 tabular-nums">
                          {formatEur(m.netPayEur, 2)}
                        </span>
                        <ChevronRight className="w-4 h-4 text-slate-400 dark:text-stone-500" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB SANITÀ · MÉTASALUTE ==================== */}
      {activeTab === 'sanita' && healthPolicy && (
        <div className="space-y-3.5">
          <WorkHealthSection
            holder={activeHolder}
            companyName={effectiveProfile.companyName || savedProfile.companyName}
            policy={healthPolicy}
            claims={healthClaims}
            selectedYear={selectedWorkYear}
            cuContributions={healthCuContributions}
            payslipMentionCount={healthPayslipMentionCount}
            readOnly={readOnly}
            compactMobile
            onSavePolicy={onSaveHealthPolicy}
            onUpsertClaim={onUpsertHealthClaim}
            onDeleteClaim={onDeleteHealthClaim}
          />
        </div>
      )}

      {/* ==================== TAB WELFARE · EPASSI ITALIA ==================== */}
      {activeTab === 'welfare' && welfareConfig && (
        <div className="space-y-3.5">
          <WorkWelfareSection
            holder={activeHolder}
            companyName={effectiveProfile.companyName || savedProfile.companyName}
            config={welfareConfig}
            entries={welfareEntries}
            selectedYear={selectedWorkYear}
            readOnly={readOnly}
            compactMobile
            onSaveConfig={onSaveWelfareConfig}
            onUpsertEntry={onUpsertWelfareEntry}
            onDeleteEntry={onDeleteWelfareEntry}
          />
        </div>
      )}

      {/* ==================== TAB BENEFITS & SCONTI ==================== */}
      {activeTab === 'benefits' && welfareConfig && (
        <div className="space-y-3.5">
          <WorkBenefitsSection
            holder={activeHolder}
            companyName={effectiveProfile.companyName || savedProfile.companyName}
            config={welfareConfig}
            readOnly={readOnly}
            compactMobile
            onSaveConfig={onSaveWelfareConfig}
          />
        </div>
      )}

      {/* ==================== TAB 2: GRAFICI ==================== */}
      {activeTab === 'grafici' && (
        <div className="space-y-3.5">
          {/* 1. Crescita Netto */}
          <section className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} p-4 space-y-3`}>
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-slate-900 dark:text-stone-100">
                  Crescita del Netto
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-stone-400">
                  {netGrowthMode === 'monthly'
                    ? 'Netto busta mese per mese'
                    : 'Netto annuo reale (cedolini + CU)'}
                </p>
              </div>
              <div className="inline-flex rounded-xl bg-slate-100/95 dark:bg-spesa-subtle/70 border border-slate-200/80 dark:border-spesa-border-strong p-1 text-[11px] shrink-0">
                <button
                  type="button"
                  onClick={() => onChangeNetGrowthMode('monthly')}
                  className={`min-h-[34px] px-2.5 rounded-lg transition-colors ${
                    netGrowthMode === 'monthly'
                      ? 'bg-white dark:bg-spesa-card text-slate-900 dark:text-stone-50 font-bold shadow-xs'
                      : 'text-slate-600 dark:text-stone-300 font-medium'
                  }`}
                >
                  Mensile
                </button>
                <button
                  type="button"
                  onClick={() => onChangeNetGrowthMode('annual')}
                  className={`min-h-[34px] px-2.5 rounded-lg transition-colors ${
                    netGrowthMode === 'annual'
                      ? 'bg-white dark:bg-spesa-card text-slate-900 dark:text-stone-50 font-bold shadow-xs'
                      : 'text-slate-600 dark:text-stone-300 font-medium'
                  }`}
                >
                  Annuo
                </button>
              </div>
            </div>

            {netGrowthMode === 'monthly' && netGrowthAnalytics.hasSpecialMonthly && (
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-500 dark:text-stone-400">
                  Escludi 13ª / 14ª dal trend
                </span>
                <button
                  type="button"
                  onClick={onToggleNetTrendExcludeSpecial}
                  className={`min-h-[34px] px-3 rounded-xl border text-xs font-semibold ${
                    netTrendExcludeSpecial
                      ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-300 dark:border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                      : 'bg-slate-50 dark:bg-spesa-subtle border-slate-200 dark:border-spesa-border-strong text-slate-600 dark:text-stone-300'
                  }`}
                >
                  {netTrendExcludeSpecial ? 'Solo mesi normali' : 'Tutti i mesi'}
                </button>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2 text-center pt-1">
              <div className="rounded-xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border p-2">
                <div className="text-[10px] text-slate-500 dark:text-stone-400">Inizio</div>
                <div className="font-mono font-bold text-xs text-slate-900 dark:text-stone-100 tabular-nums mt-0.5">
                  {netGrowthMode === 'monthly'
                    ? formatEur(netGrowthAnalytics.firstMonthly?.netPayEur, 0)
                    : formatEur(netGrowthAnalytics.firstAnnual?.netAnnualEur, 0)}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border p-2">
                <div className="text-[10px] text-slate-500 dark:text-stone-400">Attuale</div>
                <div className="font-mono font-bold text-xs text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                  {netGrowthMode === 'monthly'
                    ? formatEur(netGrowthAnalytics.lastMonthly?.netPayEur, 0)
                    : formatEur(netGrowthAnalytics.lastAnnual?.netAnnualEur, 0)}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border p-2">
                <div className="text-[10px] text-slate-500 dark:text-stone-400">Crescita</div>
                <div className="font-mono font-bold text-xs text-sky-600 dark:text-sky-400 tabular-nums mt-0.5">
                  {netGrowthMode === 'monthly'
                    ? formatPct(netGrowthAnalytics.monthlyGainPct, true)
                    : formatPct(netGrowthAnalytics.annualGainPct, true)}
                </div>
              </div>
            </div>

            {netGrowthMode === 'monthly' && netGrowthAnalytics.monthlyPoints.length > 0 ? (
              <div className="h-[215px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={netGrowthAnalytics.monthlyPoints}
                    margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="mobWorkNetGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                    <XAxis
                      dataKey="shortLabel"
                      minTickGap={16}
                      tick={{ fontSize: 10, fill: 'var(--chart-tick)' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 10, fill: 'var(--chart-tick)' }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => `€${Math.round(Number(v))}`}
                    />
                    <Tooltip
                      contentStyle={tooltipContentStyle}
                      formatter={(val: unknown) => [formatEur(Number(val), 2), 'Netto']}
                    />
                    <Area
                      type="monotone"
                      dataKey="netPayEur"
                      stroke="#10b981"
                      strokeWidth={2.5}
                      fill="url(#mobWorkNetGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : netGrowthMode === 'annual' && netGrowthAnalytics.annualPoints.length > 0 ? (
              <div className="h-[215px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={netGrowthAnalytics.annualPoints}
                    margin={{ top: 8, right: 8, left: -8, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="mobWorkAnnGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                    <XAxis
                      dataKey="yearLabel"
                      tick={{ fontSize: 10, fill: 'var(--chart-tick)' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 10, fill: 'var(--chart-tick)' }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => `€${Math.round(Number(v) / 1000)}k`}
                    />
                    <Tooltip
                      contentStyle={tooltipContentStyle}
                      formatter={(val: unknown) => [formatEur(Number(val), 0), 'Netto annuo']}
                    />
                    <Area
                      type="monotone"
                      dataKey="netAnnualEur"
                      stroke="#0ea5e9"
                      strokeWidth={2.5}
                      fill="url(#mobWorkAnnGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="py-8 text-center text-xs text-slate-500 dark:text-stone-400">
                Carica almeno un cedolino o CU PDF per visualizzare il grafico.
              </div>
            )}
          </section>

          {/* 2. Andamento Mensile */}
          {filteredMonthlySeries.length > 0 && (
            <section className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} p-4 space-y-3`}>
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-stone-100">
                  Buste Paga Mensili
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-stone-400">
                  Netto in tasca, tasse IRPEF/INPS e potere d&apos;acquisto
                </p>
              </div>
              <div className="h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={filteredMonthlySeries}
                    margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                    <XAxis
                      dataKey="shortLabel"
                      minTickGap={16}
                      tick={{ fontSize: 10, fill: 'var(--chart-tick)' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 10, fill: 'var(--chart-tick)' }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => `€${Math.round(Number(v))}`}
                    />
                    <Tooltip
                      cursor={barTooltipCursor}
                      contentStyle={tooltipContentStyle}
                      formatter={(val: unknown, name: unknown) => [
                        formatEur(Number(val), 2),
                        String(name),
                      ]}
                    />
                    <Bar
                      dataKey="netPayEur"
                      name="Netto"
                      stackId="m"
                      fill="#10b981"
                      radius={[0, 0, 0, 0]}
                    />
                    <Bar
                      dataKey="irpefPaidEur"
                      name="IRPEF"
                      stackId="m"
                      fill="#f43f5e"
                      radius={[4, 4, 0, 0]}
                    />
                    <Line
                      type="monotone"
                      dataKey="totalPurchasingPowerEur"
                      name="Netto + Ticket"
                      stroke="#f59e0b"
                      strokeWidth={2}
                      dot={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}

          {/* 3. Scuola Compensi OR Buoni Pasto */}
          {isTeacherPa ? (
            <section className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} p-4 space-y-3`}>
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-stone-100">
                  Compensi Accessori Scuola
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-stone-400">
                  R.P.D. fissa, F.I.S., ore eccedenti e Carta Docente
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border p-2.5">
                  <div className="text-[10px] text-slate-500 dark:text-stone-400">R.P.D. Mese</div>
                  <div className="font-mono font-bold text-sm text-teal-600 dark:text-teal-400 tabular-nums mt-0.5">
                    {formatEur(analytics.latestRpdFixedEur, 2)}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border p-2.5">
                  <div className="text-[10px] text-slate-500 dark:text-stone-400">
                    Accessori rilevati
                  </div>
                  <div className="font-mono font-bold text-sm text-slate-900 dark:text-stone-100 tabular-nums mt-0.5">
                    {formatEur(analytics.totalAccessoriScuolaEur, 0)}
                  </div>
                </div>
              </div>
              {filteredMonthlySeries.length > 0 && (
                <div className="h-[200px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      data={filteredMonthlySeries}
                      margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                      <XAxis
                        dataKey="shortLabel"
                        minTickGap={16}
                        tick={{ fontSize: 10, fill: 'var(--chart-tick)' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 10, fill: 'var(--chart-tick)' }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) => `€${Math.round(Number(v))}`}
                      />
                      <Tooltip
                        cursor={barTooltipCursor}
                        contentStyle={tooltipContentStyle}
                        formatter={(val: unknown, name: unknown) => [
                          formatEur(Number(val), 2),
                          String(name),
                        ]}
                      />
                      <Bar
                        dataKey="rpdFixedEur"
                        name="R.P.D."
                        stackId="sc"
                        fill="#14b8a6"
                        radius={[0, 0, 0, 0]}
                      />
                      <Bar
                        dataKey="accessoriScuolaEur"
                        name="Accessori / FIS"
                        stackId="sc"
                        fill="#f59e0b"
                        radius={[4, 4, 0, 0]}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>
          ) : (
            hasAnyTicketData && (
              <section className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} p-4 space-y-3`}>
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-stone-100">
                    Ticket &amp; Buoni Pasto
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-stone-400">
                    Valore esentasse aggiuntivo in busta
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border p-2.5">
                    <div className="text-[10px] text-slate-500 dark:text-stone-400">
                      Totale {ticketDisplayStats.targetYear}
                    </div>
                    <div className="font-mono font-bold text-sm text-amber-600 dark:text-amber-400 tabular-nums mt-0.5">
                      {formatEur(ticketDisplayStats.yearEur, 0)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border p-2.5">
                    <div className="text-[10px] text-slate-500 dark:text-stone-400">Media mese</div>
                    <div className="font-mono font-bold text-sm text-slate-900 dark:text-stone-100 tabular-nums mt-0.5">
                      {formatEur(ticketDisplayStats.avgMonthEur, 0)}
                    </div>
                  </div>
                </div>
                <div className="h-[200px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={filteredTicketSeries}
                      margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                      <XAxis
                        dataKey="shortLabel"
                        minTickGap={16}
                        tick={{ fontSize: 10, fill: 'var(--chart-tick)' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 10, fill: 'var(--chart-tick)' }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) => `€${Math.round(Number(v))}`}
                      />
                      <Tooltip
                        cursor={barTooltipCursor}
                        contentStyle={tooltipContentStyle}
                        formatter={(val: unknown) => [formatEur(Number(val), 2), 'Buoni pasto']}
                      />
                      <Bar
                        dataKey="mealVouchersTotalEur"
                        name="Buoni Pasto"
                        fill="#f59e0b"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </section>
            )
          )}

          {/* 4. Crescita Annua (RAL vs Netto) */}
          {yearFilteredAnnualSeries.length > 0 && (
            <section className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} p-4 space-y-3`}>
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-stone-100">
                  Crescita Annua (RAL vs Netto)
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-stone-400">
                  Evoluzione lorda e netta anno per anno
                </p>
              </div>
              <div className="h-[210px]">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={yearFilteredAnnualSeries}
                    margin={{ top: 8, right: 8, left: -8, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                    <XAxis
                      dataKey="year"
                      tick={{ fontSize: 10, fill: 'var(--chart-tick)' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 10, fill: 'var(--chart-tick)' }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => `€${Math.round(Number(v) / 1000)}k`}
                    />
                    <Tooltip
                      cursor={barTooltipCursor}
                      contentStyle={tooltipContentStyle}
                      formatter={(val: unknown, name: unknown) => [
                        formatEur(Number(val), 0),
                        String(name),
                      ]}
                    />
                    <Bar dataKey="ralEur" name="RAL Lorda" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                    <Bar
                      dataKey="netAnnualEur"
                      name="Netto Annuo"
                      fill="#10b981"
                      radius={[4, 4, 0, 0]}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}

          {/* 5. Radiografia Busta */}
          {breakdownMetrics && (
            <section className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} p-4 space-y-3`}>
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-stone-100">
                    Dove Vanno i Tuoi Soldi
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-stone-400 truncate">
                    {breakdownMetrics.titleLabel}
                  </p>
                </div>
                <select
                  aria-label="Periodo radiografia"
                  value={String(selectedBreakdownPeriod)}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === 'latest' || v === 'all') onChangeBreakdownPeriod(v);
                    else if (v.startsWith('cu_')) onChangeBreakdownPeriod(v as `cu_${number}`);
                    else onChangeBreakdownPeriod(Number(v));
                  }}
                  className="min-h-[38px] max-w-[145px] px-2.5 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50 dark:bg-spesa-canvas text-xs font-medium text-slate-800 dark:text-stone-100"
                >
                  {analytics.monthlySeries.length > 0 && <option value="latest">Ultimo mese</option>}
                  {analytics.monthlySeries.length > 1 && <option value="all">Cumulativo</option>}
                  {availableWorkYears.map((yr) => (
                    <option key={yr} value={yr}>
                      Cedolini {yr}
                    </option>
                  ))}
                  {cuAnnualYears.map((cu) => (
                    <option key={`cu_${cu.year}`} value={`cu_${cu.year}`}>
                      CU {cu.year}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-3 items-center">
                {breakdownPieData.length > 0 && (
                  <div className="h-[180px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={breakdownPieData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={48}
                          outerRadius={76}
                          paddingAngle={3}
                        >
                          {breakdownPieData.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={tooltipContentStyle}
                          formatter={(val: unknown, name: unknown) => [
                            formatEur(Number(val), 0),
                            String(name),
                          ]}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25 p-2.5">
                    <div className="text-[10px] text-emerald-700 dark:text-emerald-300">
                      Netto in tasca
                    </div>
                    <div className="font-mono font-bold text-sm text-emerald-700 dark:text-emerald-300 tabular-nums mt-0.5">
                      {formatEur(breakdownMetrics.netEur, 0)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-rose-50/70 dark:bg-rose-500/10 border border-rose-200/80 dark:border-rose-500/25 p-2.5">
                    <div className="text-[10px] text-rose-700 dark:text-rose-300">Tasse IRPEF</div>
                    <div className="font-mono font-bold text-sm text-rose-700 dark:text-rose-300 tabular-nums mt-0.5">
                      {formatEur(breakdownMetrics.irpefEur, 0)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-sky-50/70 dark:bg-sky-500/10 border border-sky-200/80 dark:border-sky-500/25 p-2.5">
                    <div className="text-[10px] text-sky-700 dark:text-sky-300">INPS Lavoratore</div>
                    <div className="font-mono font-bold text-sm text-sky-700 dark:text-sky-300 tabular-nums mt-0.5">
                      {formatEur(breakdownMetrics.inpsWorkerEur, 0)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/25 p-2.5">
                    <div className="text-[10px] text-amber-700 dark:text-amber-300">
                      {isTeacherPa ? 'TFS / TFR' : 'TFR Accantonato'}
                    </div>
                    <div className="font-mono font-bold text-sm text-amber-700 dark:text-amber-300 tabular-nums mt-0.5">
                      {formatEur(breakdownMetrics.tfrEur, 0)}
                    </div>
                  </div>
                </div>
              </div>
            </section>
          )}
        </div>
      )}

      {/* ==================== TAB 3: ARCHIVIO ==================== */}
      {activeTab === 'archivio' && (
        <div className="space-y-3">
          {/* Sub-Tabs */}
          <div className="grid grid-cols-3 p-1 rounded-2xl bg-slate-100/95 dark:bg-spesa-subtle/70 border border-slate-200/80 dark:border-spesa-border-strong text-xs">
            <button
              type="button"
              onClick={() => onChangeDataTab('cedolini')}
              className={`min-h-[40px] px-2 rounded-xl whitespace-nowrap transition-colors ${
                dataTab === 'cedolini'
                  ? 'bg-white dark:bg-spesa-card text-slate-900 dark:text-stone-50 font-bold shadow-xs'
                  : 'text-slate-600 dark:text-stone-300 font-medium'
              }`}
            >
              Cedolini ({yearFilteredPayslipSeries.length})
            </button>
            <button
              type="button"
              onClick={() => onChangeDataTab('cu_docs')}
              className={`min-h-[40px] px-2 rounded-xl whitespace-nowrap transition-colors ${
                dataTab === 'cu_docs'
                  ? 'bg-white dark:bg-spesa-card text-slate-900 dark:text-stone-50 font-bold shadow-xs'
                  : 'text-slate-600 dark:text-stone-300 font-medium'
              }`}
            >
              CU &amp; INPS ({yearFilteredOfficialCareerDocs.length})
            </button>
            <button
              type="button"
              onClick={() => onChangeDataTab('ral')}
              className={`min-h-[40px] px-2 rounded-xl whitespace-nowrap transition-colors ${
                dataTab === 'ral'
                  ? 'bg-white dark:bg-spesa-card text-slate-900 dark:text-stone-50 font-bold shadow-xs'
                  : 'text-slate-600 dark:text-stone-300 font-medium'
              }`}
            >
              Storico RAL ({yearFilteredAnnualSeries.length})
            </button>
          </div>

          {dataTab === 'cedolini' && (
            <>
              {searchQuery && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="min-h-[38px] px-3 rounded-xl bg-slate-100 dark:bg-spesa-subtle text-xs font-semibold text-slate-700 dark:text-stone-200"
                  >
                    Pulisci filtro
                  </button>
                </div>
              )}

              {matchedPayslips.length === 0 ? (
                <div className={`rounded-2xl border border-dashed border-slate-300 dark:border-spesa-border-strong bg-white/75 dark:bg-spesa-card/65 p-6 text-center space-y-3`}>
                  <FileText className="w-8 h-8 mx-auto text-slate-400 dark:text-stone-500" />
                  <div className="text-xs text-slate-600 dark:text-stone-400">
                    Nessun cedolino presente per questa selezione.
                  </div>
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={onTriggerOfficialUpload}
                      className="min-h-[44px] px-4 rounded-xl bg-emerald-600 dark:bg-emerald-500 dark:text-stone-950 text-white text-xs font-semibold inline-flex items-center gap-2"
                    >
                      <FileUp className="w-4 h-4" />
                      <span>Carica Cedolini PDF</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} divide-y divide-slate-100 dark:divide-spesa-border overflow-hidden`}>
                  {(normalizedSearch ? matchedPayslips : sortedFilteredPayslipSeries).map((m) => {
                    const fullEntry = payslips.find((p) => p.id === m.entryId);
                    const hasPdf = Boolean(
                      fullEntry?.sourceDocId && cedolinoDocById.get(fullEntry.sourceDocId)?.attachmentKey
                    );
                    const key = `pay_${m.entryId}`;
                    return (
                      <div
                        key={m.key}
                        {...makeLongPressHandlers(key, () => fullEntry && setActionPayslip(fullEntry))}
                        className={`relative p-3.5 flex items-center justify-between gap-2.5 transition-all ${getHapticCardClass(
                          key
                        )}`}
                      >
                        {renderHoldProgressBar(key)}
                        <button
                          type="button"
                          onClick={() => {
                            if (consumeLongPressSuppressClick() || !fullEntry) return;
                            onInspectPayslip(fullEntry);
                          }}
                          className="flex-1 min-w-0 text-left space-y-0.5 py-0.5"
                        >
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-bold text-slate-900 dark:text-stone-100 truncate">
                              {m.label}
                            </span>
                            {m.specialTag && (
                              <span className="text-[11px] font-semibold text-violet-600 dark:text-violet-400 shrink-0">
                                · {m.specialTag}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-stone-400 truncate tabular-nums">
                            {[
                              m.company || savedProfile.companyName || 'Busta paga',
                              m.grossPayEur > 0 ? `Lordo ${formatEur(m.grossPayEur, 0)}` : '',
                              m.mealVouchersTotalEur > 0
                                ? `Ticket ${formatEur(m.mealVouchersTotalEur, 0)}`
                                : '',
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </div>
                        </button>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <div className="text-right">
                            <div className="font-mono font-bold text-sm text-emerald-600 dark:text-emerald-400 tabular-nums">
                              {formatEur(m.netPayEur, 2)}
                            </div>
                            {hasPdf && (
                              <div className="text-[10px] text-emerald-700 dark:text-emerald-400 font-medium">
                                PDF cifrato
                              </div>
                            )}
                          </div>
                          {fullEntry && (
                            <button
                              type="button"
                              data-no-longpress="true"
                              aria-label={`Azioni ${m.label}`}
                              onClick={() => {
                                triggerHaptic('selection');
                                setActionPayslip(fullEntry);
                              }}
                              className="w-11 h-11 rounded-xl flex items-center justify-center text-slate-400 dark:text-stone-400 hover:text-slate-700 dark:hover:text-stone-200 active:bg-slate-100 dark:active:bg-spesa-subtle"
                            >
                              <MoreHorizontal className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {dataTab === 'cu_docs' && (
            <>
              {yearFilteredOfficialCareerDocs.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 dark:border-spesa-border-strong bg-white/75 dark:bg-spesa-card/65 p-6 text-center space-y-3">
                  <Landmark className="w-8 h-8 mx-auto text-slate-400 dark:text-stone-500" />
                  <div className="text-xs text-slate-600 dark:text-stone-400">
                    Nessun documento CU, Estratto INPS o Fondo Pensione caricato.
                  </div>
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={onTriggerOfficialUpload}
                      className="min-h-[44px] px-4 rounded-xl bg-emerald-600 dark:bg-emerald-500 dark:text-stone-950 text-white text-xs font-semibold inline-flex items-center gap-2"
                    >
                      <FileUp className="w-4 h-4" />
                      <span>Carica CU / INPS PDF</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} divide-y divide-slate-100 dark:divide-spesa-border overflow-hidden`}>
                  {(normalizedSearch ? matchedOfficialDocs : yearFilteredOfficialCareerDocs).map(
                    (doc) => {
                      const docKind = getOfficialCareerDocKind(doc);
                      const isCu = docKind === 'cu_cud';
                      const key = `doc_${doc.id}`;
                      return (
                        <div
                          key={doc.id}
                          {...makeLongPressHandlers(key, () => setActionOfficialDoc(doc))}
                          className={`relative p-3.5 flex items-center justify-between gap-2.5 transition-all ${getHapticCardClass(
                            key
                          )}`}
                        >
                          {renderHoldProgressBar(key)}
                          <button
                            type="button"
                            onClick={() => {
                              if (consumeLongPressSuppressClick()) return;
                              if (isCu) {
                                onInspectCuDoc(doc.id);
                              } else {
                                setActionOfficialDoc(doc);
                              }
                            }}
                            className="flex-1 min-w-0 text-left space-y-0.5 py-0.5"
                          >
                            <div className="text-sm font-bold text-slate-900 dark:text-stone-100 truncate">
                              {resolveDocumentDisplayFileName(doc.title, doc.fileName, 'Documento')}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-stone-400 truncate tabular-nums">
                              {[
                                formatOfficialDocKindShort(docKind),
                                doc.provider || '',
                                doc.issueDate || '',
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </div>
                          </button>

                          <button
                            type="button"
                            data-no-longpress="true"
                            aria-label={`Azioni ${doc.title}`}
                            onClick={() => {
                              triggerHaptic('selection');
                              setActionOfficialDoc(doc);
                            }}
                            className="w-11 h-11 rounded-xl flex items-center justify-center text-slate-400 dark:text-stone-400 hover:text-slate-700 dark:hover:text-stone-200 active:bg-slate-100 dark:active:bg-spesa-subtle shrink-0"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>
                        </div>
                      );
                    }
                  )}
                </div>
              )}
            </>
          )}

          {dataTab === 'ral' && (
            <div className="space-y-2.5">
              {yearFilteredAnnualSeries.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 dark:border-spesa-border-strong bg-white/75 dark:bg-spesa-card/65 p-6 text-center text-xs text-slate-500 dark:text-stone-400">
                  Nessuno storico RAL disponibile.
                </div>
              ) : (
                <div className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} divide-y divide-slate-100 dark:divide-spesa-border overflow-hidden`}>
                  {[...yearFilteredAnnualSeries].reverse().map((row) => {
                    const isDeletableManual = savedProfile.ralHistory.some(
                      (r) => r.year === row.year
                    );
                    const matchedCuItem = savedProfile.ralHistory.find(
                      (r) => r.year === row.year && isRalItemFromCu(r)
                    );
                    const cuDoc =
                      row.ralSource === 'cu_cud'
                        ? (matchedCuItem?.sourceDocId
                            ? officialDocById.get(matchedCuItem.sourceDocId)
                            : undefined) ||
                          holderOfficialCareerDocs.find(
                            (d) =>
                              getOfficialCareerDocKind(d) === 'cu_cud' &&
                              (d.title.includes(String(row.year)) ||
                                d.title.includes(String(row.year + 1)))
                          )
                        : undefined;
                    return (
                      <div key={row.year} className="p-3.5 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-baseline gap-2 flex-wrap">
                              <span className="font-mono font-bold text-base text-slate-900 dark:text-stone-100 tabular-nums">
                                {row.year}
                              </span>
                              <span className="font-mono font-bold text-sm text-sky-700 dark:text-sky-300 tabular-nums">
                                {formatEur(row.ralEur, 0)} RAL
                              </span>
                              {row.netAnnualEur > 0 && (
                                <span className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                  · {formatEur(row.netAnnualEur, 0)} netti
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-stone-400 truncate mt-0.5 tabular-nums">
                              {[
                                row.company || '',
                                row.workedDays ? `${row.workedDays} gg` : '',
                                row.payslipCount > 0 ? `${row.payslipCount} cedolini` : '',
                                row.ralSource === 'cu_cud'
                                  ? 'Da CU ufficiale'
                                  : row.ralSource === 'inps_estratto'
                                    ? 'Da INPS'
                                    : 'Da cedolini',
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </div>
                          </div>

                          {!readOnly && isDeletableManual && (
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic('warning');
                                onRequestDeleteRalYear(row.year);
                              }}
                              aria-label={`Rimuovi anno ${row.year}`}
                              className="w-11 h-11 -mr-2 rounded-xl flex items-center justify-center text-slate-400 dark:text-stone-400 hover:text-rose-600 dark:hover:text-rose-400 shrink-0"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>

                        {cuDoc && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onInspectCuDoc(cuDoc.id)}
                              className="min-h-[38px] px-3 rounded-xl bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Vedi voci CU</span>
                            </button>
                            {!readOnly && cuDoc.attachmentKey && (
                              <button
                                type="button"
                                onClick={() => onOpenInteractiveCuDoc(cuDoc.id)}
                                className="min-h-[38px] px-3 rounded-xl bg-emerald-500/12 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5"
                              >
                                <Sparkles className="w-3.5 h-3.5" />
                                <span>Sul PDF</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 4: PENSIONE ==================== */}
      {activeTab === 'pensione' && (
        <div className="space-y-3.5">
          {/* What-If Interactive Simulator */}
          <section className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} p-4 space-y-3.5`}>
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-stone-100">
                  Simulatore What-If Pensione
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-stone-400">
                  Sposta gli slider per vedere la rendita reale a {effectiveProfile.targetRetirementAge} anni
                </p>
              </div>
              {hasWhatIfChanges && (
                <button
                  type="button"
                  onClick={onResetWhatIf}
                  className="min-h-[38px] px-2.5 rounded-xl bg-slate-100 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200 text-xs font-semibold inline-flex items-center gap-1 shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}
            </div>

            <div className="space-y-3">
              {/* Target Age */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 dark:text-stone-300 font-medium">
                    Età uscita target
                  </span>
                  <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
                    {effectiveProfile.targetRetirementAge} anni
                  </span>
                </div>
                <div className="min-h-[44px] flex items-center">
                  <input
                    type="range"
                    min={60}
                    max={70}
                    step={1}
                    value={effectiveProfile.targetRetirementAge}
                    onChange={(e) => onChangeWhatIfTargetAge(Number(e.target.value))}
                    className="w-full accent-indigo-600 dark:accent-indigo-400 cursor-pointer"
                  />
                </div>
              </div>

              {/* Salary Growth */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 dark:text-stone-300 font-medium">
                    Crescita annua stipendio
                  </span>
                  <span className="font-mono font-bold text-sky-600 dark:text-sky-400 tabular-nums">
                    {formatPct(effectiveProfile.expectedSalaryGrowthPct)}
                  </span>
                </div>
                <div className="min-h-[44px] flex items-center">
                  <input
                    type="range"
                    min={0}
                    max={6}
                    step={0.2}
                    value={effectiveProfile.expectedSalaryGrowthPct}
                    onChange={(e) => onChangeWhatIfSalaryGrowth(Number(e.target.value))}
                    className="w-full accent-sky-600 dark:accent-sky-400 cursor-pointer"
                  />
                </div>
              </div>

              {/* Extra Fund % */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 dark:text-stone-300 font-medium">
                    Contributo extra fondo
                  </span>
                  <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {formatPct(effectiveProfile.fondoPensioneExtraPct)}
                  </span>
                </div>
                <div className="min-h-[44px] flex items-center">
                  <input
                    type="range"
                    min={0}
                    max={10}
                    step={0.5}
                    value={effectiveProfile.fondoPensioneExtraPct}
                    onChange={(e) => onChangeWhatIfExtraPct(Number(e.target.value))}
                    className="w-full accent-emerald-600 dark:accent-emerald-400 cursor-pointer"
                  />
                </div>
              </div>

              {/* Fund Yield */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 dark:text-stone-300 font-medium">
                    Rendimento annuo fondo
                  </span>
                  <span className="font-mono font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                    {formatPct(effectiveProfile.expectedFundYieldPct)}
                  </span>
                </div>
                <div className="min-h-[44px] flex items-center">
                  <input
                    type="range"
                    min={1}
                    max={8}
                    step={0.5}
                    value={effectiveProfile.expectedFundYieldPct}
                    onChange={(e) => onChangeWhatIfFundYield(Number(e.target.value))}
                    className="w-full accent-amber-600 dark:accent-amber-400 cursor-pointer"
                  />
                </div>
              </div>

              {/* TFR Mode Switcher */}
              <div className="grid grid-cols-2 p-1 rounded-2xl bg-slate-100/95 dark:bg-spesa-subtle/70 border border-slate-200/80 dark:border-spesa-border-strong text-xs">
                <button
                  type="button"
                  onClick={() =>
                    onChangeWhatIfTfrMode(isTeacherPa ? 'inps_tesoreria' : 'azienda')
                  }
                  className={`min-h-[40px] px-2 rounded-xl transition-colors ${
                    effectiveProfile.tfrDestination !== 'fondo_pensione'
                      ? 'bg-white dark:bg-spesa-card text-slate-900 dark:text-stone-50 font-bold shadow-xs'
                      : 'text-slate-600 dark:text-stone-300 font-medium'
                  }`}
                >
                  {isTeacherPa ? 'TFS / INPS' : 'TFR Azienda'}
                </button>
                <button
                  type="button"
                  onClick={() => onChangeWhatIfTfrMode('fondo_pensione')}
                  className={`min-h-[40px] px-2 rounded-xl transition-colors ${
                    effectiveProfile.tfrDestination === 'fondo_pensione'
                      ? 'bg-white dark:bg-spesa-card text-slate-900 dark:text-stone-50 font-bold shadow-xs'
                      : 'text-slate-600 dark:text-stone-300 font-medium'
                  }`}
                >
                  {effectiveProfile.fondoPensioneName || 'Fondo Pensione'}
                </button>
              </div>
            </div>

            {hasWhatIfChanges && !readOnly && (
              <button
                type="button"
                disabled={savingWhatIf}
                onClick={() => void onSaveWhatIfToProfile()}
                className="w-full min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:text-stone-950 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <Check className="w-4 h-4" />
                <span>{savingWhatIf ? 'Salvataggio...' : 'Salva parametri nel profilo'}</span>
              </button>
            )}
          </section>

          {/* Projection Area Chart */}
          {analytics.projectionSeries.length > 0 && (
            <section className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} p-4 space-y-3`}>
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-stone-100">
                  Crescita Montante Fino a {effectiveProfile.targetRetirementAge} Anni
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-stone-400">
                  INPS stimato vs Salvadanaio TFR / Fondo
                </p>
              </div>
              <div className="h-[225px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={analytics.projectionSeries}
                    margin={{ top: 8, right: 8, left: -8, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="mobProjInps" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id="mobProjFund" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                    <XAxis
                      dataKey="year"
                      minTickGap={20}
                      tick={{ fontSize: 10, fill: 'var(--chart-tick)' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 10, fill: 'var(--chart-tick)' }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => `€${Math.round(Number(v) / 1000)}k`}
                    />
                    <Tooltip
                      contentStyle={tooltipContentStyle}
                      formatter={(val: unknown, name: unknown) => [
                        formatEur(Number(val), 0),
                        String(name),
                      ]}
                    />
                    <ReferenceLine
                      x={analytics.earlyRetirementYear}
                      stroke="#10b981"
                      strokeDasharray="3 3"
                    />
                    <Area
                      type="monotone"
                      dataKey="inpsMontanteEur"
                      name="Montante INPS"
                      stroke="#6366f1"
                      strokeWidth={2}
                      fill="url(#mobProjInps)"
                    />
                    <Area
                      type="monotone"
                      dataKey="tfrOrFundBalanceEur"
                      name={isTeacherPa ? 'TFS / Fondo' : 'TFR / Fondo'}
                      stroke="#10b981"
                      strokeWidth={2}
                      fill="url(#mobProjFund)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}

          {/* Scenario Comparison Bar + Cards */}
          {analytics.scenarios.length > 0 && (
            <section className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} p-4 space-y-3`}>
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-stone-100">
                  Confronto Scenari Pensione
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-stone-400">
                  Stipendio netto finale vs pensione netta mensile
                </p>
              </div>

              {scenarioComparisonChartData.length > 0 && (
                <div className="h-[195px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={scenarioComparisonChartData}
                      margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                      <XAxis
                        dataKey="shortName"
                        tick={{ fontSize: 10, fill: 'var(--chart-tick)' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 10, fill: 'var(--chart-tick)' }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) => `€${Math.round(Number(v))}`}
                      />
                      <Tooltip
                        cursor={barTooltipCursor}
                        contentStyle={tooltipContentStyle}
                        formatter={(val: unknown, name: unknown) => [
                          formatEur(Number(val), 0),
                          String(name),
                        ]}
                      />
                      <Bar dataKey="Stipendio" name="Stipendio Finale" stackId="p" fill="#0ea5e9" />
                      <Bar dataKey="InpsNetto" name="Pensione INPS" stackId="p" fill="#6366f1" />
                      <Bar
                        dataKey="Integrativa"
                        name="Integrativa"
                        stackId="p"
                        fill="#10b981"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}

              <div className="space-y-2">
                {analytics.scenarios.map((sc) => (
                  <div
                    key={sc.id}
                    className="rounded-xl border border-slate-200 dark:border-spesa-border bg-slate-50/75 dark:bg-spesa-canvas/65 p-3 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-stone-100 truncate">
                        {sc.label}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-stone-400 truncate tabular-nums">
                        {sc.year} ({sc.age} anni) · Copertura {sc.replacementRatePct}%
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono font-bold text-sm text-indigo-600 dark:text-indigo-400 tabular-nums">
                        {formatEur(sc.monthlyTotalNetEur, 0)}/m
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-stone-400 font-mono tabular-nums">
                        TFR/F. {formatEur(sc.tfrOrFundEur, 0)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* ==================== SHEET: IMPOSTAZIONI & CONTROLLI RAPIDI ==================== */}
      {activeSheet && (
        <SwipeableSheet
          portal
          mobileBreakpoint="md"
          onDismiss={() => setActiveSheet(null)}
          backdropClassName="fixed inset-0 z-[80] md:hidden flex items-end justify-center bg-stone-950/60 backdrop-blur-[2px] animate-sheet-backdrop-in"
          sheetClassName="w-full max-w-lg max-h-[min(85vh,100%)] overflow-y-auto bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong rounded-t-3xl px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 shadow-2xl animate-sheet-slide-up"
          ariaLabel={
            activeSheet === 'section'
              ? 'Titolare e sezione Lavoro'
              : activeSheet === 'settings'
                ? 'Vista e impostazioni Lavoro'
                : 'Filtri e azioni lavoro'
          }
        >
          <div className="w-10 h-1.5 bg-slate-300 dark:bg-spesa-strong rounded-full mx-auto shrink-0" />
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-spesa-border">
            <h3 className="text-sm font-bold text-slate-900 dark:text-stone-100">
              {activeSheet === 'section'
                ? 'Titolare & sezione'
                : activeSheet === 'settings'
                  ? 'Vista e impostazioni'
                  : 'Filtri & azioni rapide'}
            </h3>
            <button
              type="button"
              onClick={() => setActiveSheet(null)}
              className="min-h-[40px] px-3 rounded-xl text-xs font-semibold text-slate-500 dark:text-stone-400 hover:text-slate-900 dark:hover:text-white"
            >
              Chiudi
            </button>
          </div>

          {activeSheet === 'section' && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <div className="px-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-stone-400">
                  Titolare
                </div>
                <div className="grid grid-cols-2 p-1 rounded-2xl bg-slate-100/95 dark:bg-spesa-subtle/70 border border-slate-200/80 dark:border-spesa-border-strong">
                  {(['maurizio', 'roberta'] as WorkHolderId[]).map((h) => {
                    const active = activeHolder === h;
                    return (
                      <button
                        key={h}
                        type="button"
                        onClick={() => {
                          if (activeHolder !== h) {
                            triggerHaptic('selection');
                            onChangeActiveHolder(h);
                          }
                        }}
                        className={`min-h-[44px] rounded-xl text-xs transition-all whitespace-nowrap ${
                          active
                            ? 'bg-white dark:bg-spesa-card text-slate-900 dark:text-stone-50 font-bold shadow-xs'
                            : 'text-slate-600 dark:text-stone-300 font-medium'
                        }`}
                      >
                        {formatCedolinoHolderLabel(h)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="px-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-stone-400">
                  Sezione
                </div>
                <div className="space-y-1.5">
                  {tabs.map((tab) => {
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          triggerHaptic('selection');
                          setActiveTab(tab.id);
                          setActiveSheet(null);
                        }}
                        className={`w-full min-h-[46px] px-3.5 rounded-2xl border flex items-center justify-between gap-2 text-sm font-semibold transition-colors ${
                          active
                            ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-400/70 dark:border-emerald-400/50 text-emerald-900 dark:text-emerald-100'
                            : 'bg-slate-50 dark:bg-spesa-canvas/65 border-slate-200 dark:border-spesa-border text-slate-800 dark:text-stone-200'
                        }`}
                      >
                        <span className="tabular-nums">{tab.label}</span>
                        {active && <Check className="w-4 h-4 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeSheet === 'settings' && (
            <div className="space-y-4">
              {/* Layout Schede KPI */}
              <div className="space-y-1.5">
                <div className="px-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-stone-400">
                  Layout riepilogo
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      setLayoutMode('grid');
                    }}
                    className={`min-h-[46px] px-3.5 rounded-2xl border flex items-center justify-center gap-2 text-xs font-semibold transition-colors ${
                      layoutMode === 'grid'
                        ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-400/70 dark:border-emerald-400/50 text-emerald-900 dark:text-emerald-100'
                        : 'bg-slate-50 dark:bg-spesa-canvas/65 border-slate-200 dark:border-spesa-border text-slate-700 dark:text-stone-300'
                    }`}
                  >
                    <LayoutGrid className="w-4 h-4 shrink-0" />
                    <span>Griglia</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      setLayoutMode('list');
                    }}
                    className={`min-h-[46px] px-3.5 rounded-2xl border flex items-center justify-center gap-2 text-xs font-semibold transition-colors ${
                      layoutMode === 'list'
                        ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-400/70 dark:border-emerald-400/50 text-emerald-900 dark:text-emerald-100'
                        : 'bg-slate-50 dark:bg-spesa-canvas/65 border-slate-200 dark:border-spesa-border text-slate-700 dark:text-stone-300'
                    }`}
                  >
                    <List className="w-4 h-4 shrink-0" />
                    <span>Elenco</span>
                  </button>
                </div>
              </div>

              {/* Mostra schede riepilogo KPI */}
              <button
                type="button"
                role="switch"
                aria-checked={showKpis}
                onClick={() => {
                  triggerHaptic('selection');
                  setShowKpis((prev) => !prev);
                }}
                className="w-full min-h-[50px] px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-spesa-border bg-slate-50 dark:bg-spesa-canvas/65 flex items-center justify-between gap-3 text-left"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-stone-100">
                    Mostra schede riepilogo
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-stone-400">
                    Netto, {isTeacherPa ? 'accessori scuola' : 'ticket'}, RAL e {isTeacherPa ? 'TFS' : 'TFR'} in primo piano
                  </div>
                </div>
                <span
                  aria-hidden="true"
                  className={`relative inline-flex h-6 w-11 shrink-0 rounded-full p-0.5 transition-colors ${
                    showKpis ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-spesa-strong'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                      showKpis ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </span>
              </button>

              <div className="space-y-1.5">
                <div className="px-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-stone-400">
                  Ordina cedolini e CU
                </div>
                <SettingsSortList
                  value={payslipSort.key}
                  direction={payslipSort.dir}
                  options={payslipSortOptions.map((opt) => ({
                    key: opt.key,
                    label: opt.label,
                    defaultDir: opt.defaultDir ?? 'desc',
                    ascLabel: opt.ascLabel || 'Crescente',
                    descLabel: opt.descLabel || 'Decrescente',
                  }))}
                  accent="emerald"
                  onSelect={(key, dir) => onChangePayslipSort({ key, dir })}
                />
              </div>
            </div>
          )}

          {availableWorkYears.length > 0 && (
            <div className="space-y-1.5">
              <div className="px-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-stone-400">
                Filtra per anno
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    onSelectWorkYear('all');
                    setActiveSheet(null);
                  }}
                  className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold ${
                    selectedWorkYear === 'all'
                      ? 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-stone-950'
                      : 'bg-slate-100 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200'
                  }`}
                >
                  Tutti gli anni
                </button>
                {availableWorkYears.map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      onSelectWorkYear(yr);
                      setActiveSheet(null);
                    }}
                    className={`min-h-[40px] px-3 rounded-xl text-xs font-mono font-semibold tabular-nums ${
                      selectedWorkYear === yr
                        ? 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-stone-950'
                        : 'bg-slate-100 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200'
                    }`}
                  >
                    {yr}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-spesa-border">
            {!readOnly && (
              <button
                type="button"
                onClick={() => {
                  setActiveSheet(null);
                  onTriggerOfficialUpload();
                }}
                className="min-h-[48px] w-full flex items-center gap-3 px-3.5 rounded-2xl text-sm font-semibold bg-emerald-600 dark:bg-emerald-500 text-white dark:text-stone-950"
              >
                <FileUp className="w-4 h-4 shrink-0" />
                <span>Carica PDF (Cedolini / CU / INPS)</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setActiveSheet(null);
                onOpenGlossary();
              }}
              className="min-h-[48px] w-full flex items-center gap-3 px-3.5 rounded-2xl border border-slate-200 dark:border-spesa-border bg-slate-50 dark:bg-spesa-canvas/65 text-sm font-medium text-slate-800 dark:text-stone-100"
            >
              <BookOpen className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>Guida Facile Voci Busta Paga</span>
            </button>
            {!readOnly && (
              <button
                type="button"
                onClick={() => {
                  setActiveSheet(null);
                  onOpenProfileSettings();
                }}
                className="min-h-[48px] w-full flex items-center gap-3 px-3.5 rounded-2xl border border-slate-200 dark:border-spesa-border bg-slate-50 dark:bg-spesa-canvas/65 text-sm font-medium text-slate-800 dark:text-stone-100"
              >
                <SlidersHorizontal className="w-4 h-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                <span>Impostazioni Profilo &amp; Pensione</span>
              </button>
            )}
            {onOpenDocuments && (
              <button
                type="button"
                onClick={() => {
                  setActiveSheet(null);
                  onOpenDocuments();
                }}
                className="min-h-[48px] w-full flex items-center gap-3 px-3.5 rounded-2xl border border-slate-200 dark:border-spesa-border bg-slate-50 dark:bg-spesa-canvas/65 text-sm font-medium text-slate-800 dark:text-stone-100"
              >
                <ArrowUpRight className="w-4 h-4 shrink-0 text-slate-500 dark:text-stone-400" />
                <span>Apri sezione Documenti</span>
              </button>
            )}
          </div>
        </SwipeableSheet>
      )}

      {/* ==================== SHEET: AZIONI CEDOLINO ==================== */}
      {actionPayslip && (
        <SwipeableSheet
          portal
          mobileBreakpoint="md"
          onDismiss={() => setActionPayslip(null)}
          backdropClassName="fixed inset-0 z-[80] md:hidden flex items-end justify-center bg-stone-950/60 backdrop-blur-[2px] animate-sheet-backdrop-in"
          sheetClassName="w-full max-w-lg max-h-[min(85vh,100%)] overflow-y-auto bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong rounded-t-3xl px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-2 shadow-2xl animate-sheet-slide-up"
          ariaLabel="Azioni cedolino"
        >
          <div className="w-10 h-1.5 bg-slate-300 dark:bg-spesa-strong rounded-full mx-auto" />
          <div className="px-2 pb-2.5 border-b border-slate-100 dark:border-spesa-border flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-base font-bold text-slate-900 dark:text-stone-100 truncate">
                {actionPayslip.month}/{actionPayslip.year}
                {actionPayslip.specialTag ? ` · ${actionPayslip.specialTag}` : ''}
              </div>
              <div className="text-xs text-slate-500 dark:text-stone-400 mt-0.5 tabular-nums">
                {actionPayslip.company || savedProfile.companyName || 'Cedolino'} · Netto{' '}
                <strong className="text-emerald-600 dark:text-emerald-400">
                  {formatEur(actionPayslip.netPayEur, 2)}
                </strong>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActionPayslip(null)}
              className="w-10 h-10 -mr-1 rounded-xl flex items-center justify-center text-slate-400 dark:text-stone-400"
              aria-label="Chiudi"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              const p = actionPayslip;
              setActionPayslip(null);
              onInspectPayslip(p);
            }}
            className="min-h-[48px] w-full flex items-center gap-3 px-3.5 rounded-2xl text-sm font-semibold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-500/15"
          >
            <Eye className="w-4 h-4 shrink-0" />
            <span>Radiografia completa voci</span>
          </button>

          {!readOnly &&
            actionPayslip.sourceDocId &&
            cedolinoDocById.get(actionPayslip.sourceDocId)?.attachmentKey && (
              <button
                type="button"
                onClick={() => {
                  const id = actionPayslip.id;
                  setActionPayslip(null);
                  onOpenInteractivePayslip(id);
                }}
                className="min-h-[48px] w-full flex items-center gap-3 px-3.5 rounded-2xl text-sm font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 dark:bg-emerald-500/15"
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>Spiega voci direttamente sul PDF</span>
              </button>
            )}

          {!readOnly && !actionPayslip.parsedFromPdf && (
            <button
              type="button"
              onClick={() => {
                const p = actionPayslip;
                setActionPayslip(null);
                onEditPayslip(p);
              }}
              className="min-h-[48px] w-full flex items-center gap-3 px-3.5 rounded-2xl text-sm font-medium text-slate-800 dark:text-stone-100 hover:bg-slate-100 dark:hover:bg-spesa-subtle"
            >
              <Pencil className="w-4 h-4 shrink-0 text-slate-500 dark:text-stone-400" />
              <span>Modifica cedolino</span>
            </button>
          )}

          {!readOnly && (
            <button
              type="button"
              onClick={() => {
                const p = actionPayslip;
                setActionPayslip(null);
                onRequestDeletePayslip({
                  id: p.id,
                  label: `${p.month}/${p.year}${p.specialTag ? ` ${p.specialTag}` : ''}`,
                  sourceDocId: p.sourceDocId,
                  deleteType: 'payslip',
                });
              }}
              className="min-h-[48px] w-full flex items-center gap-3 px-3.5 rounded-2xl text-sm font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
            >
              <Trash2 className="w-4 h-4 shrink-0" />
              <span>Elimina cedolino</span>
            </button>
          )}
        </SwipeableSheet>
      )}

      {/* ==================== SHEET: AZIONI DOCUMENTO CU/INPS ==================== */}
      {actionOfficialDoc && (
        <SwipeableSheet
          portal
          mobileBreakpoint="md"
          onDismiss={() => setActionOfficialDoc(null)}
          backdropClassName="fixed inset-0 z-[80] md:hidden flex items-end justify-center bg-stone-950/60 backdrop-blur-[2px] animate-sheet-backdrop-in"
          sheetClassName="w-full max-w-lg max-h-[min(85vh,100%)] overflow-y-auto bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong rounded-t-3xl px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-2 shadow-2xl animate-sheet-slide-up"
          ariaLabel="Azioni documento carriera"
        >
          <div className="w-10 h-1.5 bg-slate-300 dark:bg-spesa-strong rounded-full mx-auto" />
          <div className="px-2 pb-2.5 border-b border-slate-100 dark:border-spesa-border flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-base font-bold text-slate-900 dark:text-stone-100 truncate">
                {resolveDocumentDisplayFileName(
                  actionOfficialDoc.title,
                  actionOfficialDoc.fileName,
                  'Documento'
                )}
              </div>
              <div className="text-xs text-slate-500 dark:text-stone-400 mt-0.5">
                {formatOfficialDocKindShort(getOfficialCareerDocKind(actionOfficialDoc))}
                {actionOfficialDoc.issueDate ? ` · ${actionOfficialDoc.issueDate}` : ''}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActionOfficialDoc(null)}
              className="w-10 h-10 -mr-1 rounded-xl flex items-center justify-center text-slate-400 dark:text-stone-400"
              aria-label="Chiudi"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {getOfficialCareerDocKind(actionOfficialDoc) === 'cu_cud' && (
            <button
              type="button"
              onClick={() => {
                const id = actionOfficialDoc.id;
                setActionOfficialDoc(null);
                onInspectCuDoc(id);
              }}
              className="min-h-[48px] w-full flex items-center gap-3 px-3.5 rounded-2xl text-sm font-semibold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-500/15"
            >
              <Eye className="w-4 h-4 shrink-0" />
              <span>Vedi tutte le voci CU</span>
            </button>
          )}

          {!readOnly &&
            getOfficialCareerDocKind(actionOfficialDoc) === 'cu_cud' &&
            actionOfficialDoc.attachmentKey && (
              <button
                type="button"
                onClick={() => {
                  const id = actionOfficialDoc.id;
                  setActionOfficialDoc(null);
                  onOpenInteractiveCuDoc(id);
                }}
                className="min-h-[48px] w-full flex items-center gap-3 px-3.5 rounded-2xl text-sm font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 dark:bg-emerald-500/15"
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>Spiega voci direttamente sul PDF</span>
              </button>
            )}

          {onOpenDocuments && (
            <button
              type="button"
              onClick={() => {
                setActionOfficialDoc(null);
                onOpenDocuments();
              }}
              className="min-h-[48px] w-full flex items-center gap-3 px-3.5 rounded-2xl text-sm font-medium text-slate-800 dark:text-stone-100 hover:bg-slate-100 dark:hover:bg-spesa-subtle"
            >
              <ArrowUpRight className="w-4 h-4 shrink-0 text-slate-500 dark:text-stone-400" />
              <span>Apri in Documenti</span>
            </button>
          )}

          {!readOnly && (
            <button
              type="button"
              onClick={() => {
                const d = actionOfficialDoc;
                setActionOfficialDoc(null);
                onRequestDeletePayslip({
                  id: d.id,
                  label: resolveDocumentDisplayFileName(d.title, d.fileName, 'Documento'),
                  sourceDocId: d.id,
                  deleteType: 'official_doc',
                });
              }}
              className="min-h-[48px] w-full flex items-center gap-3 px-3.5 rounded-2xl text-sm font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
            >
              <Trash2 className="w-4 h-4 shrink-0" />
              <span>Elimina documento</span>
            </button>
          )}
        </SwipeableSheet>
      )}

      {/* ==================== BOTTOM THUMB-DOCK (PORTALED) ==================== */}
      {typeof document !== 'undefined' ? createPortal(bottomDockPortalNode, document.body) : null}
    </div>
  );
}
