import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardPaste,
  Clock,
  Copy,
  Flame,
  Info,
  LayoutGrid,
  List,
  Minus,
  Pencil,
  Plus,
  Power,
  Settings,
  Snowflake,
  Trash2,
  Trophy,
  Wind,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ClimateAutopilotConfig,
  ClimateMode,
  ClimateRoomTempMap,
  ClimateScheduleKind,
  ClimateSession,
  ClimateTimeSlot,
  EnergyReading,
  HOME_ROOMS,
  HomeSystemConfig,
  NavSection,
  RoomId,
} from '../types/home';
import { AccessUnlockBanner } from './AccessUnlockBanner';
import { ClimateAutopilotCard, ClimateAutopilotInput } from './ClimateAutopilotCard';
import {
  ClimateDayTimeline24h,
  ClimateRoomTempsEditor,
  ClimateRoomTempsTable,
  RoomTempGroupsSummary,
} from './ClimateRoomTempsEditor';
import { SwipeableSheet } from './SwipeableSheet';
import { getLocalTodayIso } from '../utils/climateAutopilot';
import {
  clampClimateTemp,
  computeLiveClimateStatus,
  computePresenceScheduleSummaryTemp,
  DEFAULT_PRESENCE_ROOMS,
  DEFAULT_PRESENCE_SLOTS,
  formatDurationCompact,
  formatRoomTempGroupsCompact,
  formatSlotsCompact,
  formatSlotsSummary,
  formatTimeSlotString,
  getAbsenceDurationHours,
  getDayComboKey,
  getDayEffectiveSlots,
  getDefaultRoomTempProfiles,
  getSessionRoomTempMaps,
  getSessionTimeSlots,
  getTotalSlotsDurationHours,
  isAbsenceOnlySlots,
  isAllDaySlots,
  isPresenceScheduleDate,
  isPresenceScheduleSession,
  isVmcMaxForDate,
  normalizeTimeSlots,
  sanitizeRoomTempMap,
} from '../utils/climateTime';
import {
  formatReadingDate,
  getDaysInMonth,
  MONTHS_IT,
  MONTHS_SHORT_IT,
  summarizeReadings,
} from '../utils/edistribuzioneCsv';
import { getAppSettings, subscribeAppSettings, updateAppSettings } from '../utils/appSettings';
import { triggerHaptic } from '../utils/haptics';
import { scheduleResetLockedMobileViewportScroll } from '../utils/mobileKeyboardScroll';

const ROOM_LABELS: Record<RoomId, string> = {
  salone: 'Salone',
  roberta: 'Roberta',
  bagno1: 'Bagno 1',
  matrimoniale: 'Matrimoniale',
  bagno2: 'Bagno 2',
  maurizio: 'Maurizio',
};

type MobileEnergySection = 'principali' | 'mappa' | 'classifica' | 'accensioni' | 'mese';
type MobileEnergyLayoutMode = 'grid' | 'list';

function getDefaultModeForIso(iso: string): ClimateMode {
  const month = Number(iso.split('-')[1]);
  return month >= 5 && month <= 9 ? 'raffrescamento' : 'riscaldamento';
}

function getMobileHeatSurface(kwh: number | undefined): string {
  if (kwh === undefined) {
    return 'bg-slate-100/80 dark:bg-spesa-canvas/65 text-slate-400 dark:text-stone-500';
  }
  if (kwh < 5) {
    return 'bg-emerald-500/15 dark:bg-emerald-500/22 text-emerald-900 dark:text-emerald-200';
  }
  if (kwh < 12) {
    return 'bg-sky-500/15 dark:bg-sky-500/25 text-sky-900 dark:text-sky-200';
  }
  if (kwh < 20) {
    return 'bg-amber-500/20 dark:bg-amber-500/30 text-amber-900 dark:text-amber-200';
  }
  return 'bg-rose-500/20 dark:bg-rose-500/35 text-rose-900 dark:text-rose-200';
}

const formatTargetTemp = (temp: number, compact = false) =>
  temp > 0
    ? compact
      ? `${temp.toFixed(0)}°C`
      : `${temp.toFixed(1)} °C`
    : compact
      ? '?°C'
      : '? °C';

const CARD_SURFACE_NEUTRAL =
  'border-slate-200/95 dark:border-spesa-border-strong/85 bg-white dark:bg-spesa-card/95 shadow-[0_4px_12px_-3px_rgba(15,23,42,0.09),0_1px_3px_0_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.92)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.52),0_1px_3px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.09)]';

const CARD_SURFACE_EMERALD =
  'border-emerald-400/75 dark:border-emerald-400/45 bg-gradient-to-b from-emerald-50/90 to-emerald-100/45 dark:from-emerald-950/40 dark:to-emerald-900/45 shadow-[0_5px_14px_-3px_rgba(16,185,129,0.14),0_1px_3px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(167,243,208,0.14)]';

const CARD_SURFACE_SKY =
  'border-sky-400/75 dark:border-sky-400/45 bg-gradient-to-b from-sky-50/90 to-sky-100/45 dark:from-sky-950/40 dark:to-sky-900/45 shadow-[0_5px_14px_-3px_rgba(14,165,233,0.15),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(125,211,252,0.14)]';

const EnergyMetricArt = React.memo(function EnergyMetricArt({
  kind,
  className = 'w-11 h-11',
}: {
  kind: 'total' | 'realistic' | 'off' | 'best';
  className?: string;
}) {
  const renderArt = () => {
    switch (kind) {
      case 'total':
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

      case 'realistic':
        return (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#d1fae5" stroke="#047857" strokeWidth="1.3" />
            <path
              d="M14.2 21.5 L18.2 25.2 L26.2 15.8"
              fill="none"
              stroke="#047857"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        );

      case 'off':
        return (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#f1f5f9" stroke="#64748b" strokeWidth="1.3" />
            <path
              d="M15.4 15.2 A6.8 6.8 0 1 0 24.6 15.2"
              fill="none"
              stroke="#475569"
              strokeWidth="2.3"
              strokeLinecap="round"
            />
            <line
              x1="20"
              y1="11.8"
              x2="20"
              y2="19.5"
              stroke="#475569"
              strokeWidth="2.3"
              strokeLinecap="round"
            />
          </>
        );

      case 'best':
      default:
        return (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#fef3c7" stroke="#d97706" strokeWidth="1.3" />
            <path
              d="M15.2 13.5 H24.8 V18.8 C24.8 21.6 22.6 23.8 20 23.8 C17.4 23.8 15.2 21.6 15.2 18.8 Z"
              fill="#fbbf24"
              stroke="#b45309"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path d="M15.2 15 H12.8 C12.4 17.5 13.6 19.2 15.2 19.4" fill="none" stroke="#b45309" strokeWidth="1.3" strokeLinecap="round" />
            <path d="M24.8 15 H27.2 C27.6 17.5 26.4 19.2 24.8 19.4" fill="none" stroke="#b45309" strokeWidth="1.3" strokeLinecap="round" />
            <line x1="20" y1="23.8" x2="20" y2="27.2" stroke="#b45309" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="16.2" y1="27.5" x2="23.8" y2="27.5" stroke="#b45309" strokeWidth="2" strokeLinecap="round" />
          </>
        );
    }
  };

  return (
    <svg
      viewBox="0 0 40 40"
      aria-hidden="true"
      className={`${className} shrink-0 select-none pointer-events-none`}
    >
      {renderArt()}
    </svg>
  );
});

export interface EnergyDatabaseMobileViewProps {
  readings: EnergyReading[];
  climateLogs: ClimateSession[];
  vmcDaysMap?: Map<string, boolean>;
  climateAutopilot?: ClimateAutopilotConfig | null;
  homeConfig?: HomeSystemConfig;
  selectedYear: number;
  onSelectYear: (year: number) => void;
  availableYears: number[];
  loading: boolean;
  readOnly?: boolean;
  isGmailConnected?: boolean;
  onSignIn?: () => void;
  onConnectGmail?: () => void;
  onActivateAutopilot?: (input: ClimateAutopilotInput) => Promise<void>;
  onTurnOffAutopilot?: (removeTodayAutoSession: boolean) => Promise<void>;
  onAddClimateLog: (session: Omit<ClimateSession, 'id' | 'ownerId'>) => Promise<void>;
  onUpdateClimateLog: (
    id: string,
    session: Omit<ClimateSession, 'id' | 'ownerId'>
  ) => Promise<void>;
  onDeleteClimateLog: (id: string) => Promise<void>;
  onToggleVmcDays?: (dates: string[], enabled: boolean) => Promise<void>;
  onNavigate: (section: NavSection) => void;
}

