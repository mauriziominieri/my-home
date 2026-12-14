import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Database,
  Droplets,
  Flame,
  LayoutGrid,
  List,
  Receipt,
  Settings,
  Snowflake,
  Thermometer,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EnergyReading, HomeSystemConfig, NavSection } from '../types/home';
import { MONTHS_IT, MONTHS_SHORT_IT, summarizeReadings } from '../utils/edistribuzioneCsv';
import { getAppSettings, subscribeAppSettings, updateAppSettings } from '../utils/appSettings';
import { triggerHaptic } from '../utils/haptics';
import { SwipeableSheet } from './SwipeableSheet';

type MobileOverviewLayoutMode = 'grid' | 'list';

const MODE_LABELS: Record<HomeSystemConfig['aristonMode'], string> = {
  riscaldamento: 'Riscaldamento',
  raffrescamento: 'Raffrescamento',
  acs_solo: 'Solo ACS',
  spento: 'Spento',
};

const OverviewMetricArt = React.memo(function OverviewMetricArt({
  kind,
  aristonMode,
  neasmartActive,
  className = 'w-11 h-11',
}: {
  kind: 'kwh' | 'cost' | 'pdc' | 'neasmart';
  aristonMode?: HomeSystemConfig['aristonMode'];
  neasmartActive?: boolean;
  className?: string;
}) {
  const renderArt = () => {
    switch (kind) {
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

      case 'cost':
        return (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#d1fae5" stroke="#047857" strokeWidth="1.3" />
            <path
              d="M24.2 14.5 C22.8 13 20.8 12.4 18.8 13 C16.4 13.7 15.2 16.3 15.2 20 C15.2 23.7 16.4 26.3 18.8 27 C20.8 27.6 22.8 27 24.2 25.5"
              fill="none"
              stroke="#047857"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <line x1="13.5" y1="18.2" x2="21.5" y2="18.2" stroke="#047857" strokeWidth="2" strokeLinecap="round" />
            <line x1="13.5" y1="21.8" x2="20.5" y2="21.8" stroke="#047857" strokeWidth="2" strokeLinecap="round" />
          </>
        );

      case 'pdc': {
        const cool = aristonMode === 'raffrescamento';
        const off = aristonMode === 'spento';
        return (
          <>
            <rect
              x="9"
              y="9.5"
              width="22"
              height="21"
              rx="5"
              fill={cool ? '#e0f2fe' : off ? '#f1f5f9' : '#fef3c7'}
              stroke={cool ? '#0284c7' : off ? '#64748b' : '#d97706'}
              strokeWidth="1.3"
            />
            {cool ? (
              <path
                d="M20 13 V27 M13.9 16.5 L26.1 23.5 M26.1 16.5 L13.9 23.5"
                stroke="#0284c7"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
            ) : (
              <>
                <path
                  d="M20 13 C22.5 16 24.5 18.3 24.5 21.2 A4.5 4.5 0 1 1 15.5 21.2 C15.5 18.3 17.5 16 20 13 Z"
                  fill={off ? '#94a3b8' : '#f59e0b'}
                  stroke={off ? '#475569' : '#b45309'}
                  strokeWidth="1.1"
                />
                <circle cx="20" cy="22.2" r="2" fill={off ? '#e2e8f0' : '#fef3c7'} />
              </>
            )}
          </>
        );
      }

      case 'neasmart':
      default:
        return (
          <>
            <circle
              cx="20"
              cy="20"
              r="12.5"
              fill={neasmartActive ? '#ecfeff' : '#f1f5f9'}
              stroke={neasmartActive ? '#0891b2' : '#64748b'}
              strokeWidth="1.3"
            />
            <path
              d="M20 11.8 C20 11.8 14.2 18.3 14.2 22.3 A5.8 5.8 0 0 0 25.8 22.3 C25.8 18.3 20 11.8 20 11.8 Z"
              fill={neasmartActive ? '#06b6d4' : '#94a3b8'}
              stroke={neasmartActive ? '#0e7490' : '#475569'}
              strokeWidth="1.2"
            />
            <path
              d="M17.5 22.4 A2.6 2.6 0 0 0 20 25"
              fill="none"
              stroke="#cffafe"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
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

export interface OverviewMobileViewProps {
  config: HomeSystemConfig;
  readings: EnergyReading[];
  selectedYear: number;
  onSelectYear: (year: number) => void;
  availableYears: number[];
  loading: boolean;
  onNavigate: (section: NavSection) => void;
}

export function OverviewMobileView({
  config,
  readings,
  selectedYear,
  onSelectYear,
  availableYears,
  loading,
  onNavigate,
}: OverviewMobileViewProps) {
  const [layoutMode, setLayoutMode] = useState<MobileOverviewLayoutMode>(
    () => getAppSettings().overviewMobileLayout
  );
  const layoutModeRef = useRef(layoutMode);
  layoutModeRef.current = layoutMode;

  const [showClimateCard, setShowClimateCard] = useState<boolean>(
    () => getAppSettings().overviewMobileShowClimate
  );
  const showClimateCardRef = useRef(showClimateCard);
  showClimateCardRef.current = showClimateCard;

  useEffect(() => {
    return subscribeAppSettings((nextSettings) => {
      if (nextSettings.overviewMobileLayout !== layoutModeRef.current) {
        setLayoutMode(nextSettings.overviewMobileLayout);
      }
      if (nextSettings.overviewMobileShowClimate !== showClimateCardRef.current) {
        setShowClimateCard(nextSettings.overviewMobileShowClimate);
      }
    });
  }, []);

  const [activeSheet, setActiveSheet] = useState<'year' | 'settings' | null>(null);

  const changeLayoutMode = (next: MobileOverviewLayoutMode) => {
    triggerHaptic('light');
    setLayoutMode(next);
    if (getAppSettings().overviewMobileLayout !== next) {
      updateAppSettings({ overviewMobileLayout: next });
    }
  };

  const toggleShowClimateCard = () => {
    triggerHaptic('light');
    const next = !showClimateCardRef.current;
    setShowClimateCard(next);
    if (getAppSettings().overviewMobileShowClimate !== next) {
      updateAppSettings({ overviewMobileShowClimate: next });
    }
  };

  const yearPrefix = `${selectedYear}-`;
  const yearReadings = useMemo(
    () => readings.filter((r) => r.date.startsWith(yearPrefix)),
    [readings, yearPrefix]
  );
  const stats = useMemo(() => summarizeReadings(yearReadings), [yearReadings]);

  const yearSummaries = useMemo(() => {
    return availableYears.map((yr) => {
      const prefix = `${yr}-`;
      const yrList = readings.filter((r) => r.date.startsWith(prefix));
      const summary = summarizeReadings(yrList);
      return {
        year: yr,
        days: yrList.length,
        totalKwh: summary.totalKwh,
        totalCost: summary.totalCost,
      };
    });
  }, [availableYears, readings]);

  const monthlyData = useMemo(
    () =>
      MONTHS_SHORT_IT.map((label, idx) => {
        const monthPrefix = `${selectedYear}-${String(idx + 1).padStart(2, '0')}-`;
        const mReadings = yearReadings.filter((r) => r.date.startsWith(monthPrefix));
        const f1 = Math.round(mReadings.reduce((s, r) => s + r.f1Kwh, 0) * 10) / 10;
        const f2 = Math.round(mReadings.reduce((s, r) => s + r.f2Kwh, 0) * 10) / 10;
        const f3 = Math.round(mReadings.reduce((s, r) => s + r.f3Kwh, 0) * 10) / 10;
        const total = Math.round((f1 + f2 + f3) * 10) / 10;
        const cost =
          Math.round(mReadings.reduce((s, r) => s + r.estimatedCostEur, 0) * 100) / 100;
        const peakKw =
          Math.round(mReadings.reduce((acc, r) => Math.max(acc, r.peakKw), 0) * 10) / 10;
        return {
          idx,
          label,
          fullLabel: MONTHS_IT[idx],
          F1: f1,
          F2: f2,
          F3: f3,
          total,
          cost,
          peakKw,
          days: mReadings.length,
        };
      }),
    [selectedYear, yearReadings]
  );

  const annualBands = useMemo(() => {
    const f1 = Math.round(yearReadings.reduce((s, r) => s + r.f1Kwh, 0) * 10) / 10;
    const f2 = Math.round(yearReadings.reduce((s, r) => s + r.f2Kwh, 0) * 10) / 10;
    const f3 = Math.round(yearReadings.reduce((s, r) => s + r.f3Kwh, 0) * 10) / 10;
    const tot = f1 + f2 + f3;
    const f1Pct = tot > 0 ? Math.round((f1 / tot) * 100) : 0;
    const f2Pct = tot > 0 ? Math.round((f2 / tot) * 100) : 0;
    const f3Pct = tot > 0 ? Math.max(0, 100 - f1Pct - f2Pct) : 0;
    return { f1, f2, f3, f1Pct, f2Pct, f3Pct };
  }, [yearReadings]);

  const latestActiveMonthIdx = useMemo(() => {
    for (let i = monthlyData.length - 1; i >= 0; i--) {
      if (monthlyData[i].days > 0) return i;
    }
    return null;
  }, [monthlyData]);

  const [selectedMonthIdx, setSelectedMonthIdx] = useState<number | null>(latestActiveMonthIdx);

  useEffect(() => {
    setSelectedMonthIdx(latestActiveMonthIdx);
  }, [selectedYear, latestActiveMonthIdx]);

  const activeMonth =
    selectedMonthIdx !== null ? monthlyData[selectedMonthIdx] || null : null;

  const isCooling = config.aristonMode === 'raffrescamento';
  const isHeating = config.aristonMode === 'riscaldamento';

  const currentYearIdx = availableYears.indexOf(selectedYear);
  const canPrevYear = currentYearIdx > 0;
  const canNextYear = currentYearIdx >= 0 && currentYearIdx < availableYears.length - 1;

  const activeSettingsCount =
    (layoutMode !== 'grid' ? 1 : 0) + (!showClimateCard ? 1 : 0);

  const goTo = (section: NavSection) => {
    triggerHaptic('selection');
    onNavigate(section);
  };

  const kpiCards = [
    {
      id: 'kwh' as const,
      target: 'consumi' as NavSection,
      cornerLabel: `${yearReadings.length} gg`,
      cornerClass:
        'border-sky-300/60 dark:border-sky-500/35 bg-sky-500/14 text-sky-800 dark:text-sky-200',
      title: `Consumo ${selectedYear}`,
      value: loading ? '—' : stats.totalKwh.toFixed(1),
      unit: 'kWh',
      sub: `${stats.avgDailyKwh.toFixed(1)} kWh/giorno medi`,
      surfaceClass:
        'border-slate-200/95 dark:border-spesa-border-strong/85 bg-white dark:bg-spesa-card/95 shadow-[0_4px_12px_-3px_rgba(15,23,42,0.09),0_1px_3px_0_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.92)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.52),0_1px_3px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.09)]',
    },
    {
      id: 'cost' as const,
      target: 'consumi' as NavSection,
      cornerLabel: `€${config.tariffEurPerKwh.toFixed(2)}/kWh`,
      cornerClass:
        'border-emerald-400/45 dark:border-emerald-400/35 bg-emerald-500/18 text-emerald-800 dark:text-emerald-200',
      title: `Costo stimato ${selectedYear}`,
      value: loading ? '—' : `€ ${stats.totalCost.toFixed(2)}`,
      unit: '',
      sub: `Picco max ${stats.maxPeakKw.toFixed(1)} / 6.0 kW`,
      surfaceClass:
        'border-emerald-400/75 dark:border-emerald-400/45 bg-gradient-to-b from-emerald-50/90 to-emerald-100/45 dark:from-emerald-950/40 dark:to-emerald-900/45 shadow-[0_5px_14px_-3px_rgba(16,185,129,0.14),0_1px_3px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(167,243,208,0.14)]',
    },
    {
      id: 'pdc' as const,
      target: 'domotica' as NavSection,
      cornerLabel: MODE_LABELS[config.aristonMode],
      cornerClass: isCooling
        ? 'border-sky-400/45 dark:border-sky-400/35 bg-sky-500/18 text-sky-800 dark:text-sky-200'
        : isHeating
          ? 'border-amber-400/45 dark:border-amber-400/35 bg-amber-500/18 text-amber-800 dark:text-amber-200'
          : 'border-slate-300/70 dark:border-spesa-border-strong bg-slate-100 dark:bg-spesa-subtle text-slate-700 dark:text-stone-300',
      title: 'PdC Ariston',
      value: `${config.floorFlowTemp}°C`,
      unit: 'mandata',
      sub: `ACS ${config.dhwTargetTemp}°C · ${config.aristonProfile}`,
      surfaceClass: isCooling
        ? 'border-sky-400/75 dark:border-sky-400/45 bg-gradient-to-b from-sky-50/90 to-sky-100/45 dark:from-sky-950/40 dark:to-sky-900/45 shadow-[0_5px_14px_-3px_rgba(14,165,233,0.15),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(125,211,252,0.14)]'
        : isHeating
          ? 'border-amber-400/80 dark:border-amber-400/45 bg-gradient-to-b from-amber-50/90 to-amber-100/45 dark:from-amber-950/40 dark:to-amber-900/45 shadow-[0_5px_14px_-3px_rgba(245,158,11,0.15),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(253,230,138,0.14)]'
          : 'border-slate-200/95 dark:border-spesa-border-strong/85 bg-white dark:bg-spesa-card/95 shadow-[0_4px_12px_-3px_rgba(15,23,42,0.09),inset_0_1px_0_rgba(255,255,255,0.92)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.52),inset_0_1px_0_rgba(255,255,255,0.09)]',
    },
    {
      id: 'neasmart' as const,
      target: 'domotica' as NavSection,
      cornerLabel: config.neasmartPower ? 'Attivo' : 'Standby',
      cornerClass: config.neasmartPower
        ? 'border-cyan-400/45 dark:border-cyan-400/35 bg-cyan-500/18 text-cyan-800 dark:text-cyan-200'
        : 'border-slate-300/70 dark:border-spesa-border-strong bg-slate-100 dark:bg-spesa-subtle text-slate-700 dark:text-stone-300',
      title: 'NeaSmart',
      value: `${config.neasmartTargetHumidity}%`,
      unit: 'UR target',
      sub: `Ventola ${config.neasmartFanSpeed}`,
      surfaceClass:
        'border-slate-200/95 dark:border-spesa-border-strong/85 bg-white dark:bg-spesa-card/95 shadow-[0_4px_12px_-3px_rgba(15,23,42,0.09),0_1px_3px_0_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.92)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.52),0_1px_3px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.09)]',
    },
  ];

  // ==================== SHEETS (ANNO / IMPOSTAZIONI) ====================
  const sheetPortalNode = activeSheet ? (
    <SwipeableSheet
      onDismiss={() => setActiveSheet(null)}
      mobileBreakpoint="always"
      backdropClassName="md:hidden fixed inset-0 z-[80] bg-stone-950/50 backdrop-blur-[2px] flex items-end justify-center animate-sheet-backdrop-in"
      sheetClassName="w-full max-w-lg rounded-t-3xl bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl max-h-[85vh] flex flex-col animate-sheet-slide-up"
      ariaLabel={
        activeSheet === 'year' ? 'Seleziona anno panoramica' : 'Impostazioni Panoramica'
      }
    >
      <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-spesa-strong mx-auto mb-2 shrink-0" />
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-spesa-border shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {activeSheet === 'year' ? (
            <Calendar className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          ) : (
            <Settings className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          )}
          <h3 className="text-base font-bold text-slate-900 dark:text-stone-100 truncate">
            {activeSheet === 'year' ? 'Anno di riferimento' : 'Impostazioni Panoramica'}
          </h3>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {activeSheet === 'settings' && activeSettingsCount > 0 && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                changeLayoutMode('grid');
                if (!showClimateCard) toggleShowClimateCard();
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
        {activeSheet === 'year' ? (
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
                Visualizzazione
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
                        Formato indicatori principali
                      </div>
                      <div className="text-xs text-slate-500 dark:text-stone-400">
                        Griglia compatta 2×2 o elenco esteso
                      </div>
                    </div>
                  </div>

                  <div
                    className="grid grid-cols-2 gap-1 p-1 bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong rounded-xl"
                    role="group"
                    aria-label="Formato visualizzazione indicatori"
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
                  aria-checked={showClimateCard}
                  onClick={toggleShowClimateCard}
                  className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        showClimateCard
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : 'bg-slate-200/70 dark:bg-spesa-subtle text-slate-600 dark:text-stone-300'
                      }`}
                    >
                      <Thermometer className="w-[18px] h-[18px]" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                        Dettagli impianto integrato
                      </div>
                      <div className="text-xs text-slate-500 dark:text-stone-400">
                        Mostra temperature Ariston &amp; codice POD
                      </div>
                    </div>
                  </div>
                  <span
                    className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors ${
                      showClimateCard
                        ? 'bg-emerald-600 dark:bg-emerald-500'
                        : 'bg-slate-300 dark:bg-spesa-control'
                    }`}
                    aria-hidden="true"
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                        showClimateCard ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </span>
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
                Vai alla sezione
              </div>
              <div className="rounded-2xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border divide-y divide-slate-200/80 dark:divide-spesa-border overflow-hidden">
                <button
                  type="button"
                  onClick={() => {
                    setActiveSheet(null);
                    goTo('consumi');
                  }}
                  className="w-full min-h-[52px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                      <Database className="w-[18px] h-[18px]" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                        Consumi Annuali {selectedYear}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-stone-400">
                        Calendario giornaliero e fasce F1/F2/F3
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 dark:text-stone-500 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveSheet(null);
                    goTo('domotica');
                  }}
                  className="w-full min-h-[52px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 flex items-center justify-center shrink-0">
                      <Thermometer className="w-[18px] h-[18px]" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                        Clima &amp; Domotica
                      </div>
                      <div className="text-xs text-slate-500 dark:text-stone-400">
                        Gestisci pompa di calore e NeaSmart
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 dark:text-stone-500 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveSheet(null);
                    goTo('bollette');
                  }}
                  className="w-full min-h-[52px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-violet-500/15 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
                      <Receipt className="w-[18px] h-[18px]" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                        Bollette Luce &amp; Casa
                      </div>
                      <div className="text-xs text-slate-500 dark:text-stone-400">
                        Fatture, costi reali e GSE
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

  // ==================== PORTALED LIQUID GLASS BOTTOM YEAR & NAV CAPSULE ====================
  const bottomDockPortalNode = (
    <div
      className="md:hidden fixed left-0 right-0 bottom-0 z-[70] pointer-events-none px-4 pt-5 pb-[max(0.85rem,env(safe-area-inset-bottom))] bg-gradient-to-t from-stone-950/[0.08] via-stone-950/[0.025] to-transparent dark:from-black/45 dark:via-black/14 dark:to-transparent"
      style={{ transform: 'translate3d(0, 0, 0)' }}
    >
      <div className="w-full max-w-lg mx-auto pointer-events-auto rounded-full backdrop-blur-2xl backdrop-saturate-[190%] bg-gradient-to-b from-white/88 via-white/76 to-white/70 dark:from-spesa-strong/76 dark:via-spesa-subtle/70 dark:to-spesa-card/82 border border-white/95 dark:border-white/[0.24] ring-1 ring-slate-900/[0.09] dark:ring-black/35 shadow-[0_14px_34px_-6px_rgba(15,23,42,0.24),0_4px_12px_-2px_rgba(15,23,42,0.10),inset_0_1.5px_0_rgba(255,255,255,0.96),inset_0_-1px_0_rgba(15,23,42,0.05)] dark:shadow-[0_16px_38px_-6px_rgba(0,0,0,0.80),0_4px_14px_-2px_rgba(0,0,0,0.45),inset_0_1.5px_0_rgba(255,255,255,0.22),inset_0_-1px_0_rgba(0,0,0,0.35)] px-2 py-1.5 flex items-center justify-between gap-2 overflow-hidden">
        {/* Year Stepper */}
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

        {/* Quick Navigation CTA */}
        <button
          type="button"
          onClick={() => goTo('consumi')}
          className="min-h-[38px] px-3.5 rounded-full bg-slate-900/90 hover:bg-slate-900 dark:bg-white/92 dark:hover:bg-white text-white dark:text-stone-950 text-xs font-bold inline-flex items-center gap-1.5 shadow-xs active:scale-95 transition-all shrink-0"
        >
          <span>Consumi {selectedYear}</span>
          <ArrowRight className="w-3.5 h-3.5 shrink-0" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="md:hidden space-y-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))]">
      {/* ==================== CLEAN NATIVE MOBILE HEADER ==================== */}
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-stone-100 truncate">
            Panoramica
          </h1>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setActiveSheet('year');
              }}
              aria-label={`Anno selezionato: ${selectedYear}. Tocca per cambiare`}
              className="min-h-[44px] px-3 rounded-xl border border-emerald-300/80 dark:border-emerald-500/35 bg-emerald-50/90 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 text-[13px] font-mono font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-[0.97] transition-all"
            >
              <Calendar className="w-4 h-4 shrink-0" />
              <span className="tabular-nums">{selectedYear}</span>
              <ChevronDown className="w-3.5 h-3.5 opacity-75 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setActiveSheet('settings');
              }}
              aria-label="Impostazioni Panoramica"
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
        </div>

        <div className="text-xs text-slate-500 dark:text-stone-400 font-mono tabular-nums flex items-center flex-wrap gap-x-1.5 gap-y-0.5 px-0.5">
          <span>POD ••••{config.podCode.slice(-6)}</span>
          <span aria-hidden="true">·</span>
          <span>6 kW</span>
          {yearReadings.length > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-700 dark:text-emerald-300 font-semibold">
                {stats.totalKwh.toFixed(0)} kWh
              </span>
            </>
          )}
        </div>
      </div>

      {/* ==================== INDICATORI PRINCIPALI ==================== */}
      <section className="space-y-2">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <h2 className="text-[12.5px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
            Indicatori principali
          </h2>
        </div>

        {layoutMode === 'grid' ? (
          <div className="grid grid-cols-2 gap-2.5">
            {kpiCards.map((card) => (
              <button
                key={card.id}
                type="button"
                onClick={() => goTo(card.target)}
                className={`relative overflow-hidden min-h-[132px] rounded-2xl border ${card.surfaceClass} px-3 pt-7 pb-3 flex flex-col items-center justify-between text-center active:scale-[0.96] transition-all touch-manipulation select-none`}
              >
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-0 left-0 z-10 max-w-[78%] truncate rounded-br-xl border-b border-r px-2 py-1 text-[10px] font-bold uppercase tracking-wide leading-none tabular-nums ${card.cornerClass}`}
                >
                  {card.cornerLabel}
                </span>

                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1.5 right-2 text-slate-400/80 dark:text-stone-500"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </span>

                <OverviewMetricArt
                  kind={card.id}
                  aristonMode={config.aristonMode}
                  neasmartActive={config.neasmartPower}
                  className="w-11 h-11"
                />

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
                onClick={() => goTo(card.target)}
                className={`w-full min-h-[68px] rounded-2xl border ${card.surfaceClass} px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:scale-[0.985] transition-all touch-manipulation select-none`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <OverviewMetricArt
                    kind={card.id}
                    aristonMode={config.aristonMode}
                    neasmartActive={config.neasmartPower}
                    className="w-10 h-10 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-xs font-semibold text-slate-600 dark:text-stone-300 truncate">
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

                <div className="flex items-center gap-2 shrink-0">
                  <div className="text-right font-mono tabular-nums">
                    <div className="text-base font-bold text-slate-900 dark:text-stone-50 leading-tight">
                      {card.value}
                    </div>
                    {card.unit && (
                      <div className="text-[10px] text-slate-500 dark:text-stone-400">
                        {card.unit}
                      </div>
                    )}
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 dark:text-stone-500 shrink-0" />
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* ==================== ANDAMENTO MENSILE E-DISTRIBUZIONE ==================== */}
      <section className="rounded-2xl border border-slate-200/95 dark:border-spesa-border-strong/85 bg-white dark:bg-spesa-card/95 shadow-[0_4px_12px_-3px_rgba(15,23,42,0.09),0_1px_3px_0_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.92)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.52),0_1px_3px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.09)] p-4 space-y-3.5">
        <div className="space-y-2 pb-3 border-b border-slate-200/80 dark:border-spesa-border">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-[15.5px] font-bold text-slate-900 dark:text-stone-100">
                Andamento mensile {selectedYear}
              </h2>
              <p className="text-xs text-slate-500 dark:text-stone-400 mt-0.5">
                Totale kWh per fasce F1, F2 e F3
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-700 dark:text-stone-300">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-rose-500" />
              F1 Punta
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-400" />
              F2 Intermedia
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-sky-400" />
              F3 Fuori punta
            </span>
          </div>
        </div>

        <div className="h-52">
          {loading ? (
            <div className="h-full w-full bg-slate-200/75 dark:bg-spesa-subtle/60 rounded-xl animate-pulse" />
          ) : yearReadings.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4">
              <p className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                Nessun dato reale per il {selectedYear}
              </p>
              <p className="text-xs text-slate-500 dark:text-stone-400 mt-1 max-w-xs">
                I consumi reali del POD {config.podCode} si sincronizzano automaticamente da e-distribuzione.
              </p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyData} margin={{ top: 6, right: 4, left: -8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                <XAxis
                  dataKey="label"
                  interval={0}
                  tick={{ fontSize: 10, fill: 'var(--chart-tick)' }}
                  axisLine={{ stroke: 'var(--chart-grid)' }}
                  tickLine={false}
                />
                <YAxis
                  width={42}
                  tickFormatter={(v) =>
                    Number(v) >= 1000 ? `${(Number(v) / 1000).toFixed(1)}k` : `${v}`
                  }
                  tick={{ fontSize: 10, fill: 'var(--chart-tick)' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{
                    fill: 'rgba(16, 185, 129, 0.08)',
                    stroke: 'rgba(16, 185, 129, 0.28)',
                    strokeWidth: 1,
                    rx: 4,
                    ry: 4,
                  }}
                  content={({ active, payload, label }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const byKey = new Map(
                      payload.map((entry) => [
                        String(entry.dataKey),
                        Number(entry.value ?? 0),
                      ])
                    );
                    const f1 = byKey.get('F1') ?? 0;
                    const f2 = byKey.get('F2') ?? 0;
                    const f3 = byKey.get('F3') ?? 0;
                    const tot = f1 + f2 + f3;
                    return (
                      <div className="bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong rounded-xl px-3 py-2 text-xs shadow-xl space-y-1">
                        <div className="font-bold text-slate-900 dark:text-stone-100 border-b border-slate-200 dark:border-spesa-border pb-1">
                          {label} {selectedYear}
                        </div>
                        <div className="flex items-center justify-between gap-4 font-mono tabular-nums">
                          <span className="inline-flex items-center gap-1.5 text-sky-700 dark:text-sky-300">
                            <span className="w-2 h-2 rounded-xs bg-sky-400" />
                            F3
                          </span>
                          <span className="text-slate-900 dark:text-stone-100">{f3.toFixed(1)} kWh</span>
                        </div>
                        <div className="flex items-center justify-between gap-4 font-mono tabular-nums">
                          <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-300">
                            <span className="w-2 h-2 rounded-xs bg-amber-400" />
                            F2
                          </span>
                          <span className="text-slate-900 dark:text-stone-100">{f2.toFixed(1)} kWh</span>
                        </div>
                        <div className="flex items-center justify-between gap-4 font-mono tabular-nums">
                          <span className="inline-flex items-center gap-1.5 text-rose-700 dark:text-rose-300">
                            <span className="w-2 h-2 rounded-xs bg-rose-500" />
                            F1
                          </span>
                          <span className="text-slate-900 dark:text-stone-100">{f1.toFixed(1)} kWh</span>
                        </div>
                        <div className="flex items-center justify-between gap-4 font-mono tabular-nums pt-1 border-t border-slate-200 dark:border-spesa-border font-bold">
                          <span className="text-slate-800 dark:text-stone-200">Totale</span>
                          <span className="text-emerald-700 dark:text-emerald-400">
                            {tot.toFixed(1)} kWh
                          </span>
                        </div>
                      </div>
                    );
                  }}
                />
                <Bar
                  dataKey="F1"
                  stackId="a"
                  fill="#F43F5E"
                  onClick={(_barData, index) => {
                    triggerHaptic('light');
                    setSelectedMonthIdx(index);
                  }}
                />
                <Bar
                  dataKey="F2"
                  stackId="a"
                  fill="#FBBF24"
                  onClick={(_barData, index) => {
                    triggerHaptic('light');
                    setSelectedMonthIdx(index);
                  }}
                />
                <Bar
                  dataKey="F3"
                  stackId="a"
                  fill="#38BDF8"
                  radius={[4, 4, 0, 0]}
                  onClick={(_barData, index) => {
                    triggerHaptic('light');
                    setSelectedMonthIdx(index);
                  }}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Month Selector + Selected Month Details */}
        {!loading && yearReadings.length > 0 && (
          <div className="pt-3 border-t border-slate-200/80 dark:border-spesa-border space-y-3">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {monthlyData.map((m) => {
                const isActive = selectedMonthIdx === m.idx;
                const hasData = m.days > 0;
                return (
                  <button
                    key={m.idx}
                    type="button"
                    disabled={!hasData}
                    onClick={() => {
                      triggerHaptic('light');
                      setSelectedMonthIdx(m.idx);
                    }}
                    className={`min-h-[40px] px-3 py-1.5 text-xs font-mono font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-stone-950 shadow-xs'
                        : hasData
                          ? 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-spesa-subtle dark:text-stone-200'
                          : 'text-slate-400 dark:text-stone-600 opacity-45 cursor-not-allowed'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>

            {activeMonth && activeMonth.days > 0 && (
              <div className="rounded-2xl bg-slate-50/90 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border p-3 space-y-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="text-xs text-slate-700 dark:text-stone-300">
                    <span className="font-bold text-slate-900 dark:text-stone-100 text-sm">
                      {activeMonth.fullLabel} {selectedYear}
                    </span>{' '}
                    <span className="text-slate-400 dark:text-stone-600" aria-hidden="true">
                      ·
                    </span>{' '}
                    <span className="tabular-nums text-slate-500 dark:text-stone-400">
                      {activeMonth.days} gg · Picco {activeMonth.peakKw.toFixed(1)} kW
                    </span>
                  </div>
                  <div className="font-mono text-xs font-bold tabular-nums text-slate-900 dark:text-stone-100">
                    {activeMonth.total.toFixed(1)} kWh{' '}
                    <span className="text-slate-400 dark:text-stone-600 font-normal">·</span>{' '}
                    <span className="text-emerald-700 dark:text-emerald-400">
                      € {activeMonth.cost.toFixed(2)}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-xl bg-white dark:bg-spesa-card border border-slate-200/80 dark:border-spesa-border px-2.5 py-2 space-y-0.5">
                    <div className="flex items-center gap-1.5 text-[10.5px] font-medium text-slate-500 dark:text-stone-400">
                      <span className="w-2 h-2 rounded-xs bg-rose-500 shrink-0" />
                      <span>F1 Punta</span>
                    </div>
                    <div className="font-mono text-xs font-bold text-slate-900 dark:text-stone-100 tabular-nums">
                      {activeMonth.F1.toFixed(1)}{' '}
                      <span className="text-[10px] font-normal text-slate-500">kWh</span>
                    </div>
                  </div>

                  <div className="rounded-xl bg-white dark:bg-spesa-card border border-slate-200/80 dark:border-spesa-border px-2.5 py-2 space-y-0.5">
                    <div className="flex items-center gap-1.5 text-[10.5px] font-medium text-slate-500 dark:text-stone-400">
                      <span className="w-2 h-2 rounded-xs bg-amber-400 shrink-0" />
                      <span>F2 Interm.</span>
                    </div>
                    <div className="font-mono text-xs font-bold text-slate-900 dark:text-stone-100 tabular-nums">
                      {activeMonth.F2.toFixed(1)}{' '}
                      <span className="text-[10px] font-normal text-slate-500">kWh</span>
                    </div>
                  </div>

                  <div className="rounded-xl bg-white dark:bg-spesa-card border border-slate-200/80 dark:border-spesa-border px-2.5 py-2 space-y-0.5">
                    <div className="flex items-center gap-1.5 text-[10.5px] font-medium text-slate-500 dark:text-stone-400">
                      <span className="w-2 h-2 rounded-xs bg-sky-400 shrink-0" />
                      <span>F3 Fuori p.</span>
                    </div>
                    <div className="font-mono text-xs font-bold text-slate-900 dark:text-stone-100 tabular-nums">
                      {activeMonth.F3.toFixed(1)}{' '}
                      <span className="text-[10px] font-normal text-slate-500">kWh</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {stats.totalKwh > 0 && (
              <div className="pt-1 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-stone-400 tabular-nums">
                  <span>Ripartizione annua {selectedYear}</span>
                  <span className="font-mono font-medium">
                    F1 {annualBands.f1Pct}% · F2 {annualBands.f2Pct}% · F3 {annualBands.f3Pct}%
                  </span>
                </div>
                <div className="h-2 w-full rounded-full overflow-hidden flex bg-slate-100 dark:bg-spesa-subtle">
                  {annualBands.f1Pct > 0 && (
                    <div
                      className="bg-rose-500 h-full"
                      style={{ width: `${annualBands.f1Pct}%` }}
                    />
                  )}
                  {annualBands.f2Pct > 0 && (
                    <div
                      className="bg-amber-400 h-full"
                      style={{ width: `${annualBands.f2Pct}%` }}
                    />
                  )}
                  {annualBands.f3Pct > 0 && (
                    <div
                      className="bg-sky-400 h-full"
                      style={{ width: `${annualBands.f3Pct}%` }}
                    />
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* ==================== STATO IMPIANTO INTEGRATO ==================== */}
      {showClimateCard && (
        <section className="rounded-2xl border border-slate-200/95 dark:border-spesa-border-strong/85 bg-white dark:bg-spesa-card/95 shadow-[0_4px_12px_-3px_rgba(15,23,42,0.09),0_1px_3px_0_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.92)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.52),0_1px_3px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.09)] p-4 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-[15.5px] font-bold text-slate-900 dark:text-stone-100">
                Stato impianto integrato
              </h2>
              <p className="text-xs text-slate-500 dark:text-stone-400 mt-0.5">
                Coordinamento Ariston + NeaSmart
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-bold ${
                isCooling
                  ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                  : isHeating
                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    : 'bg-slate-100 dark:bg-spesa-subtle text-slate-600 dark:text-stone-300'
              }`}
            >
              {isHeating && <Flame className="w-3.5 h-3.5 shrink-0" />}
              {isCooling && <Snowflake className="w-3.5 h-3.5 shrink-0" />}
              {!isHeating && !isCooling && <Droplets className="w-3.5 h-3.5 shrink-0" />}
              <span>{MODE_LABELS[config.aristonMode]}</span>
            </span>
          </div>

          <div className="divide-y divide-slate-200/80 dark:divide-spesa-border text-sm">
            <div className="min-h-[44px] py-2 flex items-center justify-between gap-3">
              <span className="text-slate-500 dark:text-stone-400">Zona Giorno</span>
              <span className="font-mono font-bold text-slate-900 dark:text-stone-100 tabular-nums">
                {config.zoneLivingTarget.toFixed(1)} °C
              </span>
            </div>
            <div className="min-h-[44px] py-2 flex items-center justify-between gap-3">
              <span className="text-slate-500 dark:text-stone-400">Zona Notte</span>
              <span className="font-mono font-bold text-slate-900 dark:text-stone-100 tabular-nums">
                {config.zoneBedroomTarget.toFixed(1)} °C
              </span>
            </div>
            <div className="min-h-[44px] py-2 flex items-center justify-between gap-3">
              <span className="text-slate-500 dark:text-stone-400">Acqua Calda (ACS)</span>
              <span className="font-mono font-bold text-slate-900 dark:text-stone-100 tabular-nums">
                {config.dhwTargetTemp} °C
              </span>
            </div>
            <div className="min-h-[44px] py-2 flex items-center justify-between gap-3">
              <span className="text-slate-500 dark:text-stone-400">Potenza Contratto</span>
              <span className="font-mono text-xs font-semibold text-slate-800 dark:text-stone-200 tabular-nums">
                6.0 kW
              </span>
            </div>
            <div className="min-h-[44px] py-2 flex items-center justify-between gap-3">
              <span className="text-slate-500 dark:text-stone-400">Codice POD</span>
              <span className="font-mono text-xs font-semibold text-sky-700 dark:text-sky-400 tabular-nums truncate">
                {config.podCode}
              </span>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200/80 dark:border-spesa-border grid grid-cols-1 gap-2">
            <button
              type="button"
              onClick={() => goTo('consumi')}
              className="w-full min-h-[46px] inline-flex items-center justify-between px-4 py-2.5 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 dark:text-stone-950 dark:bg-emerald-500 rounded-xl shadow-xs active:scale-[0.985] transition-all"
            >
              <span>Calendario giornaliero {selectedYear}</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => goTo('domotica')}
              className="w-full min-h-[46px] inline-flex items-center justify-between px-4 py-2.5 text-sm font-semibold text-slate-800 dark:text-stone-200 bg-slate-100 hover:bg-slate-200 dark:bg-spesa-subtle dark:hover:bg-spesa-control rounded-xl active:scale-[0.985] transition-all"
            >
              <span>Controlla Ariston &amp; NeaSmart</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          </div>
        </section>
      )}

      {typeof document !== 'undefined'
        ? createPortal(bottomDockPortalNode, document.body)
        : bottomDockPortalNode}
      {sheetPortalNode &&
        (typeof document !== 'undefined'
          ? createPortal(sheetPortalNode, document.body)
          : sheetPortalNode)}
    </div>
  );
}
