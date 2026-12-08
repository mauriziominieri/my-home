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
  AlertTriangle,
  ArrowUpRight,
  Award,
  BookOpen,
  Briefcase,
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  Euro,
  Eye,
  FileText,
  FileUp,
  GraduationCap,
  Landmark,
  Loader2,
  Lock,
  MoreHorizontal,
  Pencil,
  PieChart as PieChartIcon,
  PiggyBank,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  TrendingUp,
  Unlock,
  Utensils,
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
import { triggerHaptic } from '../utils/haptics';
import { SplitSortControl, SplitSortDirection, SplitSortOption } from './SplitSortControl';
import { SwipeableSheet } from './SwipeableSheet';

export type WorkMobileTab = 'riepilogo' | 'grafici' | 'archivio' | 'pensione';
export type WorkPayslipSortKey = 'period' | 'net_pay';

export interface WorkCareerMobileViewProps {
  activeHolder: WorkHolderId;
  onChangeActiveHolder: (holder: WorkHolderId) => void;
  savedProfile: WorkCareerProfile;
  effectiveProfile: WorkCareerProfile;
  isTeacherPa: boolean;
  readOnly: boolean;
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
  pendingAutoSyncCount: number;
  vaultConfigured: boolean;
  vaultUnlocked: boolean;
  vaultAccountAutoUnlock: boolean;
  onOpenVaultUnlock: () => void;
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
  payslipBySourceDocId,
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
  pendingAutoSyncCount,
  vaultConfigured,
  vaultUnlocked,
  vaultAccountAutoUnlock,
  onOpenVaultUnlock,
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
}: WorkCareerMobileViewProps) {
  const [activeTab, setActiveTab] = useState<WorkMobileTab>('riepilogo');
  const [searchQuery, setSearchQuery] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [showControlSheet, setShowControlSheet] = useState(false);
  const [actionPayslip, setActionPayslip] = useState<WorkPayslipEntry | null>(null);
  const [actionOfficialDoc, setActionOfficialDoc] = useState<HomeDocumentRecord | null>(null);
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
      return 'scale-[0.97] ring-2 ring-brand-400/80 dark:ring-brand-400/70 shadow-md shadow-brand-500/15';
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
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-brand-500/20 dark:bg-brand-400/20 overflow-hidden"
      >
        <span className="block h-full w-full bg-gradient-to-r from-brand-500 to-emerald-500 dark:from-brand-400 dark:to-emerald-400 animate-haptic-hold-fill" />
      </span>
    );
  }

  // VisualViewport rAF sync for iOS Safari keyboard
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

  // Lock background scroll while dock search drawer open
  useEffect(() => {
    if (!drawerOpen || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [drawerOpen]);

  function openSearchDrawer(focusInput: boolean) {
    setDragOffsetY(0);
    setIsDragging(false);
    setDrawerOpen(true);
    if (focusInput) {
      window.requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true }));
    }
  }

  function closeSearchDrawer() {
    setDrawerOpen(false);
    setDragOffsetY(0);
    setIsDragging(false);
    inputRef.current?.blur();
  }

  function handleIdleTouchStart(e: React.TouchEvent) {
    const t = e.touches[0];
    idleTapStartRef.current = { x: t.clientX, y: t.clientY };
  }

  function handleIdleTouchEnd(e: React.TouchEvent) {
    if ((e.target as HTMLElement).closest('button')) {
      idleTapStartRef.current = null;
      return;
    }
    const start = idleTapStartRef.current;
    idleTapStartRef.current = null;
    if (start) {
      const t = e.changedTouches[0];
      const dx = Math.abs(t.clientX - start.x);
      const dy = Math.abs(t.clientY - start.y);
      if (dx > 12 || dy > 12) return;
    }
    lastTouchActivateRef.current = Date.now();
    inputRef.current?.focus();
    openSearchDrawer(true);
  }

  function handleIdleClick(e: React.MouseEvent) {
    if ((e.target as HTMLElement).closest('button')) return;
    if (Date.now() - lastTouchActivateRef.current < 450) return;
    inputRef.current?.focus();
    openSearchDrawer(true);
  }

  function handleDrawerTouchStart(e: React.TouchEvent) {
    if (e.touches.length !== 1) return;
    const scrollEl = resultsScrollRef.current;
    const target = e.target as HTMLElement;
    const isHandle = Boolean(target.closest('[data-dock-handle]'));
    dragAllowedRef.current = isHandle || !scrollEl || scrollEl.scrollTop <= 2;
    touchStartYRef.current = e.touches[0].clientY;
    touchStartTimeRef.current = Date.now();
    setIsDragging(false);
  }

  function handleDrawerTouchMove(e: React.TouchEvent) {
    if (!dragAllowedRef.current || touchStartYRef.current === null) return;
    const dy = e.touches[0].clientY - touchStartYRef.current;
    if (dy > 6) {
      setIsDragging(true);
      setDragOffsetY(dy);
    }
  }

  function handleDrawerTouchEnd() {
    const startY = touchStartYRef.current;
    touchStartYRef.current = null;
    dragAllowedRef.current = false;
    if (startY === null) return;
    const elapsed = Math.max(1, Date.now() - touchStartTimeRef.current);
    const velocity = dragOffsetY / elapsed;
    if (dragOffsetY > 85 || (dragOffsetY > 24 && velocity > 0.45)) {
      closeSearchDrawer();
    } else {
      setIsDragging(false);
      setDragOffsetY(0);
    }
  }

  // Search matching items across payslips + official CU/INPS/Fondo docs
  const normalizedSearch = searchQuery.trim().toLowerCase();
  const matchedPayslips = useMemo(() => {
    const base = sortedFilteredPayslipSeries;
    if (!normalizedSearch) return base.slice(0, 12);
    return base.filter((m) => {
      const haystack = [m.label, m.shortLabel, m.company || '', m.specialTag || '', String(m.year)]
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalizedSearch);
    });
  }, [sortedFilteredPayslipSeries, normalizedSearch]);

  const matchedOfficialDocs = useMemo(() => {
    const base = yearFilteredOfficialCareerDocs;
    if (!normalizedSearch) return base.slice(0, 8);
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

  const tabs: Array<{ id: WorkMobileTab; label: string }> = [
    { id: 'riepilogo', label: 'Riepilogo' },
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

  // Helper to jump to payslip detail from dock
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

  return (
    <div className="md:hidden pb-24 space-y-3.5 select-none [-webkit-touch-callout:none]">
      {/* Compact Clean Header */}
      <header className="space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h1 className="text-[22px] font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-tight truncate">
              {isTeacherPa ? 'Scuola & Carriera' : 'Lavoro & Carriera'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5 tabular-nums">
              {[
                savedProfile.companyName ||
                  (isTeacherPa ? 'NoiPA · MIM' : 'Profilo carriera'),
                `${analytics.currentAge} anni`,
                analytics.latestPartTimePct && analytics.latestPartTimePct < 100
                  ? `PT ${analytics.latestPartTimePct}%`
                  : formatContractTypeLabel(savedProfile.contractType),
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                onOpenGlossary();
              }}
              aria-label="Guida facile voci cedolino"
              className="w-11 h-11 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 flex items-center justify-center active:scale-95 transition-transform"
            >
              <BookOpen className="w-[18px] h-[18px]" />
            </button>
            {!readOnly && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  onOpenProfileSettings();
                }}
                aria-label="Profilo e impostazioni pensione"
                className="w-11 h-11 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 flex items-center justify-center active:scale-95 transition-transform"
              >
                <SlidersHorizontal className="w-[18px] h-[18px]" />
              </button>
            )}
          </div>
        </div>

        {/* Full-width 2-col Holder Switcher */}
        <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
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
                className={`min-h-[42px] rounded-lg text-[13px] font-semibold transition-all whitespace-nowrap ${
                  active
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {formatCedolinoHolderLabel(h)}
              </button>
            );
          })}
        </div>

        {/* Swipeable Year Strip */}
        {availableWorkYears.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden pb-0.5">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                onSelectWorkYear('all');
              }}
              className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                selectedWorkYear === 'all'
                  ? 'bg-brand-600 text-white dark:bg-brand-500 shadow-xs'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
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
                }}
                className={`min-h-[38px] px-3 rounded-xl text-xs font-mono font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  selectedWorkYear === yr
                    ? 'bg-brand-600 text-white dark:bg-brand-500 shadow-xs'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {yr}
              </button>
            ))}
          </div>
        )}

        {/* Swipeable 4-Tab Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden p-1 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabButtonRefs.current[tab.id] = el;
                }}
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  setActiveTab(tab.id);
                }}
                className={`flex-1 min-h-[40px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-all ${
                  active
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Vault Locked Callout when encrypted PDFs await catch-up sync */}
      {!readOnly && pendingAutoSyncCount > 0 && vaultConfigured && !vaultUnlocked && (
        <div className="rounded-2xl border border-amber-200 dark:border-amber-500/35 bg-amber-50/90 dark:bg-amber-500/10 p-3.5 space-y-2.5 text-xs">
          <div className="flex items-start gap-2.5 text-amber-900 dark:text-amber-200">
            <Lock className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <div className="min-w-0">
              <div className="font-semibold">
                {pendingAutoSyncCount}{' '}
                {pendingAutoSyncCount === 1
                  ? 'documento PDF in attesa di sincronizzazione'
                  : 'documenti PDF in attesa di sincronizzazione'}
              </div>
              <p className="text-[11px] opacity-90 mt-0.5 leading-relaxed">
                {vaultAccountAutoUnlock
                  ? 'Conferma un’ultima volta la tua chiave per collegarla all’Account Google.'
                  : 'Sblocca il Vault per decifrare ed estrarre automaticamente cedolini, RAL e dati INPS.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenVaultUnlock}
            className="w-full min-h-[44px] rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-semibold inline-flex items-center justify-center gap-2 text-xs"
          >
            <Unlock className="w-4 h-4" />
            <span>{vaultAccountAutoUnlock ? 'Conferma chiave (1 volta)' : 'Sblocca Vault'}</span>
          </button>
        </div>
      )}

      {/* Feedback Notice */}
      {notice && (
        <div
          role={notice.tone === 'warn' ? 'alert' : 'status'}
          className={`rounded-2xl border px-3.5 py-2.5 text-xs flex items-center justify-between gap-2 ${
            notice.tone === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-200'
              : notice.tone === 'warn'
                ? 'bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-200'
                : 'bg-sky-50 dark:bg-sky-500/10 border-sky-200 dark:border-sky-500/30 text-sky-800 dark:text-sky-200'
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
          {/* 2x2 Hero KPI Bento */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-1">
              <div className="flex items-center justify-between gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="truncate font-medium">
                  {scopedYearKpis ? `Netto ${scopedYearKpis.year}` : 'Netto in Banca'}
                </span>
                <Euro className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              </div>
              <div className="text-xl font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums truncate">
                {heroNetTitle}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                {heroNetSubtitle}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-1">
              <div className="flex items-center justify-between gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="truncate font-medium">{heroSecondLabel}</span>
                {isTeacherPa ? (
                  <GraduationCap className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                ) : (
                  <Utensils className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                )}
              </div>
              <div className="text-xl font-mono font-bold text-amber-600 dark:text-amber-400 tabular-nums truncate">
                {heroSecondValue}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                {heroSecondSub}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-1">
              <div className="flex items-center justify-between gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="truncate font-medium">
                  {scopedYearKpis ? `RAL ${scopedYearKpis.year}` : 'Lordo Annuo (RAL)'}
                </span>
                <TrendingUp className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
              </div>
              <div className="text-xl font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums truncate">
                {heroRalValue}
              </div>
              <div className="text-[11px] text-sky-700 dark:text-sky-300 truncate tabular-nums">
                {heroRalSub}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-1">
              <div className="flex items-center justify-between gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="truncate font-medium">
                  {isTeacherPa ? 'TFS / TFR & Anni' : 'TFR & Anni'}
                </span>
                <PiggyBank className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400 shrink-0" />
              </div>
              <div className="text-xl font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums truncate">
                {heroTfrValue}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                {heroTfrSub}
              </div>
            </div>
          </div>

          {/* Pension Preview Card */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
                  Pensione stimata a {effectiveProfile.targetRetirementAge} anni (
                  {analytics.targetRetirementYear})
                </div>
                <div className="text-2xl font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                  {formatEur(analytics.targetProjection?.estimatedMonthlyPensionTotalNetEur, 0)}
                  <span className="text-xs font-sans font-normal text-slate-500 dark:text-slate-400">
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

            <div className="space-y-2.5 pt-1 border-t border-slate-100 dark:border-slate-800">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] tabular-nums">
                  <span className="text-slate-600 dark:text-slate-300 font-medium">
                    Anticipata ({analytics.earlyRetirementYear} · {analytics.earlyRetirementAge}a)
                  </span>
                  <span className="font-mono text-slate-700 dark:text-slate-200">
                    {analytics.totalContributiveYearsToday.toFixed(1).replace('.', ',')} /{' '}
                    {analytics.earlyRetirementRequiredYears.toFixed(1).replace('.', ',')} anni
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-500 dark:bg-emerald-400"
                    style={{ width: `${anticipataProgressPct}%` }}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] tabular-nums">
                  <span className="text-slate-600 dark:text-slate-300 font-medium">
                    Vecchiaia ({analytics.oldAgeRetirementYear} · {analytics.oldAgeRetirementAge}a)
                  </span>
                  <span className="font-mono text-slate-700 dark:text-slate-200">
                    tra {oldAgeRemainingYears} anni
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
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
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  {isTeacherPa ? 'Dettaglio Scuola & Ferie' : 'Saldo Ferie, Permessi & ROL'}
                </span>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  {analytics.latestLeaveBalances?.unit === 'giorni'
                    ? 'Saldo in giorni'
                    : analytics.latestLeaveBalances?.unit === 'ore'
                      ? 'Saldo in ore'
                      : 'Ultimo cedolino'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                {analytics.latestLeaveBalances?.ferieResiduo !== undefined && (
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 p-2.5">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">Ferie Res.</div>
                    <div className="font-mono font-bold text-sm text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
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
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 p-2.5">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">ROL Res.</div>
                    <div className="font-mono font-bold text-sm text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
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
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 p-2.5">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">Ex Fest.</div>
                    <div className="font-mono font-bold text-sm text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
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
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Documenti ufficiali PDF (Cifrati E2EE)</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                  Carica cedolini, CU, Estratto Conto INPS o Fondo Pensione: ogni dato si aggiorna
                  da solo.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-[11px]">
              <div
                className={`rounded-xl border px-2.5 py-2 flex items-center gap-1.5 ${
                  hasInpsDoc
                    ? 'bg-emerald-50/70 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-200'
                    : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400'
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
                    ? 'bg-emerald-50/70 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-200'
                    : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400'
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
                    ? 'bg-emerald-50/70 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-200'
                    : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400'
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
                  className="flex-1 min-h-[44px] px-4 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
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
                className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
              >
                <span>Apri Archivio</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Latest Payslips Shortcut (if any) */}
          {sortedFilteredPayslipSeries.length > 0 && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  Ultimi cedolini rilevati
                </span>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setActiveTab('archivio');
                    onChangeDataTab('cedolini');
                  }}
                  className="min-h-[36px] px-2 text-xs font-semibold text-brand-600 dark:text-brand-400 inline-flex items-center gap-1"
                >
                  <span>Vedi tutti</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {sortedFilteredPayslipSeries.slice(0, 3).map((m) => {
                  const fullEntry = payslips.find((p) => p.id === m.entryId);
                  return (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() => fullEntry && onInspectPayslip(fullEntry)}
                      className="w-full min-h-[60px] px-4 py-3 flex items-center justify-between gap-3 text-left active:bg-slate-50 dark:active:bg-slate-800/40"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {m.label}
                          {m.specialTag ? ` · ${m.specialTag}` : ''}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5 tabular-nums">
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
                        <ChevronRight className="w-4 h-4 text-slate-400" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 2: GRAFICI ==================== */}
      {activeTab === 'grafici' && (
        <div className="space-y-3.5">
          {/* 1. Crescita Netto */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Crescita del Netto
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {netGrowthMode === 'monthly'
                    ? 'Netto busta mese per mese'
                    : 'Netto annuo reale (cedolini + CU)'}
                </p>
              </div>
              <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 text-[11px] shrink-0">
                <button
                  type="button"
                  onClick={() => onChangeNetGrowthMode('monthly')}
                  className={`min-h-[34px] px-2.5 rounded-lg font-semibold ${
                    netGrowthMode === 'monthly'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Mensile
                </button>
                <button
                  type="button"
                  onClick={() => onChangeNetGrowthMode('annual')}
                  className={`min-h-[34px] px-2.5 rounded-lg font-semibold ${
                    netGrowthMode === 'annual'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Annuo
                </button>
              </div>
            </div>

            {netGrowthMode === 'monthly' && netGrowthAnalytics.hasSpecialMonthly && (
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-500 dark:text-slate-400">
                  Escludi 13ª / 14ª dal trend
                </span>
                <button
                  type="button"
                  onClick={onToggleNetTrendExcludeSpecial}
                  className={`min-h-[34px] px-3 rounded-xl border text-xs font-semibold ${
                    netTrendExcludeSpecial
                      ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-300 dark:border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {netTrendExcludeSpecial ? 'Solo mesi normali' : 'Tutti i mesi'}
                </button>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2 text-center pt-1">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-2">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">Inizio</div>
                <div className="font-mono font-bold text-xs text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                  {netGrowthMode === 'monthly'
                    ? formatEur(netGrowthAnalytics.firstMonthly?.netPayEur, 0)
                    : formatEur(netGrowthAnalytics.firstAnnual?.netAnnualEur, 0)}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-2">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">Attuale</div>
                <div className="font-mono font-bold text-xs text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                  {netGrowthMode === 'monthly'
                    ? formatEur(netGrowthAnalytics.lastMonthly?.netPayEur, 0)
                    : formatEur(netGrowthAnalytics.lastAnnual?.netAnnualEur, 0)}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-2">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">Crescita</div>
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
              <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                Carica almeno un cedolino o CU PDF per visualizzare il grafico.
              </div>
            )}
          </section>

          {/* 2. Andamento Mensile */}
          {filteredMonthlySeries.length > 0 && (
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Buste Paga Mensili
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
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
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Compensi Accessori Scuola
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  R.P.D. fissa, F.I.S., ore eccedenti e Carta Docente
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-2.5">
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">R.P.D. Mese</div>
                  <div className="font-mono font-bold text-sm text-teal-600 dark:text-teal-400 tabular-nums mt-0.5">
                    {formatEur(analytics.latestRpdFixedEur, 2)}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-2.5">
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    Accessori rilevati
                  </div>
                  <div className="font-mono font-bold text-sm text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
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
              <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Ticket &amp; Buoni Pasto
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Valore esentasse aggiuntivo in busta
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-2.5">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      Totale {ticketDisplayStats.targetYear}
                    </div>
                    <div className="font-mono font-bold text-sm text-amber-600 dark:text-amber-400 tabular-nums mt-0.5">
                      {formatEur(ticketDisplayStats.yearEur, 0)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-2.5">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">Media mese</div>
                    <div className="font-mono font-bold text-sm text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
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
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Crescita Annua (RAL vs Netto)
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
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
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Dove Vanno i Tuoi Soldi
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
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
                  className="min-h-[38px] max-w-[145px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-medium text-slate-800 dark:text-slate-100"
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
          <div className="grid grid-cols-3 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
            <button
              type="button"
              onClick={() => onChangeDataTab('cedolini')}
              className={`min-h-[40px] px-2 rounded-lg font-semibold whitespace-nowrap ${
                dataTab === 'cedolini'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Cedolini ({yearFilteredPayslipSeries.length})
            </button>
            <button
              type="button"
              onClick={() => onChangeDataTab('cu_docs')}
              className={`min-h-[40px] px-2 rounded-lg font-semibold whitespace-nowrap ${
                dataTab === 'cu_docs'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              CU &amp; INPS ({yearFilteredOfficialCareerDocs.length})
            </button>
            <button
              type="button"
              onClick={() => onChangeDataTab('ral')}
              className={`min-h-[40px] px-2 rounded-lg font-semibold whitespace-nowrap ${
                dataTab === 'ral'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Storico RAL ({yearFilteredAnnualSeries.length})
            </button>
          </div>

          {dataTab === 'cedolini' && (
            <>
              <div className="flex items-center justify-between gap-2">
                <SplitSortControl
                  value={payslipSort.key}
                  direction={payslipSort.dir}
                  options={payslipSortOptions}
                  onChangeKey={(k, dir) => onChangePayslipSort({ key: k, dir })}
                  onToggleDirection={() =>
                    onChangePayslipSort({
                      key: payslipSort.key,
                      dir: payslipSort.dir === 'asc' ? 'desc' : 'asc',
                    })
                  }
                  size="sm"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="min-h-[38px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Pulisci filtro
                  </button>
                )}
              </div>

              {matchedPayslips.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/70 dark:bg-slate-900/50 p-6 text-center space-y-3">
                  <FileText className="w-8 h-8 mx-auto text-slate-400" />
                  <div className="text-xs text-slate-600 dark:text-slate-400">
                    Nessun cedolino presente per questa selezione.
                  </div>
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={onTriggerOfficialUpload}
                      className="min-h-[44px] px-4 rounded-xl bg-brand-600 text-white text-xs font-semibold inline-flex items-center gap-2"
                    >
                      <FileUp className="w-4 h-4" />
                      <span>Carica Cedolini PDF</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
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
                            <span className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                              {m.label}
                            </span>
                            {m.specialTag && (
                              <span className="text-[11px] font-semibold text-violet-600 dark:text-violet-400 shrink-0">
                                · {m.specialTag}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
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
                              <div className="text-[10px] text-brand-600 dark:text-brand-400 font-medium">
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
                              className="w-11 h-11 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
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
                <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/70 dark:bg-slate-900/50 p-6 text-center space-y-3">
                  <Landmark className="w-8 h-8 mx-auto text-slate-400" />
                  <div className="text-xs text-slate-600 dark:text-slate-400">
                    Nessun documento CU, Estratto INPS o Fondo Pensione caricato.
                  </div>
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={onTriggerOfficialUpload}
                      className="min-h-[44px] px-4 rounded-xl bg-brand-600 text-white text-xs font-semibold inline-flex items-center gap-2"
                    >
                      <FileUp className="w-4 h-4" />
                      <span>Carica CU / INPS PDF</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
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
                            <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                              {resolveDocumentDisplayFileName(doc.title, doc.fileName, 'Documento')}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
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
                            className="w-11 h-11 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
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
                <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/70 dark:bg-slate-900/50 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  Nessuno storico RAL disponibile.
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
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
                              <span className="font-mono font-bold text-base text-slate-900 dark:text-slate-100 tabular-nums">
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
                            <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5 tabular-nums">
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
                              className="w-11 h-11 -mr-2 rounded-xl flex items-center justify-center text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 shrink-0"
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
                                className="min-h-[38px] px-3 rounded-xl bg-brand-600/10 dark:bg-brand-400/15 text-brand-700 dark:text-brand-300 text-xs font-semibold inline-flex items-center gap-1.5"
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
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Simulatore What-If Pensione
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Sposta gli slider per vedere la rendita reale a {effectiveProfile.targetRetirementAge} anni
                </p>
              </div>
              {hasWhatIfChanges && (
                <button
                  type="button"
                  onClick={onResetWhatIf}
                  className="min-h-[38px] px-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1 shrink-0"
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
                  <span className="text-slate-600 dark:text-slate-300 font-medium">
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
                  <span className="text-slate-600 dark:text-slate-300 font-medium">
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
                  <span className="text-slate-600 dark:text-slate-300 font-medium">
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
                  <span className="text-slate-600 dark:text-slate-300 font-medium">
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
              <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
                <button
                  type="button"
                  onClick={() =>
                    onChangeWhatIfTfrMode(isTeacherPa ? 'inps_tesoreria' : 'azienda')
                  }
                  className={`min-h-[40px] px-2 rounded-lg font-semibold ${
                    effectiveProfile.tfrDestination !== 'fondo_pensione'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {isTeacherPa ? 'TFS / INPS' : 'TFR Azienda'}
                </button>
                <button
                  type="button"
                  onClick={() => onChangeWhatIfTfrMode('fondo_pensione')}
                  className={`min-h-[40px] px-2 rounded-lg font-semibold ${
                    effectiveProfile.tfrDestination === 'fondo_pensione'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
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
                className="w-full min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <Check className="w-4 h-4" />
                <span>{savingWhatIf ? 'Salvataggio...' : 'Salva parametri nel profilo'}</span>
              </button>
            )}
          </section>

          {/* Projection Area Chart */}
          {analytics.projectionSeries.length > 0 && (
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Crescita Montante Fino a {effectiveProfile.targetRetirementAge} Anni
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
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
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Confronto Scenari Pensione
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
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
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                        {sc.label}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                        {sc.year} ({sc.age} anni) · Copertura {sc.replacementRatePct}%
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono font-bold text-sm text-indigo-600 dark:text-indigo-400 tabular-nums">
                        {formatEur(sc.monthlyTotalNetEur, 0)}/m
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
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

      {/* ==================== SHEET: CONTROLLI & NAVIGAZIONE RAPIDA ==================== */}
      {showControlSheet && (
        <SwipeableSheet
          portal
          mobileBreakpoint="md"
          onDismiss={() => setShowControlSheet(false)}
          backdropClassName="fixed inset-0 z-[80] md:hidden flex items-end bg-slate-950/60 backdrop-blur-xs animate-sheet-backdrop-in"
          sheetClassName="w-full max-h-[min(85vh,100%)] overflow-y-auto bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 rounded-t-3xl p-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-4 shadow-2xl animate-sheet-slide-up"
          ariaLabel="Filtri e azioni lavoro"
        >
          <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto" />
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Filtri &amp; Azioni Rapide
            </h3>
            <button
              type="button"
              onClick={() => setShowControlSheet(false)}
              className="w-11 h-11 -mr-2 rounded-xl flex items-center justify-center text-slate-400"
              aria-label="Chiudi"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {availableWorkYears.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Filtra Anno
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onSelectWorkYear('all');
                    setShowControlSheet(false);
                  }}
                  className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold ${
                    selectedWorkYear === 'all'
                      ? 'bg-brand-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Tutti gli anni
                </button>
                {availableWorkYears.map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => {
                      onSelectWorkYear(yr);
                      setShowControlSheet(false);
                    }}
                    className={`min-h-[40px] px-3 rounded-xl text-xs font-mono font-semibold ${
                      selectedWorkYear === yr
                        ? 'bg-brand-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {yr}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            {!readOnly && (
              <button
                type="button"
                onClick={() => {
                  setShowControlSheet(false);
                  onTriggerOfficialUpload();
                }}
                className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-semibold text-brand-700 dark:text-brand-300 bg-brand-50 dark:bg-brand-500/15"
              >
                <FileUp className="w-4 h-4 shrink-0" />
                <span>Carica PDF (Cedolini / CU / INPS)</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setShowControlSheet(false);
                onOpenGlossary();
              }}
              className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <BookOpen className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>Guida Facile Voci Busta Paga</span>
            </button>
            {!readOnly && (
              <button
                type="button"
                onClick={() => {
                  setShowControlSheet(false);
                  onOpenProfileSettings();
                }}
                className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <SlidersHorizontal className="w-4 h-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                <span>Impostazioni Profilo &amp; Pensione</span>
              </button>
            )}
            {onOpenDocuments && (
              <button
                type="button"
                onClick={() => {
                  setShowControlSheet(false);
                  onOpenDocuments();
                }}
                className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ArrowUpRight className="w-4 h-4 shrink-0 text-slate-500" />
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
          backdropClassName="fixed inset-0 z-[80] md:hidden flex items-end bg-slate-950/60 backdrop-blur-xs animate-sheet-backdrop-in"
          sheetClassName="w-full max-h-[min(85vh,100%)] overflow-y-auto bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 rounded-t-3xl p-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-2 shadow-2xl animate-sheet-slide-up"
          ariaLabel="Azioni cedolino"
        >
          <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto" />
          <div className="px-2 pb-2.5 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                {actionPayslip.month}/{actionPayslip.year}
                {actionPayslip.specialTag ? ` · ${actionPayslip.specialTag}` : ''}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {actionPayslip.company || savedProfile.companyName || 'Cedolino'} · Netto{' '}
                <strong className="text-emerald-600 dark:text-emerald-400">
                  {formatEur(actionPayslip.netPayEur, 2)}
                </strong>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActionPayslip(null)}
              className="w-10 h-10 -mr-1 rounded-xl flex items-center justify-center text-slate-400"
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
            className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-semibold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-500/15"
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
                className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-semibold text-brand-700 dark:text-brand-300 hover:bg-slate-100 dark:hover:bg-slate-800"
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
              className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Pencil className="w-4 h-4 shrink-0 text-slate-500" />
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
              className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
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
          backdropClassName="fixed inset-0 z-[80] md:hidden flex items-end bg-slate-950/60 backdrop-blur-xs animate-sheet-backdrop-in"
          sheetClassName="w-full max-h-[min(85vh,100%)] overflow-y-auto bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 rounded-t-3xl p-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-2 shadow-2xl animate-sheet-slide-up"
          ariaLabel="Azioni documento carriera"
        >
          <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto" />
          <div className="px-2 pb-2.5 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                {resolveDocumentDisplayFileName(
                  actionOfficialDoc.title,
                  actionOfficialDoc.fileName,
                  'Documento'
                )}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {formatOfficialDocKindShort(getOfficialCareerDocKind(actionOfficialDoc))}
                {actionOfficialDoc.issueDate ? ` · ${actionOfficialDoc.issueDate}` : ''}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActionOfficialDoc(null)}
              className="w-10 h-10 -mr-1 rounded-xl flex items-center justify-center text-slate-400"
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
              className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-semibold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-500/15"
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
                className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-semibold text-brand-700 dark:text-brand-300 hover:bg-slate-100 dark:hover:bg-slate-800"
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
              className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ArrowUpRight className="w-4 h-4 shrink-0 text-slate-500" />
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
              className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
            >
              <Trash2 className="w-4 h-4 shrink-0" />
              <span>Elimina documento</span>
            </button>
          )}
        </SwipeableSheet>
      )}

      {/* ==================== BOTTOM THUMB-DOCK (PORTALED) ==================== */}
      {typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={portalRef}
            className={`md:hidden fixed inset-x-0 ${
              drawerOpen
                ? 'top-0 h-[100dvh] z-[75] flex flex-col justify-end overflow-hidden bg-slate-950/50 backdrop-blur-[2px]'
                : 'bottom-0 z-[70] pointer-events-none'
            }`}
            onClick={(e) => {
              if (drawerOpen && e.target === e.currentTarget) {
                closeSearchDrawer();
              }
            }}
          >
            <div
              className={`w-full pointer-events-auto bg-white/95 dark:bg-slate-950/95 backdrop-blur-xl border-t border-slate-200 dark:border-slate-800 shadow-[0_-10px_30px_-12px_rgba(15,23,42,0.22)] ${
                drawerOpen ? 'rounded-t-3xl flex flex-col max-h-full overflow-hidden' : ''
              }`}
              style={
                drawerOpen && dragOffsetY > 0
                  ? {
                      transform: `translateY(${dragOffsetY}px)`,
                      transition: isDragging ? 'none' : 'transform 200ms ease-out',
                    }
                  : undefined
              }
              onTouchStart={drawerOpen ? handleDrawerTouchStart : undefined}
              onTouchMove={drawerOpen ? handleDrawerTouchMove : undefined}
              onTouchEnd={drawerOpen ? handleDrawerTouchEnd : undefined}
              onTouchCancel={drawerOpen ? handleDrawerTouchEnd : undefined}
            >
              {drawerOpen && (
                <>
                  <div
                    data-dock-handle="true"
                    className="pt-2.5 pb-1 flex flex-col items-center gap-1.5 shrink-0"
                  >
                    <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
                  </div>

                  <div
                    ref={resultsScrollRef}
                    className="flex-1 min-h-0 overflow-y-auto px-3 pb-2 space-y-2.5"
                  >
                    {matchedPayslips.length === 0 && matchedOfficialDocs.length === 0 ? (
                      <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                        Nessun cedolino o documento trovato per &quot;{searchQuery}&quot;.
                      </div>
                    ) : (
                      <>
                        {matchedPayslips.length > 0 && (
                          <div className="space-y-1">
                            <div className="px-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                              Cedolini ({matchedPayslips.length})
                            </div>
                            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
                              {matchedPayslips.slice(0, 8).map((m) => {
                                const entry = payslips.find((p) => p.id === m.entryId);
                                return (
                                  <button
                                    key={m.key}
                                    type="button"
                                    onClick={() => entry && handleJumpToPayslip(entry)}
                                    className="w-full min-h-[52px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left active:bg-slate-50 dark:active:bg-slate-800/60"
                                  >
                                    <div className="min-w-0">
                                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                                        {m.label}
                                        {m.specialTag ? ` · ${m.specialTag}` : ''}
                                      </div>
                                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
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
                          <div className="space-y-1">
                            <div className="px-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                              CU, INPS &amp; Fondo ({matchedOfficialDocs.length})
                            </div>
                            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
                              {matchedOfficialDocs.slice(0, 6).map((d) => (
                                <button
                                  key={d.id}
                                  type="button"
                                  onClick={() => handleJumpToDoc(d)}
                                  className="w-full min-h-[52px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left active:bg-slate-50 dark:active:bg-slate-800/60"
                                >
                                  <div className="min-w-0">
                                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                                      {resolveDocumentDisplayFileName(
                                        d.title,
                                        d.fileName,
                                        'Documento'
                                      )}
                                    </div>
                                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                      {formatOfficialDocKindShort(getOfficialCareerDocKind(d))}
                                    </div>
                                  </div>
                                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </>
              )}

              <form
                ref={idleFormRef}
                onSubmit={(e) => {
                  e.preventDefault();
                  inputRef.current?.blur();
                }}
                onTouchStart={!drawerOpen ? handleIdleTouchStart : undefined}
                onTouchEnd={!drawerOpen ? handleIdleTouchEnd : undefined}
                onClick={!drawerOpen ? handleIdleClick : undefined}
                className="flex items-center gap-2 px-3 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] shrink-0"
              >
                <div className="flex-1 min-w-0 min-h-[44px] flex items-center gap-2 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3">
                  <Search className="w-4 h-4 text-slate-400 shrink-0" />
                  <input
                    ref={inputRef}
                    type="search"
                    enterKeyHint="search"
                    value={searchQuery}
                    onFocus={() => !drawerOpen && openSearchDrawer(false)}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cerca cedolini, CU o INPS..."
                    className="flex-1 min-w-0 bg-transparent text-[15px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Cancella ricerca"
                      className="w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    if (drawerOpen) closeSearchDrawer();
                    setShowControlSheet(true);
                  }}
                  aria-label="Filtri e azioni lavoro"
                  className="relative w-11 h-11 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 active:scale-95 transition-transform"
                >
                  <SlidersHorizontal className="w-4 h-4" />
                  {selectedWorkYear !== 'all' && (
                    <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-brand-600 dark:bg-brand-400" />
                  )}
                </button>

                {drawerOpen ? (
                  <button
                    type="button"
                    onClick={closeSearchDrawer}
                    aria-label="Chiudi ricerca"
                    className="h-11 px-3.5 rounded-2xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 text-xs font-semibold shrink-0"
                  >
                    Chiudi
                  </button>
                ) : !readOnly ? (
                  <button
                    type="button"
                    disabled={uploadingOfficialDocs}
                    onClick={() => {
                      triggerHaptic('selection');
                      onTriggerOfficialUpload();
                    }}
                    aria-label="Carica PDF"
                    className="h-11 px-3.5 rounded-2xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 active:scale-95 transition-transform disabled:opacity-60"
                  >
                    {uploadingOfficialDocs ? (
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    ) : (
                      <FileUp className="w-4 h-4 shrink-0" />
                    )}
                    <span>Carica PDF</span>
                  </button>
                ) : null}
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