export function EnergyDatabaseMobileView({
  readings,
  climateLogs,
  vmcDaysMap,
  climateAutopilot = null,
  homeConfig,
  selectedYear,
  onSelectYear,
  availableYears,
  loading,
  readOnly = false,
  isGmailConnected = false,
  onSignIn,
  onConnectGmail,
  onActivateAutopilot,
  onTurnOffAutopilot,
  onAddClimateLog,
  onUpdateClimateLog,
  onDeleteClimateLog,
  onToggleVmcDays,
  onNavigate,
}: EnergyDatabaseMobileViewProps) {
  const now = new Date();
  const defaultMonth = selectedYear === now.getFullYear() ? now.getMonth() : 0;

  const [activeSection, setActiveSection] = useState<MobileEnergySection>('principali');
  const [selectedMonth, setSelectedMonth] = useState<number>(defaultMonth);
  const [mapViewMode, setMapViewMode] = useState<'grid' | 'bars'>('grid');
  const [fixedYAxisMax, setFixedYAxisMax] = useState<boolean>(false);
  const [showFasciaInfo, setShowFasciaInfo] = useState<boolean>(false);
  const [rankingFilter, setRankingFilter] = useState<'all' | ClimateMode>('all');
  const [highlightedComboKeys, setHighlightedComboKeys] = useState<string[]>([]);

  const [layoutMode, setLayoutMode] = useState<MobileEnergyLayoutMode>(
    () => getAppSettings().energyMobileLayout
  );
  const layoutModeRef = useRef(layoutMode);
  layoutModeRef.current = layoutMode;

  const [showAutopilot, setShowAutopilot] = useState<boolean>(
    () => getAppSettings().energyMobileShowAutopilot
  );
  const showAutopilotRef = useRef(showAutopilot);
  showAutopilotRef.current = showAutopilot;

  const [showKpis, setShowKpis] = useState<boolean>(
    () => getAppSettings().energyMobileShowKpis
  );
  const showKpisRef = useRef(showKpis);
  showKpisRef.current = showKpis;

  const [showMapLegend, setShowMapLegend] = useState<boolean>(
    () => getAppSettings().energyMobileShowLegend
  );
  const showMapLegendRef = useRef(showMapLegend);
  showMapLegendRef.current = showMapLegend;

  useEffect(() => {
    return subscribeAppSettings((nextSettings) => {
      if (nextSettings.energyMobileLayout !== layoutModeRef.current) {
        setLayoutMode(nextSettings.energyMobileLayout);
      }
      if (nextSettings.energyMobileShowKpis !== showKpisRef.current) {
        setShowKpis(nextSettings.energyMobileShowKpis);
      }
      if (nextSettings.energyMobileShowAutopilot !== showAutopilotRef.current) {
        setShowAutopilot(nextSettings.energyMobileShowAutopilot);
      }
      if (nextSettings.energyMobileShowLegend !== showMapLegendRef.current) {
        setShowMapLegend(nextSettings.energyMobileShowLegend);
      }
    });
  }, []);

  const [activeSheet, setActiveSheet] = useState<'section' | 'year' | 'settings' | null>(null);
  const [selectedDayIso, setSelectedDayIso] = useState<string | null>(null);
  const [liveTick, setLiveTick] = useState<number>(() => Date.now());

  // Inline session form state inside Day Sheet
  const [showInlineForm, setShowInlineForm] = useState(false);
  const [editingLogId, setEditingLogId] = useState<string | null>(null);
  const [pendingDeleteLog, setPendingDeleteLog] = useState<ClimateSession | null>(null);
  const [deletingLog, setDeletingLog] = useState(false);
  const [togglingVmc, setTogglingVmc] = useState(false);

  const [copiedSession, setCopiedSession] = useState<{
    mode: ClimateMode;
    timeSlots: ClimateTimeSlot[];
    vmcMax: boolean;
    targetTemp: number;
    rooms: RoomId[];
    scheduleKind?: ClimateScheduleKind;
    presenceRoomTemps?: ClimateRoomTempMap;
    absenceRoomTemps?: ClimateRoomTempMap;
    notes?: string;
    sourceDate: string;
  } | null>(null);
  const [clipboardNotice, setClipboardNotice] = useState<string | null>(null);
  const [clipboardIsError, setClipboardIsError] = useState(false);

  const [inlineMode, setInlineMode] = useState<ClimateMode>('riscaldamento');
  const [inlineTimeSlots, setInlineTimeSlots] = useState<ClimateTimeSlot[]>([
    { startTime: '09:00', endTime: '20:00' },
  ]);
  const [inlineVmcMax, setInlineVmcMax] = useState<boolean>(false);
  const [inlineTargetTemp, setInlineTargetTemp] = useState('21.0');
  const [inlineRooms, setInlineRooms] = useState<RoomId[]>([
    'salone',
    'roberta',
    'matrimoniale',
    'maurizio',
  ]);
  const [inlinePresenceRoomTemps, setInlinePresenceRoomTemps] = useState<ClimateRoomTempMap>(
    () => getDefaultRoomTempProfiles('riscaldamento').presenceRoomTemps
  );
  const [inlineAbsenceRoomTemps, setInlineAbsenceRoomTemps] = useState<ClimateRoomTempMap>(
    () => getDefaultRoomTempProfiles('riscaldamento').absenceRoomTemps
  );
  const [inlineNotes, setInlineNotes] = useState('');
  const [inlineSaving, setInlineSaving] = useState(false);

  const editingInlineLog = editingLogId
    ? climateLogs.find((l) => l.id === editingLogId) || null
    : null;
  const isInlinePresenceMode = editingInlineLog
    ? isPresenceScheduleSession(editingInlineLog)
    : Boolean(selectedDayIso && isPresenceScheduleDate(selectedDayIso));

  // Android back button integration for sheets
  const sheetHistoryPushedRef = useRef(false);
  useEffect(() => {
    const isAnyOverlayOpen = Boolean(selectedDayIso || activeSheet || pendingDeleteLog);
    if (!isAnyOverlayOpen) {
      if (sheetHistoryPushedRef.current) {
        sheetHistoryPushedRef.current = false;
        window.history.back();
      }
      return;
    }

    if (!sheetHistoryPushedRef.current) {
      sheetHistoryPushedRef.current = true;
      window.history.pushState({ myhomeConsumiSheet: true }, '');
    }

    const handlePopState = () => {
      if (!sheetHistoryPushedRef.current) return;
      sheetHistoryPushedRef.current = false;
      if (pendingDeleteLog) {
        setPendingDeleteLog(null);
      } else if (selectedDayIso) {
        setSelectedDayIso(null);
        setShowInlineForm(false);
        setEditingLogId(null);
      } else {
        setActiveSheet(null);
      }
      scheduleResetLockedMobileViewportScroll();
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [selectedDayIso, activeSheet, pendingDeleteLog]);

  useEffect(() => {
    const id = window.setInterval(() => setLiveTick(Date.now()), 60000);
    return () => window.clearInterval(id);
  }, []);

  const changeLayoutMode = (next: MobileEnergyLayoutMode) => {
    triggerHaptic('light');
    setLayoutMode(next);
    if (getAppSettings().energyMobileLayout !== next) {
      updateAppSettings({ energyMobileLayout: next });
    }
  };

  const toggleShowKpis = () => {
    triggerHaptic('light');
    const next = !showKpisRef.current;
    setShowKpis(next);
    if (getAppSettings().energyMobileShowKpis !== next) {
      updateAppSettings({ energyMobileShowKpis: next });
    }
  };

  const toggleShowAutopilot = () => {
    triggerHaptic('light');
    const next = !showAutopilotRef.current;
    setShowAutopilot(next);
    if (getAppSettings().energyMobileShowAutopilot !== next) {
      updateAppSettings({ energyMobileShowAutopilot: next });
    }
  };

  const toggleShowMapLegend = () => {
    triggerHaptic('light');
    const next = !showMapLegendRef.current;
    setShowMapLegend(next);
    if (getAppSettings().energyMobileShowLegend !== next) {
      updateAppSettings({ energyMobileShowLegend: next });
    }
  };

  const liveStatus = useMemo(
    () => computeLiveClimateStatus(climateLogs, homeConfig, new Date(liveTick)),
    [climateLogs, homeConfig, liveTick]
  );

  const todayIso = getLocalTodayIso();
  const todaySessions = useMemo(
    () => climateLogs.filter((l) => l.date === todayIso),
    [climateLogs, todayIso]
  );
  const todayVmcMax = useMemo(
    () => isVmcMaxForDate(todayIso, vmcDaysMap, todaySessions),
    [todayIso, vmcDaysMap, todaySessions]
  );

  const readingsByDate = useMemo(() => {
    const map = new Map<string, EnergyReading>();
    for (const r of readings) {
      map.set(r.date, r);
    }
    return map;
  }, [readings]);

  const climateByDate = useMemo(() => {
    const map = new Map<string, ClimateSession[]>();
    for (const log of climateLogs) {
      const prev = map.get(log.date) || [];
      prev.push(log);
      map.set(log.date, prev);
    }
    return map;
  }, [climateLogs]);

  const phaseByDate = useMemo(() => {
    const map = new Map<string, 'prima_accensione' | 'assestamento' | 'a_regime'>();
    const shiftIso = (iso: string, deltaDays: number) => {
      const [y, m, d] = iso.split('-').map(Number);
      const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
      return dt.toISOString().slice(0, 10);
    };
    for (const [iso, logs] of climateByDate.entries()) {
      const mode = logs[0]?.mode;
      if (!mode) continue;
      const prev1 = climateByDate.get(shiftIso(iso, -1))?.some((l) => l.mode === mode);
      const prev2 = climateByDate.get(shiftIso(iso, -2))?.some((l) => l.mode === mode);
      if (!prev1) {
        map.set(iso, 'prima_accensione');
      } else if (!prev2) {
        map.set(iso, 'assestamento');
      } else {
        map.set(iso, 'a_regime');
      }
    }
    return map;
  }, [climateByDate]);

  const yearReadings = useMemo(
    () => readings.filter((r) => r.date.startsWith(`${selectedYear}-`)),
    [readings, selectedYear]
  );

  const yearSummaries = useMemo(() => {
    return availableYears.map((yr) => {
      const yrList = readings.filter((r) => r.date.startsWith(`${yr}-`));
      const summary = summarizeReadings(yrList);
      return {
        year: yr,
        days: yrList.length,
        totalKwh: summary.totalKwh,
        totalCost: summary.totalCost,
      };
    });
  }, [availableYears, readings]);

  const annualTotalKwh = useMemo(
    () => yearReadings.reduce((acc, r) => acc + r.totalKwh, 0),
    [yearReadings]
  );

  const annualTotalCost = useMemo(
    () => yearReadings.reduce((acc, r) => acc + r.estimatedCostEur, 0),
    [yearReadings]
  );

  const annualRealisticStats = useMemo(() => {
    let kwh = 0;
    let count = 0;
    for (const r of yearReadings) {
      const phase = phaseByDate.get(r.date);
      if (phase === 'prima_accensione' || phase === 'assestamento') continue;
      kwh += r.totalKwh;
      count += 1;
    }
    return { kwh, count, avg: count > 0 ? kwh / count : null };
  }, [yearReadings, phaseByDate]);

  const monthlyTotals = useMemo(() => {
    const offTotals = new Array<number>(12).fill(0);
    const offCounts = new Array<number>(12).fill(0);
    const onRealTotals = new Array<number>(12).fill(0);
    const onRealCounts = new Array<number>(12).fill(0);
    const onTotTotals = new Array<number>(12).fill(0);
    const onTotCounts = new Array<number>(12).fill(0);
    const transientCounts = new Array<number>(12).fill(0);

    for (const r of yearReadings) {
      const mIdx = Number(r.date.slice(5, 7)) - 1;
      if (mIdx >= 0 && mIdx < 12) {
        const phase = phaseByDate.get(r.date);
        if (!phase) {
          offTotals[mIdx] += r.totalKwh;
          offCounts[mIdx] += 1;
        } else {
          onTotTotals[mIdx] += r.totalKwh;
          onTotCounts[mIdx] += 1;
          if (phase === 'a_regime') {
            onRealTotals[mIdx] += r.totalKwh;
            onRealCounts[mIdx] += 1;
          } else {
            transientCounts[mIdx] += 1;
          }
        }
      }
    }

    return offTotals.map((_, idx) => ({
      offKwh: offTotals[idx],
      offCount: offCounts[idx],
      onRealKwh: onRealTotals[idx],
      onRealCount: onRealCounts[idx],
      onTotKwh: onTotTotals[idx],
      onTotCount: onTotCounts[idx],
      transientCount: transientCounts[idx],
    }));
  }, [yearReadings, phaseByDate]);

  const offDaySummary = useMemo(() => {
    let allKwh = 0;
    let allCost = 0;
    let allCount = 0;
    let cleanKwh = 0;
    let cleanCost = 0;
    let cleanCount = 0;
    let vmcKwh = 0;
    let vmcCost = 0;
    let vmcCount = 0;

    for (const r of yearReadings) {
      if (climateByDate.has(r.date)) continue;
      allKwh += r.totalKwh;
      allCost += r.estimatedCostEur;
      allCount += 1;

      if (isVmcMaxForDate(r.date, vmcDaysMap)) {
        vmcKwh += r.totalKwh;
        vmcCost += r.estimatedCostEur;
        vmcCount += 1;
      } else {
        cleanKwh += r.totalKwh;
        cleanCost += r.estimatedCostEur;
        cleanCount += 1;
      }
    }

    return {
      allCount,
      allAvgKwh: allCount > 0 ? allKwh / allCount : null,
      allAvgCostEur: allCount > 0 ? allCost / allCount : null,
      cleanCount,
      cleanAvgKwh: cleanCount > 0 ? cleanKwh / cleanCount : null,
      cleanAvgCostEur: cleanCount > 0 ? cleanCost / cleanCount : null,
      vmcCount,
      vmcAvgKwh: vmcCount > 0 ? vmcKwh / vmcCount : null,
      vmcAvgCostEur: vmcCount > 0 ? vmcCost / vmcCount : null,
    };
  }, [yearReadings, climateByDate, vmcDaysMap]);

  const combinationRanking = useMemo(() => {
    interface ComboBucket {
      key: string;
      mode: ClimateMode;
      slots: ClimateTimeSlot[];
      isAllDay: boolean;
      isPresenceSchedule: boolean;
      targetTemp: number;
      rooms: RoomId[];
      presenceRoomTemps?: ClimateRoomTempMap;
      absenceRoomTemps?: ClimateRoomTempMap;
      totalKwh: number;
      totalCostEur: number;
      daysCount: number;
      realisticTotalKwh: number;
      realisticTotalCostEur: number;
      realisticDaysCount: number;
      months: Set<string>;
      sampleDate: string;
    }

    const buckets = new Map<string, ComboBucket>();

    for (const [date, dayLogs] of climateByDate.entries()) {
      if (!date.startsWith(`${selectedYear}-`) || dayLogs.length === 0) continue;
      const primary = dayLogs[0];
      if (rankingFilter !== 'all' && primary.mode !== rankingFilter) continue;
      const reading = readingsByDate.get(date);
      if (!reading) continue;

      const sortedRooms = Array.from(new Set(dayLogs.flatMap((l) => l.rooms))).sort();
      const slots = getDayEffectiveSlots(dayLogs);
      const key = getDayComboKey(dayLogs);
      const allDay = isAllDaySlots(slots);
      const isPresence = dayLogs.some((l) => isPresenceScheduleSession(l));
      const presenceSource = dayLogs.find((l) => isPresenceScheduleSession(l)) || primary;
      const roomMaps = isPresence
        ? getSessionRoomTempMaps({ ...presenceSource, rooms: sortedRooms })
        : null;
      const mIdx = Number(date.slice(5, 7)) - 1;
      const mLabel = MONTHS_SHORT_IT[mIdx] || '';
      const phase = phaseByDate.get(date);
      const isRealistic = phase === 'a_regime';

      const existing = buckets.get(key);
      if (existing) {
        existing.totalKwh += reading.totalKwh;
        existing.totalCostEur += reading.estimatedCostEur;
        existing.daysCount += 1;
        if (isRealistic) {
          existing.realisticTotalKwh += reading.totalKwh;
          existing.realisticTotalCostEur += reading.estimatedCostEur;
          existing.realisticDaysCount += 1;
        }
        if (mLabel) existing.months.add(mLabel);
        if (date > existing.sampleDate) existing.sampleDate = date;
      } else {
        buckets.set(key, {
          key,
          mode: primary.mode,
          slots,
          isAllDay: allDay,
          isPresenceSchedule: isPresence,
          targetTemp: primary.targetTemp,
          rooms: sortedRooms,
          presenceRoomTemps: roomMaps?.presenceRoomTemps,
          absenceRoomTemps: roomMaps?.absenceRoomTemps,
          totalKwh: reading.totalKwh,
          totalCostEur: reading.estimatedCostEur,
          daysCount: 1,
          realisticTotalKwh: isRealistic ? reading.totalKwh : 0,
          realisticTotalCostEur: isRealistic ? reading.estimatedCostEur : 0,
          realisticDaysCount: isRealistic ? 1 : 0,
          months: new Set(mLabel ? [mLabel] : []),
          sampleDate: date,
        });
      }
    }

    return Array.from(buckets.values())
      .map((b) => ({
        ...b,
        avgKwh: b.totalKwh / b.daysCount,
        avgCostEur: b.totalCostEur / b.daysCount,
        realisticAvgKwh:
          b.realisticDaysCount > 0 ? b.realisticTotalKwh / b.realisticDaysCount : null,
        realisticAvgCostEur:
          b.realisticDaysCount > 0 ? b.realisticTotalCostEur / b.realisticDaysCount : null,
        monthsList: Array.from(b.months),
      }))
      .sort((a, b) => {
        const aHas = a.realisticAvgKwh !== null;
        const bHas = b.realisticAvgKwh !== null;
        if (aHas && bHas) return a.realisticAvgKwh! - b.realisticAvgKwh!;
        if (aHas) return -1;
        if (bHas) return 1;
        return a.avgKwh - b.avgKwh;
      })
      .map((item, idx) => ({
        ...item,
        rank: idx + 1,
      }));
  }, [climateByDate, selectedYear, rankingFilter, readingsByDate, phaseByDate]);

  const comboMetaByKey = useMemo(() => {
    const map = new Map<string, { code: string; badgeClass: string }>();
    const entries: { key: string; mode: ClimateMode }[] = [];
    const sortedYearDates = Array.from(climateByDate.entries())
      .filter(([date]) => date.startsWith(`${selectedYear}-`))
      .sort(([a], [b]) => a.localeCompare(b));

    for (const [, dayLogs] of sortedYearDates) {
      const primary = dayLogs[0];
      if (!primary) continue;
      const k = getDayComboKey(dayLogs);
      if (!entries.some((e) => e.key === k)) {
        entries.push({ key: k, mode: primary.mode });
      }
    }
    entries.forEach((entry, idx) => {
      const code = String.fromCharCode(65 + (idx % 26));
      const badgeClass =
        entry.mode === 'riscaldamento'
          ? 'bg-orange-500 text-white dark:bg-amber-400 dark:text-stone-950'
          : 'bg-cyan-600 text-white dark:bg-cyan-400 dark:text-stone-950';
      map.set(entry.key, { code, badgeClass });
    });
    return map;
  }, [climateByDate, selectedYear]);

  const sortedYearClimateLogs = useMemo(
    () =>
      climateLogs
        .filter((l) => l.date.startsWith(`${selectedYear}-`))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [climateLogs, selectedYear]
  );

  const monthDays = useMemo(() => {
    const totalDays = getDaysInMonth(selectedYear, selectedMonth);
    const mm = String(selectedMonth + 1).padStart(2, '0');
    const rows: { day: number; iso: string; reading?: EnergyReading }[] = [];
    for (let d = 1; d <= totalDays; d++) {
      const dd = String(d).padStart(2, '0');
      const iso = `${selectedYear}-${mm}-${dd}`;
      rows.push({ day: d, iso, reading: readingsByDate.get(iso) });
    }
    return rows;
  }, [selectedYear, selectedMonth, readingsByDate]);

  const monthDaysDesc = useMemo(() => [...monthDays].reverse(), [monthDays]);

  const monthReadings = useMemo(
    () => monthDays.map((d) => d.reading).filter((r): r is EnergyReading => Boolean(r)),
    [monthDays]
  );
  const monthStats = summarizeReadings(monthReadings);
  const monthMaxDayKwh = useMemo(
    () => Math.max(0, ...monthReadings.map((r) => r.totalKwh)),
    [monthReadings]
  );

  const dailyChartData = useMemo(
    () =>
      monthDays.map((d) => ({
        day: String(d.day),
        iso: d.iso,
        F1: d.reading?.f1Kwh ?? 0,
        F2: d.reading?.f2Kwh ?? 0,
        F3: d.reading?.f3Kwh ?? 0,
        total: d.reading?.totalKwh ?? 0,
        costEur: d.reading?.estimatedCostEur ?? null,
        hasData: Boolean(d.reading) || (climateByDate.get(d.iso)?.length ?? 0) > 0,
      })),
    [monthDays, climateByDate]
  );

  const annualMonthlyCharts = useMemo(() => {
    return MONTHS_IT.map((monthName, mIdx) => {
      const daysCount = getDaysInMonth(selectedYear, mIdx);
      const mm = String(mIdx + 1).padStart(2, '0');
      const mReadings: EnergyReading[] = [];
      const data = Array.from({ length: daysCount }, (_, i) => {
        const dayNum = i + 1;
        const iso = `${selectedYear}-${mm}-${String(dayNum).padStart(2, '0')}`;
        const r = readingsByDate.get(iso);
        if (r) mReadings.push(r);
        return {
          day: String(dayNum),
          iso,
          F1: r?.f1Kwh ?? 0,
          F2: r?.f2Kwh ?? 0,
          F3: r?.f3Kwh ?? 0,
          total: r?.totalKwh ?? 0,
          costEur: r?.estimatedCostEur ?? null,
          hasData: Boolean(r) || (climateByDate.get(iso)?.length ?? 0) > 0,
        };
      });
      return {
        mIdx,
        monthName,
        stats: summarizeReadings(mReadings),
        hasReadings: mReadings.length > 0,
        data,
      };
    });
  }, [selectedYear, readingsByDate, climateByDate]);

  const bestCombo = combinationRanking[0];

  const activeDayReading = selectedDayIso ? readingsByDate.get(selectedDayIso) : undefined;

  function openDayInspector(iso: string, autoNewForm = false) {
    triggerHaptic('light');
    setHighlightedComboKeys([]);
    setSelectedDayIso(iso);
    if (autoNewForm && !readOnly) {
      openNewInlineForm(iso);
    } else {
      setShowInlineForm(false);
      setEditingLogId(null);
    }
  }

  function closeDayInspector() {
    setSelectedDayIso(null);
    setShowInlineForm(false);
    setEditingLogId(null);
    scheduleResetLockedMobileViewportScroll();
  }

  function openNewInlineForm(iso: string) {
    const defaultMode = getDefaultModeForIso(iso);
    const presenceSchedule = isPresenceScheduleDate(iso);
    setEditingLogId(null);
    setInlineMode(defaultMode);
    setInlineTimeSlots(
      presenceSchedule
        ? DEFAULT_PRESENCE_SLOTS.map((s) => ({ ...s }))
        : [{ startTime: '09:00', endTime: '20:00' }]
    );
    setInlineVmcMax(isVmcMaxForDate(iso, vmcDaysMap, climateByDate.get(iso)));
    setInlineTargetTemp(defaultMode === 'raffrescamento' ? '25.0' : '21.0');
    setInlineRooms([...DEFAULT_PRESENCE_ROOMS]);
    const defaults = getDefaultRoomTempProfiles(defaultMode);
    setInlinePresenceRoomTemps(defaults.presenceRoomTemps);
    setInlineAbsenceRoomTemps(defaults.absenceRoomTemps);
    setInlineNotes('');
    setShowInlineForm(true);
  }

  function openEditInlineForm(log: ClimateSession) {
    setEditingLogId(log.id);
    setInlineMode(log.mode);
    setInlineTimeSlots(getSessionTimeSlots(log));
    setInlineVmcMax(isVmcMaxForDate(log.date, vmcDaysMap, [log]));
    setInlineTargetTemp(log.targetTemp > 0 ? log.targetTemp.toFixed(1) : '0');
    setInlineRooms([...log.rooms]);
    const defaults = getDefaultRoomTempProfiles(log.mode);
    const maps = getSessionRoomTempMaps(log);
    setInlinePresenceRoomTemps({ ...defaults.presenceRoomTemps, ...maps.presenceRoomTemps });
    setInlineAbsenceRoomTemps({ ...defaults.absenceRoomTemps, ...maps.absenceRoomTemps });
    setInlineNotes(log.notes || '');
    setShowInlineForm(true);
  }

  function handleSelectInlineMode(nextMode: ClimateMode) {
    setInlineMode(nextMode);
    if (!editingLogId) {
      setInlineTargetTemp(nextMode === 'raffrescamento' ? '25.0' : '21.0');
      const defaults = getDefaultRoomTempProfiles(nextMode);
      setInlinePresenceRoomTemps(defaults.presenceRoomTemps);
      setInlineAbsenceRoomTemps(defaults.absenceRoomTemps);
    }
  }

  function stepInlineTemp(delta: number) {
    const current = Number.parseFloat(inlineTargetTemp.replace(',', '.'));
    const safe =
      Number.isFinite(current) && current > 0
        ? current
        : inlineMode === 'raffrescamento'
          ? 25
          : 21;
    const next = Math.min(30, Math.max(15, Math.round((safe + delta) * 2) / 2));
    setInlineTargetTemp(next.toFixed(1));
  }

  function updateInlineSlot(idx: number, patch: Partial<ClimateTimeSlot>) {
    setInlineTimeSlots((prev) =>
      prev.map((slot, i) => (i === idx ? { ...slot, ...patch } : slot))
    );
  }

  function addInlineExtraSlot() {
    setInlineTimeSlots((prev) => {
      if (prev.length >= 6) return prev;
      const last = prev[prev.length - 1];
      const nextStart = last?.endTime && last.endTime < '22:00' ? '15:00' : '18:00';
      return [...prev, { startTime: nextStart, endTime: '20:00' }];
    });
  }

  function removeInlineSlot(idx: number) {
    setInlineTimeSlots((prev) =>
      prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)
    );
  }

  function toggleInlineRoom(roomId: RoomId) {
    setInlineRooms((prev) =>
      prev.includes(roomId) ? prev.filter((r) => r !== roomId) : [...prev, roomId]
    );
  }

  async function handleSaveInlineClimate(e: React.FormEvent) {
    e.preventDefault();
    if (inlineSaving || !selectedDayIso || inlineRooms.length === 0) return;
    const cleanedSlots = normalizeTimeSlots(inlineTimeSlots);
    if (cleanedSlots.length === 0) return;
    const first = cleanedSlots[0];
    const last = cleanedSlots[cleanedSlots.length - 1];
    setInlineSaving(true);
    try {
      let payload: Omit<ClimateSession, 'id' | 'ownerId'>;
      if (isInlinePresenceMode) {
        const defaults = getDefaultRoomTempProfiles(inlineMode, inlineRooms);
        const sanitizedPres = sanitizeRoomTempMap(
          inlinePresenceRoomTemps,
          inlineRooms,
          defaults.presenceRoomTemps
        );
        const sanitizedAbs = sanitizeRoomTempMap(
          inlineAbsenceRoomTemps,
          inlineRooms,
          defaults.absenceRoomTemps
        );
        payload = {
          date: selectedDayIso,
          mode: inlineMode,
          startTime: first.startTime,
          endTime: last.endTime,
          timeSlots:
            cleanedSlots.length > 1
              ? cleanedSlots.map(formatTimeSlotString)
              : undefined,
          vmcMax: inlineVmcMax,
          targetTemp: computePresenceScheduleSummaryTemp(
            inlineRooms,
            sanitizedPres,
            sanitizedAbs,
            cleanedSlots
          ),
          rooms: inlineRooms,
          scheduleKind: 'presenza_assenza',
          presenceRoomTemps: sanitizedPres,
          absenceRoomTemps: sanitizedAbs,
          notes: inlineNotes.trim() || undefined,
        };
      } else {
        payload = {
          date: selectedDayIso,
          mode: inlineMode,
          startTime: first.startTime,
          endTime: last.endTime,
          timeSlots:
            cleanedSlots.length > 1
              ? cleanedSlots.map(formatTimeSlotString)
              : undefined,
          vmcMax: inlineVmcMax,
          targetTemp:
            inlineTargetTemp === '0'
              ? 0
              : Math.max(14, Math.min(30, Number(inlineTargetTemp) || 21)),
          rooms: inlineRooms,
          notes: inlineNotes.trim() || undefined,
        };
      }
      if (editingLogId) {
        await onUpdateClimateLog(editingLogId, payload);
      } else {
        await onAddClimateLog(payload);
      }
      triggerHaptic('success');
      setShowInlineForm(false);
      setEditingLogId(null);
      setInlineNotes('');
    } finally {
      setInlineSaving(false);
    }
  }

  async function handleToggleVmcForDates(dates: string[], enabled: boolean) {
    if (!onToggleVmcDays || dates.length === 0) return;
    triggerHaptic('light');
    setTogglingVmc(true);
    try {
      await onToggleVmcDays(dates, enabled);
    } finally {
      setTogglingVmc(false);
    }
  }

  async function confirmDeleteClimateLog() {
    if (!pendingDeleteLog) return;
    setDeletingLog(true);
    try {
      const id = pendingDeleteLog.id;
      if (editingLogId === id) {
        setShowInlineForm(false);
        setEditingLogId(null);
      }
      await onDeleteClimateLog(id);
      triggerHaptic('success');
      setPendingDeleteLog(null);
    } finally {
      setDeletingLog(false);
    }
  }

  function showClipboardFeedback(msg: string, isError = false) {
    setClipboardIsError(isError);
    setClipboardNotice(msg);
    window.setTimeout(() => {
      setClipboardNotice((curr) => (curr === msg ? null : curr));
    }, 3200);
  }

  function copySessionFromLog(log: ClimateSession) {
    triggerHaptic('light');
    const isPA = isPresenceScheduleSession(log);
    const maps = isPA ? getSessionRoomTempMaps(log) : null;
    setCopiedSession({
      mode: log.mode,
      timeSlots: getSessionTimeSlots(log),
      vmcMax: isVmcMaxForDate(log.date, vmcDaysMap, [log]),
      targetTemp: log.targetTemp,
      rooms: [...log.rooms],
      scheduleKind: isPA ? 'presenza_assenza' : undefined,
      presenceRoomTemps: maps?.presenceRoomTemps,
      absenceRoomTemps: maps?.absenceRoomTemps,
      notes: log.notes,
      sourceDate: log.date,
    });
    showClipboardFeedback(
      `Combinazione del ${formatReadingDate(log.date)} copiata: apri un altro giorno per incollarla.`
    );
  }

  async function pasteSessionToDay(targetIso: string) {
    if (!copiedSession) return;
    const rawSlots = normalizeTimeSlots(copiedSession.timeSlots);
    const targetPresence = isPresenceScheduleDate(targetIso);
    const cleanedSlots =
      !targetPresence && isAbsenceOnlySlots(rawSlots)
        ? [{ startTime: '09:00', endTime: '20:00' }]
        : rawSlots.length > 0
          ? rawSlots
          : [{ startTime: '09:00', endTime: '20:00' }];
    const first = cleanedSlots[0];
    const last = cleanedSlots[cleanedSlots.length - 1] || first;
    const existingLogs = climateByDate.get(targetIso) || [];

    let payload: Omit<ClimateSession, 'id' | 'ownerId'>;
    if (targetPresence) {
      const rooms = [...copiedSession.rooms];
      const fallbackUniform = clampClimateTemp(
        copiedSession.targetTemp > 0
          ? copiedSession.targetTemp
          : copiedSession.mode === 'raffrescamento'
            ? 25.0
            : 19.5,
        19.5
      );
      const pres = copiedSession.presenceRoomTemps
        ? sanitizeRoomTempMap(copiedSession.presenceRoomTemps, rooms, undefined, fallbackUniform)
        : sanitizeRoomTempMap(undefined, rooms, undefined, fallbackUniform);
      const abs = copiedSession.absenceRoomTemps
        ? sanitizeRoomTempMap(copiedSession.absenceRoomTemps, rooms, undefined, fallbackUniform)
        : sanitizeRoomTempMap(undefined, rooms, undefined, fallbackUniform);
      payload = {
        date: targetIso,
        mode: copiedSession.mode,
        startTime: first.startTime,
        endTime: last.endTime,
        timeSlots:
          cleanedSlots.length > 1
            ? cleanedSlots.map(formatTimeSlotString)
            : undefined,
        vmcMax: copiedSession.vmcMax,
        targetTemp: computePresenceScheduleSummaryTemp(rooms, pres, abs, cleanedSlots),
        rooms,
        scheduleKind: 'presenza_assenza',
        presenceRoomTemps: pres,
        absenceRoomTemps: abs,
        notes: copiedSession.notes,
      };
    } else {
      payload = {
        date: targetIso,
        mode: copiedSession.mode,
        startTime: first.startTime,
        endTime: last.endTime,
        timeSlots:
          cleanedSlots.length > 1
            ? cleanedSlots.map(formatTimeSlotString)
            : undefined,
        vmcMax: copiedSession.vmcMax,
        targetTemp: copiedSession.targetTemp,
        rooms: [...copiedSession.rooms],
        notes: copiedSession.notes,
      };
    }
    try {
      if (existingLogs.length > 0) {
        for (const extra of existingLogs.slice(1)) {
          await onDeleteClimateLog(extra.id);
        }
        await onUpdateClimateLog(existingLogs[0].id, payload);
      } else {
        await onAddClimateLog(payload);
      }
      triggerHaptic('success');
      setShowInlineForm(false);
      setEditingLogId(null);
      showClipboardFeedback(
        existingLogs.length > 0
          ? `Combinazione del ${formatReadingDate(copiedSession.sourceDate)} incollata e sostituita su ${formatReadingDate(targetIso)}.`
          : `Combinazione del ${formatReadingDate(copiedSession.sourceDate)} incollata su ${formatReadingDate(targetIso)}.`
      );
    } catch {
      triggerHaptic('warning');
      showClipboardFeedback(
        'Impossibile salvare la combinazione incollata. Verifica la connessione e riprova.',
        true
      );
    }
  }

  const currentYearIdx = availableYears.indexOf(selectedYear);
  const canPrevYear = currentYearIdx > 0;
  const canNextYear = currentYearIdx >= 0 && currentYearIdx < availableYears.length - 1;

  const hasCustomSettings =
    layoutMode !== 'grid' ||
    showKpis ||
    !showAutopilot ||
    !showMapLegend ||
    fixedYAxisMax;
  const activeSettingsCount = 0;

  const kpiCards = [
    {
      id: 'total' as const,
      cornerLabel: `${yearReadings.length} gg`,
      cornerClass:
        'border-sky-300/60 dark:border-sky-500/35 bg-sky-500/14 text-sky-800 dark:text-sky-200',
      title: `Totale ${selectedYear}`,
      value: loading ? '—' : annualTotalKwh.toFixed(0),
      unit: 'kWh',
      sub: `${yearReadings.length > 0 ? `${(annualTotalKwh / yearReadings.length).toFixed(1)} kWh/g` : '—'} · € ${annualTotalCost.toFixed(0)}`,
      surfaceClass: CARD_SURFACE_NEUTRAL,
      onClick: () => {
        triggerHaptic('selection');
        setActiveSection('mese');
      },
    },
    {
      id: 'realistic' as const,
      cornerLabel: 'A regime',
      cornerClass:
        'border-emerald-400/45 dark:border-emerald-400/35 bg-emerald-500/18 text-emerald-800 dark:text-emerald-200',
      title: 'Media realistica',
      value:
        annualRealisticStats.avg !== null ? annualRealisticStats.avg.toFixed(1) : '—',
      unit: annualRealisticStats.avg !== null ? 'kWh/g' : '',
      sub: `${annualRealisticStats.count} g a regime / OFF`,
      surfaceClass: CARD_SURFACE_EMERALD,
      onClick: () => {
        triggerHaptic('selection');
        setActiveSection('mappa');
      },
    },
    {
      id: 'off' as const,
      cornerLabel: `${offDaySummary.cleanCount} g OFF`,
      cornerClass:
        'border-slate-300/70 dark:border-spesa-border-strong bg-slate-100 dark:bg-spesa-subtle text-slate-700 dark:text-stone-300',
      title: 'Base casa (OFF)',
      value:
        offDaySummary.cleanAvgKwh !== null ? offDaySummary.cleanAvgKwh.toFixed(1) : '—',
      unit: offDaySummary.cleanAvgKwh !== null ? 'kWh/g' : '',
      sub:
        offDaySummary.vmcCount > 0
          ? `${offDaySummary.cleanCount} g puliti · +${offDaySummary.vmcCount}g VMC`
          : `${offDaySummary.cleanCount} giorni puliti`,
      surfaceClass: CARD_SURFACE_NEUTRAL,
      onClick: () => {
        triggerHaptic('selection');
        setHighlightedComboKeys((prev) =>
          prev.includes('__OFF__') ? [] : ['__OFF__']
        );
        setActiveSection('mappa');
      },
    },
    {
      id: 'best' as const,
      cornerLabel: bestCombo ? '#1 Migliore' : 'Nessuna',
      cornerClass:
        'border-amber-400/45 dark:border-amber-400/35 bg-amber-500/18 text-amber-800 dark:text-amber-200',
      title: 'Miglior combo',
      value: bestCombo
        ? (bestCombo.realisticAvgKwh ?? bestCombo.avgKwh).toFixed(1)
        : '—',
      unit: bestCombo ? 'kWh/g' : '',
      sub: bestCombo
        ? `${bestCombo.mode === 'riscaldamento' ? 'Risc.' : 'Raffr.'} · ${
            bestCombo.isPresenceSchedule
              ? `~${bestCombo.targetTemp.toFixed(1)}° · ${
                  isAbsenceOnlySlots(bestCombo.slots)
                    ? 'Assenza 24h'
                    : bestCombo.isAllDay
                      ? 'Pres. 24h'
                      : `Pres. ${formatSlotsCompact(bestCombo.slots)}`
                }`
              : `${formatTargetTemp(bestCombo.targetTemp, true)} · ${
                  bestCombo.isAllDay ? '24h' : formatSlotsCompact(bestCombo.slots)
                }`
          }`
        : 'Registra accensioni',
      surfaceClass: CARD_SURFACE_SKY,
      onClick: () => {
        triggerHaptic('selection');
        setActiveSection('classifica');
      },
    },
  ];

  const isMapVisible = activeSection === 'principali' || activeSection === 'mappa';
  const isClassificaVisible =
    activeSection === 'principali' || activeSection === 'classifica';
  const isAccensioniVisible = activeSection === 'accensioni';
  const isMeseVisible = activeSection === 'mese';

  const renderDailyTooltip = (props: {
    active?: boolean;
    payload?: ReadonlyArray<{ payload?: unknown }>;
  }) => {
    const { active, payload } = props;
    if (!active || !payload || payload.length === 0) return null;
    const row = payload[0]?.payload as {
      day: string;
      iso: string;
      F1: number;
      F2: number;
      F3: number;
      total: number;
      costEur: number | null;
    };
    if (!row) return null;
    const dayLogs = climateByDate.get(row.iso) || [];
    const tot = row.total > 0 ? row.total : row.F1 + row.F2 + row.F3;
    const comboCode =
      dayLogs.length > 0 ? comboMetaByKey.get(getDayComboKey(dayLogs))?.code : undefined;

    return (
      <div className="bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong rounded-xl px-3 py-2 text-xs shadow-xl space-y-1 min-w-[200px]">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-spesa-border pb-1">
          <span className="font-bold text-slate-900 dark:text-stone-100">
            {formatReadingDate(row.iso)}
          </span>
          {dayLogs.length > 0 && (
            <span
              className={`text-[10px] font-semibold ${
                dayLogs[0].mode === 'riscaldamento'
                  ? 'text-orange-700 dark:text-amber-300'
                  : 'text-cyan-700 dark:text-cyan-300'
              }`}
            >
              {dayLogs[0].mode === 'riscaldamento' ? 'Riscald.' : 'Raffresc.'}
              {comboCode ? ` (${comboCode})` : ''}
            </span>
          )}
        </div>
        <div className="flex items-center justify-between gap-4 font-mono tabular-nums">
          <span className="inline-flex items-center gap-1.5 text-sky-700 dark:text-sky-300">
            <span className="w-2 h-2 rounded-xs bg-sky-400" />
            F3
          </span>
          <span className="text-slate-900 dark:text-stone-100">{row.F3.toFixed(2)} kWh</span>
        </div>
        <div className="flex items-center justify-between gap-4 font-mono tabular-nums">
          <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-300">
            <span className="w-2 h-2 rounded-xs bg-amber-400" />
            F2
          </span>
          <span className="text-slate-900 dark:text-stone-100">{row.F2.toFixed(2)} kWh</span>
        </div>
        <div className="flex items-center justify-between gap-4 font-mono tabular-nums">
          <span className="inline-flex items-center gap-1.5 text-rose-700 dark:text-rose-300">
            <span className="w-2 h-2 rounded-xs bg-rose-500" />
            F1
          </span>
          <span className="text-slate-900 dark:text-stone-100">{row.F1.toFixed(2)} kWh</span>
        </div>
        <div className="flex items-center justify-between gap-4 font-mono tabular-nums pt-1 border-t border-slate-200 dark:border-spesa-border font-bold">
          <span className="text-slate-800 dark:text-stone-200">Totale</span>
          <span className="text-emerald-700 dark:text-emerald-400">
            {tot.toFixed(2)} kWh
            {row.costEur !== null ? ` (€ ${row.costEur.toFixed(2)})` : ''}
          </span>
        </div>
      </div>
    );
  };

  // ==================== SHEETS: YEAR / SETTINGS ====================
  const configSheetPortalNode = activeSheet ? (
    <SwipeableSheet
      onDismiss={() => setActiveSheet(null)}
      mobileBreakpoint="always"
      backdropClassName="md:hidden fixed inset-0 z-[80] bg-stone-950/50 backdrop-blur-[2px] flex items-end justify-center animate-sheet-backdrop-in"
      sheetClassName="w-full max-w-lg rounded-t-3xl bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl max-h-[85vh] flex flex-col animate-sheet-slide-up"
      ariaLabel={
        activeSheet === 'section'
          ? 'Scegli vista consumi'
          : activeSheet === 'year'
            ? 'Seleziona anno consumi'
            : 'Impostazioni Consumi'
      }
    >
      <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-spesa-strong mx-auto mb-2 shrink-0" />
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-spesa-border shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {activeSheet === 'year' ? (
            <Calendar className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          ) : activeSheet === 'section' ? (
            <BarChart3 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          ) : (
            <Settings className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          )}
          <h3 className="text-base font-bold text-slate-900 dark:text-stone-100 truncate">
            {activeSheet === 'section'
              ? 'Scegli vista'
              : activeSheet === 'year'
                ? 'Anno di riferimento'
                : 'Impostazioni Consumi'}
          </h3>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {activeSheet === 'settings' && hasCustomSettings && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                changeLayoutMode('grid');
                if (showKpis) toggleShowKpis();
                if (!showAutopilot) toggleShowAutopilot();
                if (!showMapLegend) toggleShowMapLegend();
                setFixedYAxisMax(false);
              }}
              className="min-h-[40px] px-3 rounded-xl text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-500/15"
            >
              Azzera
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveSheet(null)}
            className="min-h-[44px] px-3.5 rounded-xl text-[13px] font-semibold text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white"
          >
            Chiudi
          </button>
        </div>
      </div>

      <div className="overflow-y-auto overscroll-contain py-3 space-y-4">
        {activeSheet === 'section' ? (
          <div className="space-y-3">
            <div className="rounded-2xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border divide-y divide-slate-200/80 dark:divide-spesa-border overflow-hidden">
              {(
                [
                  { id: 'principali', label: 'Principali', hint: 'Autopilot, riepilogo e mappa rapida' },
                  { id: 'mappa', label: 'Calendario', hint: `${yearReadings.length} giorni registrati` },
                  { id: 'classifica', label: 'Classifica', hint: `${combinationRanking.length} combinazioni clima` },
                  { id: 'accensioni', label: 'Accensioni', hint: `${sortedYearClimateLogs.length} sessioni nell’anno` },
                  { id: 'mese', label: `Mese · ${MONTHS_SHORT_IT[selectedMonth]}`, hint: 'Dettaglio giornaliero del mese' },
                ] as { id: MobileEnergySection; label: string; hint: string }[]
              ).map((tab) => {
                const active = activeSection === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      setActiveSection(tab.id);
                      setActiveSheet(null);
                    }}
                    className={`w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left transition-colors ${
                      active
                        ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-900 dark:text-emerald-100'
                        : 'text-slate-800 dark:text-stone-200 active:bg-slate-100 dark:active:bg-spesa-subtle'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">{tab.label}</div>
                      <div className="text-xs text-slate-500 dark:text-stone-400 truncate tabular-nums">
                        {tab.hint}
                      </div>
                    </div>
                    {active && <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setActiveSheet('year');
              }}
              className="w-full min-h-[50px] px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Calendar className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                  Anno di riferimento
                </span>
              </div>
              <div className="flex items-center gap-1 font-mono text-sm font-bold text-emerald-700 dark:text-emerald-300 tabular-nums shrink-0">
                <span>{selectedYear}</span>
                <ChevronRight className="w-4 h-4 opacity-70" />
              </div>
            </button>
          </div>
        ) : activeSheet === 'year' ? (
          <div className="space-y-1.5">
            {yearSummaries.map((yr) => {
              const active = yr.year === selectedYear;
              return (
                <button
                  key={yr.year}
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    onSelectYear(yr.year);
                    setSelectedDayIso(null);
                    setHighlightedComboKeys([]);
                    setActiveSheet(null);
                  }}
                  className={`w-full min-h-[54px] px-3.5 py-2.5 rounded-2xl flex items-center justify-between gap-3 text-left transition-colors ${
                    active
                      ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-900 dark:text-emerald-100 border border-emerald-300 dark:border-emerald-500/40'
                      : 'bg-slate-50 dark:bg-spesa-canvas/65 text-slate-800 dark:text-stone-200 border border-slate-200/70 dark:border-spesa-border'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-base font-bold font-mono tabular-nums">{yr.year}</div>
                    <div className="text-xs text-slate-500 dark:text-stone-400 tabular-nums">
                      {yr.days > 0
                        ? `${yr.days} giorni · ${yr.totalKwh.toFixed(0)} kWh · € ${yr.totalCost.toFixed(0)}`
                        : 'Nessun dato registrato'}
                    </div>
                  </div>
                  {active && (
                    <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <>
            <div className="space-y-1.5">
              <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
                Visualizzazione &amp; Grafici
              </div>
              <div className="rounded-2xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border divide-y divide-slate-200/80 dark:divide-spesa-border overflow-hidden">
                <div className="px-3.5 py-3 space-y-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-slate-200/70 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200 flex items-center justify-center shrink-0">
                      {layoutMode === 'grid' ? (
                        <LayoutGrid className="w-[18px] h-[18px]" />
                      ) : (
                        <List className="w-[18px] h-[18px]" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                        Formato riepilogo KPI
                      </div>
                      <div className="text-xs text-slate-500 dark:text-stone-400">
                        Griglia 2×2 o elenco compatto
                      </div>
                    </div>
                  </div>

                  <div
                    className="grid grid-cols-2 gap-1 p-1 bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong rounded-xl"
                    role="group"
                    aria-label="Formato indicatori principali"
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
                        Mostra schede riepilogo
                      </div>
                      <div className="text-xs text-slate-500 dark:text-stone-400">
                        Totale, media, base OFF e miglior combo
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

                <button
                  type="button"
                  role="switch"
                  aria-checked={showAutopilot}
                  onClick={toggleShowAutopilot}
                  className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        showAutopilot
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : 'bg-slate-200/70 dark:bg-spesa-subtle text-slate-600 dark:text-stone-300'
                      }`}
                    >
                      <Power className="w-[18px] h-[18px]" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                        Scheda Autopilot Clima
                      </div>
                      <div className="text-xs text-slate-500 dark:text-stone-400">
                        Controllo rapido copia giornaliera
                      </div>
                    </div>
                  </div>
                  <span
                    className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors ${
                      showAutopilot
                        ? 'bg-emerald-600 dark:bg-emerald-500'
                        : 'bg-slate-300 dark:bg-spesa-control'
                    }`}
                    aria-hidden="true"
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                        showAutopilot ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </span>
                </button>

                <button
                  type="button"
                  role="switch"
                  aria-checked={showMapLegend}
                  onClick={toggleShowMapLegend}
                  className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        showMapLegend
                          ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400'
                          : 'bg-slate-200/70 dark:bg-spesa-subtle text-slate-600 dark:text-stone-300'
                      }`}
                    >
                      <Info className="w-[18px] h-[18px]" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                        Legenda colori calendario
                      </div>
                      <div className="text-xs text-slate-500 dark:text-stone-400">
                        Soglie kWh, fasi termiche e VMC Max
                      </div>
                    </div>
                  </div>
                  <span
                    className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors ${
                      showMapLegend
                        ? 'bg-emerald-600 dark:bg-emerald-500'
                        : 'bg-slate-300 dark:bg-spesa-control'
                    }`}
                    aria-hidden="true"
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                        showMapLegend ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </span>
                </button>

                <button
                  type="button"
                  role="switch"
                  aria-checked={fixedYAxisMax}
                  onClick={() => {
                    triggerHaptic('light');
                    setFixedYAxisMax((v) => !v);
                  }}
                  className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        fixedYAxisMax
                          ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                          : 'bg-slate-200/70 dark:bg-spesa-subtle text-slate-600 dark:text-stone-300'
                      }`}
                    >
                      <BarChart3 className="w-[18px] h-[18px]" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                        Scala grafico fissa 30 kWh
                      </div>
                      <div className="text-xs text-slate-500 dark:text-stone-400">
                        Confronta mesi diversi sulla stessa scala
                      </div>
                    </div>
                  </div>
                  <span
                    className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors ${
                      fixedYAxisMax
                        ? 'bg-emerald-600 dark:bg-emerald-500'
                        : 'bg-slate-300 dark:bg-spesa-control'
                    }`}
                    aria-hidden="true"
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                        fixedYAxisMax ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </span>
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
                Azioni rapide
              </div>
              <div className="rounded-2xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border divide-y divide-slate-200/80 dark:divide-spesa-border overflow-hidden">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setActiveSheet('year');
                  }}
                  className="w-full min-h-[52px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <Calendar className="w-[18px] h-[18px]" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                        Anno di riferimento
                      </div>
                      <div className="text-xs text-slate-500 dark:text-stone-400 font-mono tabular-nums">
                        {selectedYear} · {yearReadings.length} giorni
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 dark:text-stone-500 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setActiveSheet(null);
                    onNavigate('domotica');
                  }}
                  className="w-full min-h-[52px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 flex items-center justify-center shrink-0">
                      <Flame className="w-[18px] h-[18px]" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                        Apri Clima &amp; Domotica
                      </div>
                      <div className="text-xs text-slate-500 dark:text-stone-400">
                        Impianto Ariston e regolazione zone
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 dark:text-stone-500 shrink-0" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </SwipeableSheet>
  ) : null;

  // ==================== SHEET: DAY INSPECTOR & CLIMATE FORM ====================
  const dayInspectorPortalNode = selectedDayIso ? (
    <SwipeableSheet
      onDismiss={closeDayInspector}
      mobileBreakpoint="always"
      backdropClassName="md:hidden fixed inset-0 z-[80] bg-stone-950/55 backdrop-blur-[2px] flex items-end justify-center animate-sheet-backdrop-in"
      sheetClassName="w-full max-w-lg rounded-t-3xl bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl max-h-[90dvh] flex flex-col animate-sheet-slide-up"
      ariaLabel={`Dettaglio giorno ${formatReadingDate(selectedDayIso)}`}
    >
      <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-spesa-strong mx-auto mb-2 shrink-0" />
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-spesa-border shrink-0">
        <div className="min-w-0">
          <h3 className="text-base font-bold text-slate-900 dark:text-stone-100 truncate">
            {formatReadingDate(selectedDayIso)}
          </h3>
          <p className="text-xs text-slate-500 dark:text-stone-400 truncate">
            {activeDayReading
              ? `${activeDayReading.totalKwh.toFixed(2)} kWh · € ${activeDayReading.estimatedCostEur.toFixed(2)} · Picco ${activeDayReading.peakKw.toFixed(1)} kW`
              : 'Nessuna lettura reale salvata'}
          </p>
        </div>
        <button
          type="button"
          onClick={closeDayInspector}
          className="min-h-[44px] px-3.5 rounded-xl text-[13px] font-semibold text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white shrink-0"
        >
          Chiudi
        </button>
      </div>

      <div className="overflow-y-auto overscroll-contain py-3 space-y-4 text-xs">
        {/* Reading Breakdown F1 / F2 / F3 — flat hairline-divided row */}
        {activeDayReading && (
          <div className="grid grid-cols-3 divide-x divide-slate-200/75 dark:divide-spesa-border pb-3 border-b border-slate-100 dark:border-spesa-border">
            <div className="pr-2 space-y-0.5">
              <div className="flex items-center gap-1.5 text-[10.5px] font-medium text-slate-500 dark:text-stone-400">
                <span className="w-2 h-2 rounded-[2px] bg-rose-500 shrink-0" />
                <span>F1 Punta</span>
              </div>
              <div className="font-mono text-[13px] font-bold text-slate-900 dark:text-stone-100 tabular-nums">
                {activeDayReading.f1Kwh.toFixed(2)} kWh
              </div>
            </div>
            <div className="px-2.5 space-y-0.5">
              <div className="flex items-center gap-1.5 text-[10.5px] font-medium text-slate-500 dark:text-stone-400">
                <span className="w-2 h-2 rounded-[2px] bg-amber-400 shrink-0" />
                <span>F2 Interm.</span>
              </div>
              <div className="font-mono text-[13px] font-bold text-slate-900 dark:text-stone-100 tabular-nums">
                {activeDayReading.f2Kwh.toFixed(2)} kWh
              </div>
            </div>
            <div className="pl-2.5 space-y-0.5">
              <div className="flex items-center gap-1.5 text-[10.5px] font-medium text-slate-500 dark:text-stone-400">
                <span className="w-2 h-2 rounded-[2px] bg-sky-400 shrink-0" />
                <span>F3 Fuori p.</span>
              </div>
              <div className="font-mono text-[13px] font-bold text-slate-900 dark:text-stone-100 tabular-nums">
                {activeDayReading.f3Kwh.toFixed(2)} kWh
              </div>
            </div>
          </div>
        )}

        {/* VMC Max Status & Native Switch Row */}
        {(() => {
          const activeVmc = isVmcMaxForDate(
            selectedDayIso,
            vmcDaysMap,
            climateByDate.get(selectedDayIso)
          );
          if (!onToggleVmcDays && !activeVmc) return null;
          return !readOnly && onToggleVmcDays ? (
            <button
              type="button"
              role="switch"
              aria-checked={activeVmc}
              disabled={togglingVmc}
              onClick={() => void handleToggleVmcForDates([selectedDayIso], !activeVmc)}
              className="w-full min-h-[48px] py-1.5 flex items-center justify-between gap-3 text-left border-b border-slate-100 dark:border-spesa-border disabled:opacity-50"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Wind
                  className={`w-4 h-4 shrink-0 transition-colors ${
                    activeVmc
                      ? 'text-fuchsia-600 dark:text-fuchsia-300'
                      : 'text-slate-400 dark:text-stone-500'
                  }`}
                />
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold text-slate-900 dark:text-stone-100">
                    VMC al massimo
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-stone-400">
                    {activeVmc ? 'Attiva per questa giornata' : 'Velocità normale'}
                  </div>
                </div>
              </div>
              <span
                aria-hidden="true"
                className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ${
                  activeVmc ? 'bg-fuchsia-600 dark:bg-fuchsia-500' : 'bg-slate-200 dark:bg-spesa-control'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform duration-200 ${
                    activeVmc ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>
          ) : (
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-spesa-border text-[12.5px] text-fuchsia-700 dark:text-fuchsia-300 font-semibold">
              <Wind className="w-4 h-4 shrink-0" />
              <span>VMC al massimo</span>
            </div>
          );
        })()}

        {clipboardNotice && (
          <div
            className={`text-xs font-medium rounded-xl px-3 py-2 border ${
              clipboardIsError
                ? 'text-rose-800 dark:text-rose-200 bg-rose-500/15 border-rose-500/35'
                : 'text-emerald-800 dark:text-emerald-200 bg-emerald-500/15 border-emerald-500/35'
            }`}
          >
            {clipboardNotice}
          </div>
        )}

        {/* Inline Add/Edit Climate Form */}
        {(() => {
          const allDayInline = isAllDaySlots(inlineTimeSlots);
          const absenceOnlyInline = isAbsenceOnlySlots(inlineTimeSlots);
          const presenceHoursInline = getTotalSlotsDurationHours(inlineTimeSlots);
          const absenceHoursInline = getAbsenceDurationHours(inlineTimeSlots);
          const dayLogs = climateByDate.get(selectedDayIso) || [];
          const dayPhase = phaseByDate.get(selectedDayIso);

          const inlineFormElement = (
            <form onSubmit={handleSaveInlineClimate} className="space-y-4">
              <div className="space-y-0.5">
                <div className="text-sm font-bold text-slate-900 dark:text-stone-100">
                  {editingLogId ? 'Modifica accensione' : 'Nuova accensione'}
                </div>
                {isInlinePresenceMode && (
                  <p className="text-[11.5px] text-slate-500 dark:text-stone-400">
                    Presenza nelle fasce selezionate, Assenza in tutte le altre ore.
                  </p>
                )}
              </div>

              {/* Mode Segmented */}
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-spesa-canvas rounded-xl">
                <button
                  type="button"
                  onClick={() => handleSelectInlineMode('riscaldamento')}
                  className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    inlineMode === 'riscaldamento'
                      ? 'bg-white dark:bg-spesa-card text-amber-700 dark:text-amber-300 shadow-xs'
                      : 'text-slate-600 dark:text-stone-400'
                  }`}
                >
                  <Flame className="w-3.5 h-3.5 shrink-0" />
                  <span>Riscaldamento</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectInlineMode('raffrescamento')}
                  className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    inlineMode === 'raffrescamento'
                      ? 'bg-white dark:bg-spesa-card text-sky-700 dark:text-sky-300 shadow-xs'
                      : 'text-slate-600 dark:text-stone-400'
                  }`}
                >
                  <Snowflake className="w-3.5 h-3.5 shrink-0" />
                  <span>Raffrescamento</span>
                </button>
              </div>

              {/* Legacy Single Temperature Stepper + Select */}
              {!isInlinePresenceMode && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-900 dark:text-stone-100">
                    Temperatura target
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => stepInlineTemp(-0.5)}
                      aria-label="Riduci temperatura di 0.5 gradi"
                      className="w-11 h-11 flex items-center justify-center rounded-xl bg-slate-100 dark:bg-spesa-subtle text-slate-800 dark:text-stone-100 active:scale-95 shrink-0"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <select
                      value={inlineTargetTemp}
                      onChange={(e) => setInlineTargetTemp(e.target.value)}
                      className="flex-1 h-11 bg-slate-100 dark:bg-spesa-subtle rounded-xl px-3 text-base font-mono font-bold text-center text-slate-900 dark:text-stone-100 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                    >
                      <option value="0">? °C (N/D)</option>
                      {Array.from({ length: 31 }, (_, i) => {
                        const val = (15 + i * 0.5).toFixed(1);
                        return (
                          <option key={val} value={val}>
                            {val} °C
                          </option>
                        );
                      })}
                    </select>
                    <button
                      type="button"
                      onClick={() => stepInlineTemp(0.5)}
                      aria-label="Aumenta temperatura di 0.5 gradi"
                      className="w-11 h-11 flex items-center justify-center rounded-xl bg-slate-100 dark:bg-spesa-subtle text-slate-800 dark:text-stone-100 active:scale-95 shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* Time slots — clean 3-way segmented control + live 24h bar */}
              <div className="space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900 dark:text-stone-100">
                    {isInlinePresenceMode ? 'Orari Presenza / Assenza' : 'Fasce orarie'}
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-stone-400">
                    {absenceOnlyInline
                      ? 'Ass. 24h'
                      : allDayInline
                        ? isInlinePresenceMode
                          ? 'Pres. 24h'
                          : '24h'
                        : isInlinePresenceMode
                          ? `Pres. ${formatDurationCompact(presenceHoursInline)} · Ass. ${formatDurationCompact(absenceHoursInline)}`
                          : formatDurationCompact(presenceHoursInline)}
                  </span>
                </div>

                {isInlinePresenceMode ? (
                  <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-spesa-canvas rounded-xl">
                    <button
                      type="button"
                      onClick={() => {
                        if (allDayInline || absenceOnlyInline) {
                          setInlineTimeSlots(DEFAULT_PRESENCE_SLOTS.map((s) => ({ ...s })));
                        }
                      }}
                      className={`min-h-[40px] px-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                        !allDayInline && !absenceOnlyInline
                          ? 'bg-white dark:bg-spesa-card text-slate-900 dark:text-stone-100 shadow-xs'
                          : 'text-slate-600 dark:text-stone-400'
                      }`}
                    >
                      Fasce
                    </button>
                    <button
                      type="button"
                      onClick={() => setInlineTimeSlots([{ startTime: '00:00', endTime: '24:00' }])}
                      className={`min-h-[40px] px-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                        allDayInline
                          ? inlineMode === 'raffrescamento'
                            ? 'bg-white dark:bg-spesa-card text-sky-700 dark:text-sky-300 shadow-xs'
                            : 'bg-white dark:bg-spesa-card text-amber-700 dark:text-amber-300 shadow-xs'
                          : 'text-slate-600 dark:text-stone-400'
                      }`}
                    >
                      Pres. 24h
                    </button>
                    <button
                      type="button"
                      onClick={() => setInlineTimeSlots([{ startTime: 'ASSENZA', endTime: '24H' }])}
                      className={`min-h-[40px] px-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                        absenceOnlyInline
                          ? 'bg-white dark:bg-spesa-card text-slate-900 dark:text-stone-100 shadow-xs'
                          : 'text-slate-600 dark:text-stone-400'
                      }`}
                    >
                      Ass. 24h
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-spesa-canvas rounded-xl">
                    <button
                      type="button"
                      onClick={() => {
                        if (allDayInline) {
                          setInlineTimeSlots([{ startTime: '09:00', endTime: '20:00' }]);
                        }
                      }}
                      className={`min-h-[40px] px-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                        !allDayInline
                          ? 'bg-white dark:bg-spesa-card text-slate-900 dark:text-stone-100 shadow-xs'
                          : 'text-slate-600 dark:text-stone-400'
                      }`}
                    >
                      Fasce orarie
                    </button>
                    <button
                      type="button"
                      onClick={() => setInlineTimeSlots([{ startTime: '00:00', endTime: '24:00' }])}
                      className={`min-h-[40px] px-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                        allDayInline
                          ? 'bg-white dark:bg-spesa-card text-sky-700 dark:text-sky-300 shadow-xs'
                          : 'text-slate-600 dark:text-stone-400'
                      }`}
                    >
                      Tutto il giorno
                    </button>
                  </div>
                )}

                <ClimateDayTimeline24h
                  mode={inlineMode}
                  slots={inlineTimeSlots}
                  presenceLabel={isInlinePresenceMode ? 'Presenza' : 'Acceso'}
                  absenceLabel={isInlinePresenceMode ? 'Assenza' : 'Spento'}
                  showBreakdown={false}
                />

                {!absenceOnlyInline && !allDayInline && (
                  <div className="space-y-2">
                    {inlineTimeSlots.map((slot, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="time"
                          value={slot.startTime}
                          onChange={(e) => updateInlineSlot(idx, { startTime: e.target.value })}
                          required
                          className="flex-1 min-w-0 h-11 bg-slate-100/90 dark:bg-spesa-subtle rounded-xl px-3 text-base font-mono text-slate-900 dark:text-stone-100 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                        />
                        <span className="text-slate-400 dark:text-stone-500 font-mono">→</span>
                        <input
                          type="time"
                          value={slot.endTime}
                          onChange={(e) => updateInlineSlot(idx, { endTime: e.target.value })}
                          required
                          className="flex-1 min-w-0 h-11 bg-slate-100/90 dark:bg-spesa-subtle rounded-xl px-3 text-base font-mono text-slate-900 dark:text-stone-100 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                        />
                        {inlineTimeSlots.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeInlineSlot(idx)}
                            aria-label={`Rimuovi fascia ${idx + 1}`}
                            className="w-11 h-11 inline-flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-500 active:bg-rose-500/10 shrink-0 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ))}
                    {inlineTimeSlots.length < 6 && (
                      <button
                        type="button"
                        onClick={addInlineExtraSlot}
                        className="w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-100/75 hover:bg-slate-100 dark:bg-spesa-subtle/70 dark:hover:bg-spesa-subtle text-xs font-semibold text-slate-700 dark:text-stone-200 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Aggiungi fascia oraria</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* VMC Max switch */}
              <button
                type="button"
                role="switch"
                aria-checked={inlineVmcMax}
                onClick={() => setInlineVmcMax((v) => !v)}
                className="w-full min-h-[48px] py-1.5 flex items-center justify-between gap-3 text-left border-y border-slate-100 dark:border-spesa-border"
              >
                <span className="inline-flex items-center gap-2.5 text-[13px] font-semibold text-slate-900 dark:text-stone-100">
                  <Wind
                    className={`w-4 h-4 shrink-0 ${
                      inlineVmcMax
                        ? 'text-fuchsia-600 dark:text-fuchsia-300'
                        : 'text-slate-400 dark:text-stone-500'
                    }`}
                  />
                  <span>VMC al massimo</span>
                </span>
                <span
                  aria-hidden="true"
                  className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ${
                    inlineVmcMax
                      ? 'bg-fuchsia-600 dark:bg-fuchsia-500'
                      : 'bg-slate-200 dark:bg-spesa-control'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform duration-200 ${
                      inlineVmcMax ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </span>
              </button>

              {/* Rooms & Temperatures */}
              {isInlinePresenceMode ? (
                <ClimateRoomTempsEditor
                  mode={inlineMode}
                  rooms={inlineRooms}
                  presenceRoomTemps={inlinePresenceRoomTemps}
                  absenceRoomTemps={inlineAbsenceRoomTemps}
                  onChangeRooms={setInlineRooms}
                  onChangePresenceTemps={setInlinePresenceRoomTemps}
                  onChangeAbsenceTemps={setInlineAbsenceRoomTemps}
                  compact
                />
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-900 dark:text-stone-100 tabular-nums">
                      Stanze ({inlineRooms.length}/{HOME_ROOMS.length})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setInlineRooms(
                          inlineRooms.length === HOME_ROOMS.length
                            ? []
                            : HOME_ROOMS.map((r) => r.id)
                        )
                      }
                      className={`min-h-[38px] text-xs font-semibold ${
                        inlineMode === 'riscaldamento'
                          ? 'text-amber-700 dark:text-amber-300'
                          : 'text-sky-700 dark:text-sky-300'
                      }`}
                    >
                      {inlineRooms.length === HOME_ROOMS.length ? 'Nessuna' : 'Tutte'}
                    </button>
                  </div>
                  <div className="rounded-2xl bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border overflow-hidden divide-y divide-slate-100 dark:divide-spesa-border">
                    {HOME_ROOMS.map((room) => {
                      const active = inlineRooms.includes(room.id);
                      return (
                        <button
                          key={room.id}
                          type="button"
                          role="switch"
                          aria-checked={active}
                          onClick={() => toggleInlineRoom(room.id)}
                          className="w-full min-h-[48px] px-3.5 py-2 flex items-center justify-between gap-3 text-left transition-colors active:bg-slate-50 dark:active:bg-spesa-subtle/60"
                        >
                          <span
                            className={`text-[13.5px] truncate ${
                              active
                                ? 'font-semibold text-slate-900 dark:text-stone-100'
                                : 'font-medium text-slate-400 dark:text-stone-500'
                            }`}
                          >
                            {room.label}
                          </span>
                          <span
                            aria-hidden="true"
                            className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ${
                              active
                                ? inlineMode === 'riscaldamento'
                                  ? 'bg-amber-500 dark:bg-amber-400'
                                  : 'bg-sky-500 dark:bg-sky-400'
                                : 'bg-slate-200 dark:bg-spesa-control'
                            }`}
                          >
                            <span
                              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform duration-200 ${
                                active ? 'translate-x-5' : 'translate-x-0'
                              }`}
                            />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Notes */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-900 dark:text-stone-100">
                  Note (opzionale)
                </label>
                <input
                  type="text"
                  value={inlineNotes}
                  onChange={(e) => setInlineNotes(e.target.value)}
                  placeholder="Es. prima accensione, ospiti..."
                  className="w-full h-11 bg-slate-100/90 dark:bg-spesa-subtle rounded-xl px-3.5 text-base text-slate-900 dark:text-stone-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setShowInlineForm(false);
                    setEditingLogId(null);
                  }}
                  className="min-h-[46px] rounded-xl bg-slate-100 dark:bg-spesa-subtle text-xs font-semibold text-slate-700 dark:text-stone-200 active:scale-[0.98] transition-transform"
                >
                  Annulla
                </button>
                <button
                  type="submit"
                  disabled={inlineSaving || inlineRooms.length === 0}
                  className="min-h-[46px] rounded-xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:text-stone-950 text-xs font-bold text-white disabled:opacity-50 active:scale-[0.98] transition-transform"
                >
                  {inlineSaving
                    ? 'Salvataggio...'
                    : editingLogId
                      ? 'Salva modifiche'
                      : 'Salva accensione'}
                </button>
              </div>
            </form>
          );

          return (
            <div className="space-y-4">
              {!readOnly && copiedSession && !showInlineForm && dayLogs.length > 0 && (
                <button
                  type="button"
                  onClick={() => void pasteSessionToDay(selectedDayIso)}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 text-xs font-semibold transition-colors active:scale-[0.98]"
                >
                  <ClipboardPaste className="w-4 h-4 shrink-0" />
                  <span>
                    Incolla combinazione del {formatReadingDate(copiedSession.sourceDate)}
                  </span>
                </button>
              )}
              {dayLogs.length > 0 ? (
                dayLogs.map((log, logIdx) => {
                  const slots = getSessionTimeSlots(log);
                  const isPA = isPresenceScheduleSession(log);
                  const rowVmcMax = isVmcMaxForDate(selectedDayIso, vmcDaysMap, [log]);
                  const phaseLabel =
                    dayPhase === 'prima_accensione'
                      ? '1° Prima accensione'
                      : dayPhase === 'assestamento'
                        ? '2° Assestamento'
                        : dayPhase
                          ? 'A regime'
                          : null;
                  return showInlineForm && editingLogId === log.id ? (
                    <div key={log.id}>{inlineFormElement}</div>
                  ) : (
                    <div
                      key={log.id}
                      className={`space-y-4 ${
                        logIdx > 0 ? 'pt-4 border-t border-slate-200/80 dark:border-spesa-border' : ''
                      }`}
                    >
                      {/* Title & quiet unboxed metadata */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-0.5 min-w-0">
                          <div
                            className={`flex items-center gap-1.5 text-[15px] font-bold ${
                              log.mode === 'riscaldamento'
                                ? 'text-amber-700 dark:text-amber-300'
                                : 'text-sky-700 dark:text-sky-300'
                            }`}
                          >
                            {log.mode === 'riscaldamento' ? (
                              <Flame className="w-4 h-4 shrink-0" />
                            ) : (
                              <Snowflake className="w-4 h-4 shrink-0" />
                            )}
                            <span>
                              {log.mode === 'riscaldamento' ? 'Riscaldamento' : 'Raffrescamento'}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11.5px] text-slate-500 dark:text-stone-400">
                            <span>{isPA ? 'Presenza / Assenza' : 'Fascia unica'}</span>
                            {rowVmcMax && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-fuchsia-700 dark:text-fuchsia-300 font-medium">
                                  VMC Max
                                </span>
                              </>
                            )}
                            {phaseLabel && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                                  {phaseLabel}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                        {!isPA && (
                          <div className="text-xl font-mono font-bold tabular-nums text-slate-900 dark:text-stone-100 shrink-0">
                            {formatTargetTemp(log.targetTemp)}
                          </div>
                        )}
                      </div>

                      {/* 24h Visual Schedule Timeline */}
                      <ClimateDayTimeline24h
                        mode={log.mode}
                        slots={slots}
                        presenceLabel={isPA ? 'Presenza' : 'Acceso'}
                        absenceLabel={isPA ? 'Assenza' : 'Spento'}
                        showBreakdown
                      />

                      {/* Clean Room Temperatures Table or Unboxed List */}
                      {isPA ? (
                        <ClimateRoomTempsTable
                          mode={log.mode}
                          rooms={log.rooms}
                          presenceRoomTemps={log.presenceRoomTemps}
                          absenceRoomTemps={log.absenceRoomTemps}
                          fallbackTemp={log.targetTemp}
                        />
                      ) : (
                        <div className="space-y-1">
                          <div className="text-[11px] font-medium text-slate-400 dark:text-stone-500">
                            Stanze attive ({log.rooms.length})
                          </div>
                          <div className="text-[13px] font-medium text-slate-800 dark:text-stone-200 leading-snug">
                            {log.rooms.map((r) => ROOM_LABELS[r] || r).join(', ')}
                          </div>
                        </div>
                      )}

                      {log.notes && (
                        <div className="text-xs italic text-slate-500 dark:text-stone-400 pt-0.5">
                          {log.notes}
                        </div>
                      )}

                      {!readOnly && (
                        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-spesa-border">
                          <button
                            type="button"
                            onClick={() => copySessionFromLog(log)}
                            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 dark:bg-spesa-subtle text-xs font-semibold text-slate-700 dark:text-stone-200 active:scale-[0.98] transition-transform"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copia</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditInlineForm(log)}
                            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-500/12 dark:bg-sky-500/18 text-xs font-semibold text-sky-700 dark:text-sky-300 active:scale-[0.98] transition-transform"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Modifica</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteLog(log)}
                            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-500/10 dark:bg-rose-500/15 text-xs font-semibold text-rose-600 dark:text-rose-400 active:scale-[0.98] transition-transform"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Elimina</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              ) : (
                !showInlineForm && (
                  <div className="py-4 space-y-3 text-center">
                    <div className="text-xs text-slate-500 dark:text-stone-400">
                      Impianto climatizzazione spento in questa giornata.
                    </div>
                    {!readOnly && (
                      <div className="flex flex-col gap-2">
                        {copiedSession && (
                          <button
                            type="button"
                            onClick={() => void pasteSessionToDay(selectedDayIso)}
                            className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 text-xs font-semibold active:scale-[0.98] transition-transform"
                          >
                            <ClipboardPaste className="w-4 h-4 shrink-0" />
                            <span>
                              Incolla ({formatReadingDate(copiedSession.sourceDate)})
                            </span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openNewInlineForm(selectedDayIso)}
                          className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:text-stone-950 text-white text-xs font-bold active:scale-[0.98] transition-transform"
                        >
                          <Plus className="w-4 h-4 shrink-0" />
                          <span>Registra accensione</span>
                        </button>
                      </div>
                    )}
                  </div>
                )
              )}

              {!readOnly && showInlineForm && !editingLogId && inlineFormElement}
            </div>
          );
        })()}
      </div>
    </SwipeableSheet>
  ) : null;

  // ==================== SHEET: DELETE CONFIRMATION ====================
  const deleteSheetPortalNode = pendingDeleteLog ? (
    <SwipeableSheet
      mobileBreakpoint="always"
      disabled={deletingLog}
      onDismiss={() => setPendingDeleteLog(null)}
      backdropClassName="md:hidden fixed inset-0 z-[90] flex items-end justify-center bg-stone-950/60 backdrop-blur-[2px] animate-sheet-backdrop-in"
      sheetClassName="w-full max-w-lg rounded-t-3xl bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl space-y-4 animate-sheet-slide-up"
      ariaLabel="Attenzione: conferma eliminazione"
    >
      <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-spesa-strong mx-auto" />
      <div className="flex items-start gap-3">
        <div className="p-2.5 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 shrink-0">
          <AlertTriangle className="w-5 h-5" />
        </div>
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-slate-900 dark:text-stone-100">
            Eliminare questa accensione?
          </h3>
          <p className="text-xs text-slate-600 dark:text-stone-300 leading-relaxed">
            {pendingDeleteLog.mode === 'riscaldamento' ? 'Riscaldamento' : 'Raffrescamento'} del{' '}
            <span className="font-mono font-bold text-slate-900 dark:text-stone-100">
              {formatReadingDate(pendingDeleteLog.date)}
            </span>{' '}
            ({isPresenceScheduleSession(pendingDeleteLog)
              ? `${isAbsenceOnlySlots(getSessionTimeSlots(pendingDeleteLog)) ? 'Solo Assenza 24h' : formatSlotsSummary(getSessionTimeSlots(pendingDeleteLog))} · ${formatRoomTempGroupsCompact(pendingDeleteLog, true)}`
              : `${formatSlotsSummary(getSessionTimeSlots(pendingDeleteLog))} · ${formatTargetTemp(pendingDeleteLog.targetTemp)}`}
            ).
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200/80 dark:border-spesa-border">
        <button
          type="button"
          disabled={deletingLog}
          onClick={() => setPendingDeleteLog(null)}
          className="min-h-[46px] rounded-xl bg-slate-100 dark:bg-spesa-subtle text-xs font-semibold text-slate-700 dark:text-stone-200"
        >
          Annulla
        </button>
        <button
          type="button"
          disabled={deletingLog}
          onClick={confirmDeleteClimateLog}
          className="min-h-[46px] rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white disabled:opacity-50"
        >
          {deletingLog ? 'Eliminazione...' : 'Elimina'}
        </button>
      </div>
    </SwipeableSheet>
  ) : null;

  // ==================== PORTALED LIQUID GLASS BOTTOM YEAR + CTA CAPSULE ====================
  const bottomDockPortalNode = (
    <div
      className="md:hidden fixed left-0 right-0 bottom-0 z-[70] pointer-events-none px-4 pt-5 pb-[max(0.85rem,env(safe-area-inset-bottom))] bg-gradient-to-t from-stone-950/[0.08] via-stone-950/[0.025] to-transparent dark:from-black/45 dark:via-black/14 dark:to-transparent"
      style={{ transform: 'translate3d(0, 0, 0)' }}
    >
      <div className="w-full max-w-lg mx-auto pointer-events-auto rounded-full backdrop-blur-2xl backdrop-saturate-[190%] bg-gradient-to-b from-white/88 via-white/76 to-white/70 dark:from-spesa-strong/76 dark:via-spesa-subtle/70 dark:to-spesa-card/82 border border-white/95 dark:border-white/[0.24] ring-1 ring-slate-900/[0.09] dark:ring-black/35 shadow-[0_14px_34px_-6px_rgba(15,23,42,0.24),0_4px_12px_-2px_rgba(15,23,42,0.10),inset_0_1.5px_0_rgba(255,255,255,0.96),inset_0_-1px_0_rgba(15,23,42,0.05)] dark:shadow-[0_16px_38px_-6px_rgba(0,0,0,0.80),0_4px_14px_-2px_rgba(0,0,0,0.45),inset_0_1.5px_0_rgba(255,255,255,0.22),inset_0_-1px_0_rgba(0,0,0,0.35)] px-2 py-1.5 flex items-center justify-between gap-2 overflow-hidden">
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            disabled={!canPrevYear}
            onClick={() => {
              if (!canPrevYear) return;
              triggerHaptic('light');
              onSelectYear(availableYears[currentYearIdx - 1]);
            }}
            aria-label="Anno precedente"
            className="w-9 h-9 rounded-full inline-flex items-center justify-center text-slate-700 dark:text-stone-200 hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-30 active:scale-90 transition-all"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setActiveSheet('year');
            }}
            aria-label={`Anno selezionato ${selectedYear}, tocca per scegliere`}
            className="min-h-[36px] px-3 rounded-full bg-emerald-500/15 dark:bg-emerald-400/20 border border-emerald-500/25 dark:border-emerald-300/25 text-emerald-800 dark:text-emerald-200 font-mono text-sm font-bold tabular-nums inline-flex items-center gap-1 active:scale-95 transition-transform"
          >
            <span>{selectedYear}</span>
            <ChevronDown className="w-3.5 h-3.5 opacity-75" />
          </button>

          <button
            type="button"
            disabled={!canNextYear}
            onClick={() => {
              if (!canNextYear) return;
              triggerHaptic('light');
              onSelectYear(availableYears[currentYearIdx + 1]);
            }}
            aria-label="Anno successivo"
            className="w-9 h-9 rounded-full inline-flex items-center justify-center text-slate-700 dark:text-stone-200 hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-30 active:scale-90 transition-all"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {!readOnly ? (
          <button
            type="button"
            onClick={() => {
              const targetIso =
                selectedYear === now.getFullYear()
                  ? todayIso
                  : `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-01`;
              openDayInspector(targetIso, true);
            }}
            className="min-h-[38px] px-3.5 rounded-full bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:text-stone-950 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs active:scale-95 transition-all shrink-0"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>Registra oggi</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              onNavigate('domotica');
            }}
            className="min-h-[38px] px-3.5 rounded-full bg-slate-900/90 hover:bg-slate-900 dark:bg-white/92 dark:hover:bg-white text-white dark:text-stone-950 text-xs font-bold inline-flex items-center gap-1.5 shadow-xs active:scale-95 transition-all shrink-0"
          >
            <span>Domotica</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="md:hidden space-y-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))]">
      {/* ==================== CLEAN 1-ROW NATIVE MOBILE HEADER ==================== */}
      <header className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-stone-100 leading-none truncate">
          Consumi
        </h1>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setActiveSheet('section');
            }}
            aria-label={`Vista selezionata: ${activeSection}. Tocca per cambiare`}
            className="min-h-[44px] max-w-[168px] px-3 rounded-xl border border-emerald-300/80 dark:border-emerald-500/35 bg-emerald-50/90 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 text-xs font-bold uppercase tracking-wide inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-[0.97] transition-all"
          >
            <span className="truncate">
              {activeSection === 'principali'
                ? `${selectedYear}`
                : activeSection === 'mappa'
                  ? 'Calendario'
                  : activeSection === 'classifica'
                    ? 'Classifica'
                    : activeSection === 'accensioni'
                      ? 'Accensioni'
                      : MONTHS_SHORT_IT[selectedMonth]}
            </span>
            <ChevronDown className="w-3.5 h-3.5 opacity-75 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setActiveSheet('settings');
            }}
            aria-label="Impostazioni Consumi"
            className="relative w-11 h-11 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-slate-800 dark:text-stone-100 inline-flex items-center justify-center shrink-0 active:scale-[0.97] transition-transform"
          >
            <Settings className="w-[18px] h-[18px] text-slate-600 dark:text-stone-300 shrink-0" />
            {activeSettingsCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-600 dark:bg-emerald-500 text-white dark:text-stone-950 text-[10px] font-bold tabular-nums inline-flex items-center justify-center leading-none">
                {activeSettingsCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* ==================== ACCESS UNLOCK BANNER ==================== */}
      <AccessUnlockBanner
        warmSurface
        isSignedIn={!readOnly}
        isGmailConnected={isGmailConnected}
        onSignIn={onSignIn}
        onConnectGmail={onConnectGmail}
        pageName="Consumi Annuali"
        unlockedFeatures={[
          'Attiva/spegni Autopilot Clima giornaliero',
          'Registra o modifica accensioni e fasce su qualsiasi giorno',
        ]}
        gmailFeatures={['Importazione automatica dati e-distribuzione dalla INBOX']}
      />

      {/* ==================== 4 KPI CARDS (GRIGLIA / ELENCO) ==================== */}
      {showKpis && (
      <section className="space-y-2">
        {layoutMode === 'grid' ? (
          <div className="grid grid-cols-2 gap-2.5">
            {kpiCards.map((card) => (
              <button
                key={card.id}
                type="button"
                onClick={card.onClick}
                className={`relative overflow-hidden min-h-[132px] rounded-2xl border ${card.surfaceClass} px-3 pt-7 pb-3 flex flex-col items-center justify-between text-center active:scale-[0.96] transition-all touch-manipulation select-none`}
              >
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-0 left-0 z-10 max-w-[78%] truncate rounded-br-xl border-b border-r px-2 py-1 text-[10px] font-bold uppercase tracking-wide leading-none tabular-nums ${card.cornerClass}`}
                >
                  {card.cornerLabel}
                </span>

                <EnergyMetricArt kind={card.id} className="w-11 h-11" />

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
              </button>
            ))}
          </div>
        ) : (
          <div className="space-y-1.5">
            {kpiCards.map((card) => (
              <button
                key={card.id}
                type="button"
                onClick={card.onClick}
                className={`w-full min-h-[68px] rounded-2xl border ${card.surfaceClass} px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:scale-[0.985] transition-all touch-manipulation select-none`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <EnergyMetricArt kind={card.id} className="w-10 h-10 shrink-0" />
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
              </button>
            ))}
          </div>
        )}
      </section>
      )}

      {/* Section switcher & year selector moved into header pill and Impostazioni */}

      {/* ==================== CLIMATE AUTOPILOT CARD ==================== */}
      {showAutopilot &&
        activeSection === 'principali' &&
        onActivateAutopilot &&
        onTurnOffAutopilot && (
          <ClimateAutopilotCard
            autopilot={climateAutopilot}
            todaySessions={todaySessions}
            todayVmcMax={todayVmcMax}
            readOnly={readOnly}
            onActivateAutopilot={onActivateAutopilot}
            onTurnOffAutopilot={onTurnOffAutopilot}
          />
        )}

      {/* ==================== MAPPA / CALENDARIO & BARRE ==================== */}
      {isMapVisible && (
        <section className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} p-4 space-y-4`}>
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200/80 dark:border-spesa-border">
            <div className="min-w-0">
              <h2 className="text-[15.5px] font-bold text-slate-900 dark:text-stone-100">
                Mappa {selectedYear}
              </h2>
              <p className="text-xs text-slate-500 dark:text-stone-400">
                Tocca un giorno per dettagli e accensioni
              </p>
            </div>

            <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border rounded-xl text-xs shrink-0">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setMapViewMode('grid');
                }}
                className={`min-h-[38px] px-2.5 rounded-lg inline-flex items-center gap-1 font-semibold transition-colors ${
                  mapViewMode === 'grid'
                    ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-stone-950'
                    : 'text-slate-600 dark:text-stone-300'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Mese</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setMapViewMode('bars');
                }}
                className={`min-h-[38px] px-2.5 rounded-lg inline-flex items-center gap-1 font-semibold transition-colors ${
                  mapViewMode === 'bars'
                    ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-stone-950'
                    : 'text-slate-600 dark:text-stone-300'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Barre</span>
              </button>
            </div>
          </div>

          {highlightedComboKeys.length > 0 && (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-xs text-emerald-800 dark:text-emerald-200 font-semibold">
              <span className="truncate">
                Evidenziato:{' '}
                {highlightedComboKeys
                  .map((k) =>
                    k === '__OFF__'
                      ? 'Spento (OFF)'
                      : `Combo ${comboMetaByKey.get(k)?.code ?? ''}`
                  )
                  .join(', ')}
              </span>
              <button
                type="button"
                onClick={() => setHighlightedComboKeys([])}
                className="min-h-[32px] px-2 rounded-lg bg-white/70 dark:bg-spesa-card text-[11px] font-bold shrink-0"
              >
                Mostra tutti
              </button>
            </div>
          )}

          {/* Month Switcher + Summary */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              aria-label="Mese precedente"
              onClick={() => {
                triggerHaptic('light');
                setSelectedMonth((m) => (m + 11) % 12);
              }}
              className="w-11 h-11 flex items-center justify-center rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50 dark:bg-spesa-canvas text-slate-700 dark:text-stone-200 active:scale-95 transition-transform shrink-0"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="text-center min-w-0">
              <div className="text-sm font-bold text-slate-900 dark:text-stone-100">
                {MONTHS_IT[selectedMonth]} {selectedYear}
              </div>
              <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-stone-400 truncate">
                {(() => {
                  const mt = monthlyTotals[selectedMonth];
                  const offAvg =
                    mt.offCount > 0 ? `${(mt.offKwh / mt.offCount).toFixed(1)}` : '—';
                  const onAvg =
                    mt.onRealCount > 0
                      ? `${(mt.onRealKwh / mt.onRealCount).toFixed(1)}`
                      : '—';
                  return `OFF ${offAvg} · ON Real. ${onAvg} kWh/g`;
                })()}
              </div>
            </div>

            <button
              type="button"
              aria-label="Mese successivo"
              onClick={() => {
                triggerHaptic('light');
                setSelectedMonth((m) => (m + 1) % 12);
              }}
              className="w-11 h-11 flex items-center justify-center rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50 dark:bg-spesa-canvas text-slate-700 dark:text-stone-200 active:scale-95 transition-transform shrink-0"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Month Horizontal Scroller */}
          <div className="-mx-1 px-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="inline-flex items-center gap-1 min-w-max">
              {MONTHS_SHORT_IT.map((mLabel, mIdx) => {
                const monthChart = annualMonthlyCharts[mIdx];
                const hasMatch =
                  highlightedComboKeys.length > 0 &&
                  Boolean(
                    monthChart?.data.some((entry) => {
                      const dayClimate = climateByDate.get(entry.iso);
                      const hasClimate = Boolean(dayClimate && dayClimate.length > 0);
                      return hasClimate
                        ? highlightedComboKeys.includes(getDayComboKey(dayClimate!))
                        : entry.hasData && highlightedComboKeys.includes('__OFF__');
                    })
                  );

                return (
                  <button
                    key={mLabel}
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setSelectedMonth(mIdx);
                    }}
                    className={`inline-flex items-center gap-1 min-h-[38px] px-3 py-1 text-xs font-mono font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 ${
                      selectedMonth === mIdx
                        ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-stone-950'
                        : monthChart?.hasReadings
                          ? 'bg-slate-100 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200'
                          : 'text-slate-400 dark:text-stone-500'
                    }`}
                  >
                    <span>{mLabel}</span>
                    {hasMatch && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          selectedMonth === mIdx
                            ? 'bg-white dark:bg-stone-950'
                            : 'bg-emerald-500'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {mapViewMode === 'grid' ? (
            <>
              {/* 7-Column Italian Calendar Grid */}
              {(() => {
                const daysCount = getDaysInMonth(selectedYear, selectedMonth);
                const mm = String(selectedMonth + 1).padStart(2, '0');
                const firstWeekdayMon0 =
                  (new Date(Date.UTC(selectedYear, selectedMonth, 1)).getUTCDay() + 6) % 7;

                return (
                  <div className="space-y-1.5">
                    <div className="grid grid-cols-7 gap-1.5 text-[11px] font-semibold text-slate-400 dark:text-stone-500 text-center">
                      <div>Lun</div>
                      <div>Mar</div>
                      <div>Mer</div>
                      <div>Gio</div>
                      <div>Ven</div>
                      <div>Sab</div>
                      <div>Dom</div>
                    </div>
                    <div className="grid grid-cols-7 gap-1.5">
                      {Array.from({ length: firstWeekdayMon0 }, (_, i) => (
                        <div key={`pad-${i}`} className="min-h-[54px]" />
                      ))}
                      {Array.from({ length: daysCount }, (_, dIdx) => {
                        const dayNum = dIdx + 1;
                        const iso = `${selectedYear}-${mm}-${String(dayNum).padStart(2, '0')}`;
                        const r = readingsByDate.get(iso);
                        const dayClimate = climateByDate.get(iso);
                        const hasClimate = Boolean(dayClimate && dayClimate.length > 0);
                        const climateMode = dayClimate?.[0]?.mode;
                        const dayPhase = phaseByDate.get(iso);
                        const dayComboKey =
                          dayClimate && dayClimate.length > 0
                            ? getDayComboKey(dayClimate)
                            : undefined;
                        const comboMeta = dayComboKey
                          ? comboMetaByKey.get(dayComboKey)
                          : undefined;
                        const dayVmcMax = isVmcMaxForDate(iso, vmcDaysMap, dayClimate);
                        const isVmcOnlyOff = !hasClimate && dayVmcMax;
                        const isPicked = selectedDayIso === iso;
                        const hasData = Boolean(r) || hasClimate || dayVmcMax;
                        const matchesHighlightedCombo =
                          highlightedComboKeys.length > 0 &&
                          (hasClimate
                            ? Boolean(
                                dayComboKey && highlightedComboKeys.includes(dayComboKey)
                              )
                            : Boolean(r) && highlightedComboKeys.includes('__OFF__'));
                        const dimmedByComboHighlight =
                          highlightedComboKeys.length > 0 && !matchesHighlightedCombo;

                        return (
                          <button
                            key={iso}
                            type="button"
                            onClick={() => openDayInspector(iso)}
                            className={`relative min-h-[54px] rounded-xl p-1 flex flex-col items-center justify-between text-center transition-all active:scale-95 ${getMobileHeatSurface(
                              r?.totalKwh
                            )} ${
                              hasClimate
                                ? `${
                                    dayPhase === 'prima_accensione'
                                      ? 'border-2 border-dashed'
                                      : dayPhase === 'assestamento'
                                        ? 'border-2 border-dotted'
                                        : 'border-2 border-solid'
                                  } ${
                                    climateMode === 'riscaldamento'
                                      ? 'border-amber-400'
                                      : 'border-cyan-400'
                                  }`
                                : isVmcOnlyOff
                                  ? 'border-2 border-dashed border-fuchsia-400/80'
                                  : 'border border-slate-200/70 dark:border-spesa-border'
                            } ${
                              matchesHighlightedCombo
                                ? 'ring-2 ring-emerald-500 dark:ring-emerald-300 z-10'
                                : isPicked
                                  ? 'ring-2 ring-sky-600 dark:ring-white z-10'
                                  : ''
                            } ${
                              dimmedByComboHighlight
                                ? 'opacity-25'
                                : hasData
                                  ? 'opacity-100'
                                  : 'opacity-55'
                            }`}
                          >
                            <span className="text-[10px] font-semibold opacity-75 leading-none self-start pl-0.5 tabular-nums">
                              {dayNum}
                            </span>
                            <span className="text-[11px] font-mono font-bold tabular-nums leading-tight">
                              {r ? r.totalKwh.toFixed(1) : '·'}
                            </span>
                            <span className="h-1 w-full rounded-full overflow-hidden flex items-center justify-center">
                              {hasClimate && dayPhase === 'prima_accensione' && (
                                <span className="w-full h-full bg-rose-500 dark:bg-rose-400" />
                              )}
                              {hasClimate && dayPhase === 'assestamento' && (
                                <span className="w-full h-full bg-amber-500 dark:bg-amber-300" />
                              )}
                            </span>
                            {hasClimate && comboMeta && (
                              <span
                                className={`absolute -top-1 -right-1 w-4 h-4 rounded-full ring-2 ring-white dark:ring-spesa-card text-[9px] font-sans font-extrabold flex items-center justify-center leading-none ${comboMeta.badgeClass}`}
                              >
                                {comboMeta.code}
                              </span>
                            )}
                            {dayVmcMax && (
                              <span className="absolute bottom-1 right-1 w-2 h-2 rounded-full bg-fuchsia-500 dark:bg-fuchsia-400" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {showMapLegend && (
                <div className="pt-2 border-t border-slate-200/80 dark:border-spesa-border flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-slate-600 dark:text-stone-300">
                  <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-300 font-medium">
                    <span className="w-2.5 h-2.5 rounded-xs border-2 border-amber-400" />
                    Riscald. ON
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-cyan-700 dark:text-cyan-300 font-medium">
                    <span className="w-2.5 h-2.5 rounded-xs border-2 border-cyan-400" />
                    Raffresc. ON
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-fuchsia-700 dark:text-fuchsia-300 font-medium">
                    <span className="w-2 h-2 rounded-full bg-fuchsia-500" />
                    VMC Max
                  </span>
                  <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-300">
                    <span className="w-2.5 h-1 rounded-full bg-rose-500" />
                    1° Avvio
                  </span>
                  <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-200">
                    <span className="w-2.5 h-1 rounded-full bg-amber-400" />
                    2° Assest.
                  </span>
                </div>
              )}

              {/* Compact 12-month mini grid */}
              <div className="pt-2 border-t border-slate-200/80 dark:border-spesa-border space-y-2">
                <div className="text-[11px] font-semibold text-slate-500 dark:text-stone-400">
                  Medie mesi {selectedYear} (tocca per cambiare)
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {MONTHS_SHORT_IT.map((mLabel, mIdx) => {
                    const mt = monthlyTotals[mIdx];
                    const active = mIdx === selectedMonth;
                    return (
                      <button
                        key={mLabel}
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          setSelectedMonth(mIdx);
                        }}
                        className={`px-2.5 py-2 rounded-xl border text-left transition-colors ${
                          active
                            ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-300 dark:border-emerald-500/40'
                            : 'bg-slate-50 dark:bg-spesa-canvas/65 border-slate-200/80 dark:border-spesa-border'
                        }`}
                      >
                        <div className="text-[11px] font-bold text-slate-900 dark:text-stone-100">
                          {mLabel}
                        </div>
                        <div className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-stone-400 truncate">
                          OFF {mt.offCount > 0 ? (mt.offKwh / mt.offCount).toFixed(1) : '—'} · ON{' '}
                          <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                            {mt.onRealCount > 0 ? (mt.onRealKwh / mt.onRealCount).toFixed(1) : '—'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            (() => {
              const activeChart =
                annualMonthlyCharts[selectedMonth] ?? annualMonthlyCharts[0];
              const handleBarTap = (index: number) => {
                const row = activeChart.data[index];
                if (!row || !row.hasData) return;
                openDayInspector(row.iso);
              };

              return (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-3 font-medium text-slate-700 dark:text-stone-300">
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-xs bg-rose-500" />
                        F1
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-xs bg-amber-400" />
                        F2
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-xs bg-sky-400" />
                        F3
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowFasciaInfo((v) => !v)}
                      className="min-h-[34px] px-2.5 rounded-xl bg-slate-100 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200 font-semibold inline-flex items-center gap-1"
                    >
                      <Info className="w-3.5 h-3.5" />
                      <span>Fasce F1/F2/F3</span>
                    </button>
                  </div>

                  {showFasciaInfo && (
                    <div className="rounded-xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border p-3 text-[11px] text-slate-600 dark:text-stone-300 space-y-1.5">
                      <div>
                        <strong className="text-rose-700 dark:text-rose-300">F1 Punta:</strong> Lun–Ven 08:00–19:00
                      </div>
                      <div>
                        <strong className="text-amber-700 dark:text-amber-300">F2 Intermedia:</strong> Lun–Ven 07–08 / 19–23 e Sab 07–23
                      </div>
                      <div>
                        <strong className="text-sky-700 dark:text-sky-300">F3 Fuori punta:</strong> Notte 23–07, Domenica e festivi
                      </div>
                    </div>
                  )}

                  <div className="h-52">
                    {loading ? (
                      <div className="h-full w-full bg-slate-200/75 dark:bg-spesa-subtle/60 rounded-xl animate-pulse" />
                    ) : !activeChart.hasReadings ? (
                      <div className="h-full flex items-center justify-center rounded-xl border border-dashed border-slate-300 dark:border-spesa-border-strong text-xs text-slate-500">
                        Nessun consumo registrato per {activeChart.monthName}.
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={activeChart.data}
                          margin={{ top: 8, right: 4, left: -10, bottom: 0 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="var(--chart-grid)"
                            vertical={false}
                          />
                          <XAxis
                            dataKey="day"
                            tick={{ fontSize: 10, fill: 'var(--chart-tick)' }}
                            axisLine={{ stroke: 'var(--chart-grid)' }}
                            tickLine={false}
                          />
                          <YAxis
                            width={42}
                            domain={fixedYAxisMax ? [0, 30] : [0, 'auto']}
                            allowDataOverflow={fixedYAxisMax}
                            tick={{ fontSize: 10, fill: 'var(--chart-tick)' }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <Tooltip content={(props) => renderDailyTooltip(props)} />
                          <Bar
                            dataKey="F1"
                            stackId="a"
                            fill="#F43F5E"
                            isAnimationActive={false}
                            onClick={(_d, i) => handleBarTap(i)}
                          >
                            {activeChart.data.map((entry) => {
                              const dayClimate = climateByDate.get(entry.iso);
                              const hasClimate = Boolean(dayClimate && dayClimate.length > 0);
                              const matches =
                                highlightedComboKeys.length === 0 ||
                                (hasClimate
                                  ? highlightedComboKeys.includes(getDayComboKey(dayClimate!))
                                  : entry.hasData && highlightedComboKeys.includes('__OFF__'));
                              return <Cell key={entry.iso} fillOpacity={matches ? 1 : 0.18} />;
                            })}
                          </Bar>
                          <Bar
                            dataKey="F2"
                            stackId="a"
                            fill="#FBBF24"
                            isAnimationActive={false}
                            onClick={(_d, i) => handleBarTap(i)}
                          >
                            {activeChart.data.map((entry) => {
                              const dayClimate = climateByDate.get(entry.iso);
                              const hasClimate = Boolean(dayClimate && dayClimate.length > 0);
                              const matches =
                                highlightedComboKeys.length === 0 ||
                                (hasClimate
                                  ? highlightedComboKeys.includes(getDayComboKey(dayClimate!))
                                  : entry.hasData && highlightedComboKeys.includes('__OFF__'));
                              return <Cell key={entry.iso} fillOpacity={matches ? 1 : 0.18} />;
                            })}
                          </Bar>
                          <Bar
                            dataKey="F3"
                            stackId="a"
                            fill="#38BDF8"
                            radius={[3, 3, 0, 0]}
                            isAnimationActive={false}
                            onClick={(_d, i) => handleBarTap(i)}
                          >
                            {activeChart.data.map((entry) => {
                              const dayClimate = climateByDate.get(entry.iso);
                              const hasClimate = Boolean(dayClimate && dayClimate.length > 0);
                              const matches =
                                highlightedComboKeys.length === 0 ||
                                (hasClimate
                                  ? highlightedComboKeys.includes(getDayComboKey(dayClimate!))
                                  : entry.hasData && highlightedComboKeys.includes('__OFF__'));
                              return <Cell key={entry.iso} fillOpacity={matches ? 1 : 0.18} />;
                            })}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </div>

                  {fixedYAxisMax && monthMaxDayKwh > 30 && (
                    <div className="text-[11px] font-mono text-amber-700 dark:text-amber-300">
                      Picco reale {monthMaxDayKwh.toFixed(1)} kWh superiore a scala fissa 30 kWh
                    </div>
                  )}
                </div>
              );
            })()
          )}
        </section>
      )}

      {/* ==================== CLASSIFICA COMBINAZIONI ==================== */}
      {isClassificaVisible && (
        <section className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} p-4 space-y-3.5`}>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-[15.5px] font-bold text-slate-900 dark:text-stone-100 flex items-center gap-2">
                <Trophy className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Classifica Combinazioni</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-stone-400 mt-0.5">
                Tocca per evidenziare i giorni sul calendario
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border rounded-xl text-xs">
            {(
              [
                { id: 'all', label: 'Tutte' },
                { id: 'riscaldamento', label: 'Risc.' },
                { id: 'raffrescamento', label: 'Raffr.' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setRankingFilter(opt.id);
                }}
                className={`min-h-[38px] rounded-lg font-semibold transition-colors ${
                  rankingFilter === opt.id
                    ? 'bg-white dark:bg-spesa-card text-slate-900 dark:text-stone-50 shadow-xs'
                    : 'text-slate-600 dark:text-stone-400'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            {offDaySummary.allCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  setHighlightedComboKeys((prev) =>
                    prev.includes('__OFF__') ? [] : ['__OFF__']
                  );
                }}
                className={`w-full text-left rounded-2xl border p-3.5 space-y-1.5 transition-all active:scale-[0.985] ${
                  highlightedComboKeys.includes('__OFF__')
                    ? 'border-emerald-500 bg-emerald-500/10 dark:bg-emerald-500/15'
                    : 'border-slate-200/80 dark:border-spesa-border bg-slate-50/80 dark:bg-spesa-canvas/65'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-stone-100">
                    <Power className="w-4 h-4 text-slate-500 shrink-0" />
                    <span>OFF · Impianto Spento</span>
                  </div>
                  <span className="font-mono text-sm font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                    {offDaySummary.cleanAvgKwh !== null
                      ? `${offDaySummary.cleanAvgKwh.toFixed(2)} kWh/g`
                      : '—'}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 dark:text-stone-400">
                  Base casa (ACS + elettrodomestici) · {offDaySummary.cleanCount}g puliti
                  {offDaySummary.vmcCount > 0 &&
                    ` · +${offDaySummary.vmcCount}g VMC Max (${offDaySummary.vmcAvgKwh!.toFixed(1)} kWh/g)`}
                </div>
              </button>
            )}

            {combinationRanking.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500 dark:text-stone-400">
                Nessuna combinazione disponibile per il {selectedYear}.
              </div>
            ) : (
              combinationRanking.map((combo) => {
                const isBest = combo.rank === 1;
                const bestMetric =
                  combinationRanking[0].realisticAvgKwh ?? combinationRanking[0].avgKwh;
                const currentMetric = combo.realisticAvgKwh ?? combo.avgKwh;
                const diffKwh = currentMetric - bestMetric;
                const isHighlighted = highlightedComboKeys.includes(combo.key);
                const durationLabel = formatDurationCompact(
                  getTotalSlotsDurationHours(combo.slots)
                );
                const meta = comboMetaByKey.get(combo.key);

                return (
                  <button
                    key={combo.key}
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      setHighlightedComboKeys((prev) =>
                        prev.includes(combo.key) ? [] : [combo.key]
                      );
                    }}
                    className={`w-full text-left rounded-2xl border p-3.5 space-y-2 transition-all active:scale-[0.985] ${
                      isHighlighted
                        ? 'border-emerald-500 bg-emerald-500/12 dark:bg-emerald-500/18'
                        : isBest
                          ? CARD_SURFACE_EMERALD
                          : 'border-slate-200/80 dark:border-spesa-border bg-slate-50/75 dark:bg-spesa-canvas/65'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {meta && (
                          <span
                            className={`w-5 h-5 rounded-full text-[10px] font-extrabold flex items-center justify-center shrink-0 ${meta.badgeClass}`}
                          >
                            {meta.code}
                          </span>
                        )}
                        <span
                          className={`text-xs font-bold ${
                            isBest
                              ? 'text-emerald-700 dark:text-emerald-300'
                              : 'text-slate-700 dark:text-stone-200'
                          }`}
                        >
                          {isBest ? '#1 Migliore' : `#${combo.rank}`}
                        </span>
                        <span aria-hidden="true" className="text-slate-300 dark:text-stone-600">
                          ·
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold ${
                            combo.mode === 'riscaldamento'
                              ? 'text-amber-700 dark:text-amber-300'
                              : 'text-sky-700 dark:text-sky-300'
                          }`}
                        >
                          {combo.mode === 'riscaldamento' ? (
                            <Flame className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <Snowflake className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span>
                            {combo.mode === 'riscaldamento' ? 'Risc.' : 'Raffr.'}
                          </span>
                        </span>
                      </div>

                      <div className="text-right font-mono tabular-nums shrink-0">
                        {combo.realisticAvgKwh !== null ? (
                          <div>
                            <span
                              className={`text-sm font-bold ${
                                isBest
                                  ? 'text-emerald-700 dark:text-emerald-300'
                                  : 'text-sky-700 dark:text-sky-400'
                              }`}
                            >
                              {combo.realisticAvgKwh.toFixed(2)} kWh/g
                            </span>
                            {!isBest && diffKwh > 0.05 && (
                              <div className="text-[10px] text-rose-600 dark:text-rose-400">
                                +{diffKwh.toFixed(1)} vs #1
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs font-sans text-amber-700 dark:text-amber-300">
                            Avvio ({combo.avgKwh.toFixed(1)} kWh/g)
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                      <span className="font-mono font-bold text-slate-900 dark:text-stone-100 tabular-nums">
                        {combo.isPresenceSchedule
                          ? `Pres./Ass. (~${combo.targetTemp.toFixed(1)}°)`
                          : formatTargetTemp(combo.targetTemp)}
                      </span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-stone-600">
                        ·
                      </span>
                      <span className="font-mono text-slate-700 dark:text-stone-300 tabular-nums">
                        {isAbsenceOnlySlots(combo.slots)
                          ? 'Solo Assenza (24h)'
                          : combo.isAllDay
                            ? combo.isPresenceSchedule
                              ? 'Presenza 24h'
                              : '24h'
                            : `${combo.isPresenceSchedule ? 'Pres. ' : ''}${formatSlotsSummary(combo.slots)}${
                                durationLabel
                                  ? ` (${durationLabel}${
                                      combo.isPresenceSchedule
                                        ? ` / ${formatDurationCompact(getAbsenceDurationHours(combo.slots))} ass.`
                                        : ''
                                    })`
                                  : ''
                              }`}
                      </span>
                    </div>

                    {combo.isPresenceSchedule ? (
                      <div className="space-y-1">
                        <RoomTempGroupsSummary
                          mode={combo.mode}
                          rooms={combo.rooms}
                          presenceRoomTemps={combo.presenceRoomTemps}
                          absenceRoomTemps={combo.absenceRoomTemps}
                          fallbackTemp={combo.targetTemp}
                          compact
                        />
                        <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-stone-400">
                          {combo.monthsList.join(', ')} ({combo.daysCount}g
                          {combo.realisticDaysCount > 0
                            ? `, ${combo.realisticDaysCount} a regime`
                            : ''}
                          )
                        </div>
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-500 dark:text-stone-400">
                        {combo.rooms.map((r) => ROOM_LABELS[r] || r).join(', ')} ·{' '}
                        <span className="font-mono tabular-nums">
                          {combo.monthsList.join(', ')} ({combo.daysCount}g
                          {combo.realisticDaysCount > 0
                            ? `, ${combo.realisticDaysCount} a regime`
                            : ''}
                          )
                        </span>
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* ==================== ACCENSIONI NEASMART ==================== */}
      {isAccensioniVisible && (
        <section className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} p-4 space-y-3`}>
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200/80 dark:border-spesa-border">
            <div className="min-w-0">
              <h2 className="text-[15.5px] font-bold text-slate-900 dark:text-stone-100">
                Accensioni {selectedYear}
              </h2>
              <p className="text-xs text-slate-500 dark:text-stone-400">
                {sortedYearClimateLogs.length} giornate registrate
              </p>
            </div>
            {!readOnly && (
              <button
                type="button"
                onClick={() => openDayInspector(todayIso, true)}
                className="min-h-[40px] px-3 rounded-xl bg-emerald-600 dark:bg-emerald-500 dark:text-stone-950 text-white text-xs font-bold inline-flex items-center gap-1 shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Nuova</span>
              </button>
            )}
          </div>

          {sortedYearClimateLogs.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500 dark:text-stone-400">
              Nessuna accensione registrata nel {selectedYear}.
            </div>
          ) : (
            <div className="space-y-2">
              {sortedYearClimateLogs.map((log) => {
                const dayReading = readingsByDate.get(log.date);
                const phase = phaseByDate.get(log.date);
                const slots = getSessionTimeSlots(log);
                const rowVmcMax = isVmcMaxForDate(log.date, vmcDaysMap, [log]);

                return (
                  <div
                    key={log.id}
                    onClick={() => openDayInspector(log.date)}
                    className="rounded-2xl bg-slate-50/85 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border p-3.5 space-y-1.5 cursor-pointer active:scale-[0.985] transition-transform"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono font-bold text-slate-900 dark:text-stone-100 tabular-nums">
                          {formatReadingDate(log.date)}
                        </span>
                        <span aria-hidden="true" className="text-slate-300 dark:text-stone-600">
                          ·
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            log.mode === 'riscaldamento'
                              ? 'text-amber-700 dark:text-amber-300'
                              : 'text-sky-700 dark:text-sky-300'
                          }`}
                        >
                          {log.mode === 'riscaldamento' ? (
                            <Flame className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <Snowflake className="w-3.5 h-3.5 shrink-0" />
                          )}
                          {log.mode === 'riscaldamento' ? 'Risc.' : 'Raffr.'}
                        </span>
                      </div>

                      <div className="text-right font-mono tabular-nums text-xs">
                        {dayReading ? (
                          <span className="font-bold text-sky-700 dark:text-sky-400">
                            {dayReading.totalKwh.toFixed(2)} kWh
                            <span className="text-slate-500 font-normal">
                              {' '}
                              · € {dayReading.estimatedCostEur.toFixed(2)}
                            </span>
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                      <span className="font-mono font-bold text-slate-900 dark:text-stone-100 tabular-nums">
                        {isPresenceScheduleSession(log)
                          ? `Pres./Ass. (~${log.targetTemp.toFixed(1)}°)`
                          : formatTargetTemp(log.targetTemp)}
                      </span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-stone-600">
                        ·
                      </span>
                      <span className="font-mono text-slate-700 dark:text-stone-300 tabular-nums">
                        {isAbsenceOnlySlots(slots)
                          ? 'Assenza 24h'
                          : isAllDaySlots(slots)
                            ? isPresenceScheduleSession(log)
                              ? 'Pres. 24h'
                              : '24h'
                            : `${isPresenceScheduleSession(log) ? 'Pres. ' : ''}${formatSlotsSummary(slots)}`}
                      </span>
                      {rowVmcMax && (
                        <span className="text-fuchsia-700 dark:text-fuchsia-300 font-semibold">
                          · VMC Max
                        </span>
                      )}
                      {phase && (
                        <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                          ·{' '}
                          {phase === 'prima_accensione'
                            ? 'Prima accensione'
                            : phase === 'assestamento'
                              ? 'Assestamento'
                              : 'A regime'}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-stone-400">
                      <span className="truncate">
                        {isPresenceScheduleSession(log)
                          ? formatRoomTempGroupsCompact(log, true)
                          : log.rooms.map((r) => ROOM_LABELS[r] || r).join(', ')}
                      </span>
                      {!readOnly && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPendingDeleteLog(log);
                          }}
                          aria-label="Elimina accensione"
                          className="w-10 h-10 -mr-1.5 inline-flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-500 shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ==================== DETTAGLIO MENSILE ==================== */}
      {isMeseVisible && (
        <section className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} p-4 space-y-3.5`}>
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200/80 dark:border-spesa-border">
            <div className="min-w-0">
              <h2 className="text-[15.5px] font-bold text-slate-900 dark:text-stone-100">
                {MONTHS_IT[selectedMonth]} {selectedYear}
              </h2>
              <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-stone-400">
                {monthStats.totalKwh.toFixed(1)} kWh · € {monthStats.totalCost.toFixed(2)}
              </p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                aria-label="Mese precedente"
                onClick={() => {
                  triggerHaptic('light');
                  setSelectedMonth((m) => (m + 11) % 12);
                }}
                className="w-10 h-10 flex items-center justify-center rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50 dark:bg-spesa-canvas text-slate-700 dark:text-stone-200"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Mese successivo"
                onClick={() => {
                  triggerHaptic('light');
                  setSelectedMonth((m) => (m + 1) % 12);
                }}
                className="w-10 h-10 flex items-center justify-center rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50 dark:bg-spesa-canvas text-slate-700 dark:text-stone-200"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Monthly Bars */}
          <div className="h-44">
            {loading ? (
              <div className="h-full w-full bg-slate-200/75 dark:bg-spesa-subtle/60 rounded-xl animate-pulse" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={dailyChartData}
                  margin={{ top: 6, right: 4, left: -12, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--chart-grid)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="day"
                    tick={{ fontSize: 10, fill: 'var(--chart-tick)' }}
                    axisLine={{ stroke: 'var(--chart-grid)' }}
                    tickLine={false}
                  />
                  <YAxis
                    width={40}
                    domain={fixedYAxisMax ? [0, 30] : [0, 'auto']}
                    allowDataOverflow={fixedYAxisMax}
                    tick={{ fontSize: 10, fill: 'var(--chart-tick)' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={(props) => renderDailyTooltip(props)} />
                  <Bar
                    dataKey="F1"
                    stackId="a"
                    fill="#F43F5E"
                    onClick={(_d, i) => {
                      const row = dailyChartData[i];
                      if (row?.hasData) openDayInspector(row.iso);
                    }}
                  />
                  <Bar
                    dataKey="F2"
                    stackId="a"
                    fill="#FBBF24"
                    onClick={(_d, i) => {
                      const row = dailyChartData[i];
                      if (row?.hasData) openDayInspector(row.iso);
                    }}
                  />
                  <Bar
                    dataKey="F3"
                    stackId="a"
                    fill="#38BDF8"
                    radius={[3, 3, 0, 0]}
                    onClick={(_d, i) => {
                      const row = dailyChartData[i];
                      if (row?.hasData) openDayInspector(row.iso);
                    }}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className="space-y-1.5">
            {monthDaysDesc.map(({ iso, reading }) => {
              const dayLogs = climateByDate.get(iso) || [];
              const dayVmc = isVmcMaxForDate(iso, vmcDaysMap, dayLogs);
              const firstLog = dayLogs[0];
              const slots = firstLog ? getSessionTimeSlots(firstLog) : [];

              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => openDayInspector(iso)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-3 transition-colors active:scale-[0.985] ${
                    selectedDayIso === iso
                      ? 'bg-emerald-500/12 border-emerald-500/50'
                      : 'bg-slate-50/75 dark:bg-spesa-canvas/65 border-slate-200/75 dark:border-spesa-border'
                  }`}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono font-bold text-slate-900 dark:text-stone-100 tabular-nums">
                        {formatReadingDate(iso)}
                      </span>
                      {firstLog ? (
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            firstLog.mode === 'riscaldamento'
                              ? 'text-amber-700 dark:text-amber-300'
                              : 'text-sky-700 dark:text-sky-300'
                          }`}
                        >
                          {firstLog.mode === 'riscaldamento' ? (
                            <Flame className="w-3 h-3 shrink-0" />
                          ) : (
                            <Snowflake className="w-3 h-3 shrink-0" />
                          )}
                          {isPresenceScheduleSession(firstLog)
                            ? `Pres./Ass. · ${
                                isAbsenceOnlySlots(slots)
                                  ? 'Ass. 24h'
                                  : isAllDaySlots(slots)
                                    ? 'Pres. 24h'
                                    : formatSlotsCompact(slots)
                              }`
                            : `${formatTargetTemp(firstLog.targetTemp, true)} · ${
                                isAllDaySlots(slots) ? '24h' : formatSlotsCompact(slots)
                              }`}
                        </span>
                      ) : dayVmc ? (
                        <span className="inline-flex items-center gap-1 text-fuchsia-700 dark:text-fuchsia-300 font-semibold">
                          <Wind className="w-3 h-3 shrink-0" />
                          VMC Max
                        </span>
                      ) : (
                        <span className="text-slate-400 dark:text-stone-500">Spento</span>
                      )}
                    </div>
                    {reading && (
                      <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-stone-400">
                        F1 {reading.f1Kwh.toFixed(1)} · F2 {reading.f2Kwh.toFixed(1)} · F3{' '}
                        {reading.f3Kwh.toFixed(1)} · Picco {reading.peakKw.toFixed(1)} kW
                      </div>
                    )}
                  </div>

                  <div className="text-right font-mono tabular-nums shrink-0">
                    {reading ? (
                      <>
                        <div className="text-sm font-bold text-slate-900 dark:text-stone-100">
                          {reading.totalKwh.toFixed(2)} kWh
                        </div>
                        <div className="text-[11px] text-emerald-700 dark:text-emerald-400">
                          € {reading.estimatedCostEur.toFixed(2)}
                        </div>
                      </>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* ==================== PORTALED DOCK & SHEETS ==================== */}
      {typeof document !== 'undefined'
        ? createPortal(bottomDockPortalNode, document.body)
        : bottomDockPortalNode}
      {configSheetPortalNode &&
        (typeof document !== 'undefined'
          ? createPortal(configSheetPortalNode, document.body)
          : configSheetPortalNode)}
      {dayInspectorPortalNode &&
        (typeof document !== 'undefined'
          ? createPortal(dayInspectorPortalNode, document.body)
          : dayInspectorPortalNode)}
      {deleteSheetPortalNode &&
        (typeof document !== 'undefined'
          ? createPortal(deleteSheetPortalNode, document.body)
          : deleteSheetPortalNode)}
    </div>
  );
}
