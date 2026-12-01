import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  ArrowRight,
  BarChart3,
  ChevronRight,
  Droplets,
  Flame,
  GripVertical,
  Snowflake,
  Zap,
} from 'lucide-react';
import { EnergyReading, HomeSystemConfig, NavSection } from '../types/home';
import { MONTHS_IT, MONTHS_SHORT_IT, summarizeReadings } from '../utils/edistribuzioneCsv';
import { DragOverlaySectionMeta, SectionDragOverlay } from './SectionDragOverlay';
import { useReorderableSections } from '../hooks/useReorderableSections';

interface OverviewViewProps {
  config: HomeSystemConfig;
  readings: EnergyReading[];
  selectedYear: number;
  onSelectYear: (year: number) => void;
  availableYears: number[];
  loading: boolean;
  onNavigate: (section: NavSection) => void;
}

const MODE_LABELS: Record<HomeSystemConfig['aristonMode'], string> = {
  riscaldamento: 'Riscaldamento',
  raffrescamento: 'Raffrescamento',
  acs_solo: 'Solo ACS',
  spento: 'Spento',
};

type OverviewSectionId = 'kpis' | 'monthly_chart' | 'plant_status';
const OVERVIEW_SECTION_DEFAULT_ORDER: readonly OverviewSectionId[] = [
  'kpis',
  'monthly_chart',
  'plant_status',
];

export function OverviewView({
  config,
  readings,
  selectedYear,
  onSelectYear,
  availableYears,
  loading,
  onNavigate,
}: OverviewViewProps) {
  const yearPrefix = `${selectedYear}-`;
  const yearReadings = useMemo(
    () => readings.filter((r) => r.date.startsWith(yearPrefix)),
    [readings, yearPrefix]
  );
  const stats = useMemo(() => summarizeReadings(yearReadings), [yearReadings]);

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
    return {
      f1,
      f2,
      f3,
      f1Pct: tot > 0 ? Math.round((f1 / tot) * 100) : 0,
      f2Pct: tot > 0 ? Math.round((f2 / tot) * 100) : 0,
      f3Pct: tot > 0 ? Math.max(0, 100 - Math.round((f1 / tot) * 100) - Math.round((f2 / tot) * 100)) : 0,
    };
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

  const {
    sectionOrder,
    dragState,
    dragInitialIndexRef,
    dragSlotPitch,
    setVisibleIds,
    getSectionRef,
    getDragSlotRef,
    getHeaderHoldProps,
  } = useReorderableSections<OverviewSectionId>(
    'myhome_overview_section_order_v1',
    OVERVIEW_SECTION_DEFAULT_ORDER
  );

  const visibleSectionIds = sectionOrder;

  useEffect(() => {
    setVisibleIds(visibleSectionIds);
  }, [visibleSectionIds, setVisibleIds]);

  const sectionMetaMap: Record<OverviewSectionId, DragOverlaySectionMeta> = {
    kpis: {
      title: 'Indicatori Principali',
      subtitle: `Consumi ${selectedYear}, Ariston e NeaSmart`,
      icon: <Zap className="w-4 h-4" />,
      iconSurfaceClass: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
    },
    monthly_chart: {
      title: `Andamento mensile ${selectedYear}`,
      subtitle: 'Consumi mensili kWh per fasce F1, F2, F3',
      icon: <BarChart3 className="w-4 h-4" />,
      iconSurfaceClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
    },
    plant_status: {
      title: 'Stato Impianto Integrato',
      subtitle: 'Ariston, NeaSmart, ACS e codice POD',
      icon: <Activity className="w-4 h-4" />,
      iconSurfaceClass: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
    },
  };

  const kpisSeparatesPanels = sectionOrder[1] === 'kpis';

  return (
    <div className="space-y-4 sm:space-y-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-0">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3">
          <div className="flex items-baseline justify-between gap-3">
            <h1 className="text-lg sm:text-xl font-semibold text-slate-900 dark:text-slate-100">
              Panoramica Energetica {selectedYear}
            </h1>
            <span className="sm:hidden text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums whitespace-nowrap">
              {config.podCode.slice(-8)} · 6 kW
            </span>
          </div>
          <div className="flex items-center gap-1 p-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl sm:rounded-lg shadow-xs dark:shadow-none w-full sm:w-auto overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {availableYears.map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => onSelectYear(yr)}
                className={`flex-1 sm:flex-none min-h-[40px] sm:min-h-0 px-3.5 sm:px-2.5 py-2 sm:py-1 text-sm sm:text-xs font-mono font-semibold rounded-lg sm:rounded-md transition-colors whitespace-nowrap ${
                  selectedYear === yr
                    ? 'bg-brand-600 text-white dark:bg-brand-400 dark:text-slate-950'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {yr}
              </button>
            ))}
          </div>
        </div>

        <div className="hidden sm:block text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
          POD {config.podCode} · 6 kW
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        {visibleSectionIds.map((secId) => {
          if (secId === 'kpis') {
            return (
              <section
                key="kpis"
                ref={getSectionRef('kpis')}
                className="lg:col-span-3 space-y-2"
              >
                <div
                  {...getHeaderHoldProps('kpis', visibleSectionIds)}
                  className="flex items-center justify-between gap-2 px-0.5 select-none"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      role="presentation"
                      data-section-grip="true"
                      onClick={(e) => e.stopPropagation()}
                      title="Trascina per riordinare la sezione"
                      aria-label="Trascina per riordinare Indicatori Principali"
                      className="inline-flex items-center justify-center w-8 h-8 -ml-1 rounded-lg text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800/80 cursor-grab active:cursor-grabbing touch-none shrink-0 transition-colors"
                    >
                      <GripVertical className="w-4 h-4" />
                    </span>
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Indicatori Principali
                    </h2>
                  </div>
                  <span className="text-[11px] text-slate-400 dark:text-slate-500 hidden sm:inline">
                    Tocca una scheda per aprire
                  </span>
                </div>

                {/* 2x2 compact KPI cards on mobile, 4-col on desktop; tap any card to open its section */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                  <button
                    type="button"
                    onClick={() => onNavigate('consumi')}
                    className="group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-sky-300 dark:hover:border-sky-500/40 rounded-2xl sm:rounded-xl p-3.5 sm:p-5 shadow-xs dark:shadow-none text-left transition-all active:scale-[0.99] min-w-0 flex flex-col justify-between"
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
                        Consumo {selectedYear}
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-sky-600 dark:group-hover:text-sky-400 shrink-0 transition-colors" />
                    </div>
                    <div className="mt-2 flex items-baseline gap-1 min-w-0">
                      <span className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 font-mono tabular-nums truncate">
                        {loading ? '—' : stats.totalKwh.toFixed(1)}
                      </span>
                      <span className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 shrink-0">
                        kWh
                      </span>
                    </div>
                    <div className="mt-2 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 tabular-nums leading-snug">
                      <span className="sm:hidden">
                        {yearReadings.length} gg · {stats.avgDailyKwh.toFixed(1)}/g
                      </span>
                      <span className="hidden sm:inline">
                        {yearReadings.length} giorni rilevati · Media {stats.avgDailyKwh.toFixed(1)} kWh/g
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onNavigate('consumi')}
                    className="group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-sky-300 dark:hover:border-sky-500/40 rounded-2xl sm:rounded-xl p-3.5 sm:p-5 shadow-xs dark:shadow-none text-left transition-all active:scale-[0.99] min-w-0 flex flex-col justify-between"
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
                        Costo stimato {selectedYear}
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-sky-600 dark:group-hover:text-sky-400 shrink-0 transition-colors" />
                    </div>
                    <div className="mt-2 flex items-baseline gap-1 min-w-0">
                      <span className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 font-mono tabular-nums truncate">
                        {loading ? '—' : `€ ${stats.totalCost.toFixed(2)}`}
                      </span>
                    </div>
                    <div className="mt-2 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 tabular-nums leading-snug">
                      <span className="sm:hidden">
                        €{config.tariffEurPerKwh.toFixed(2)}/kWh · Picco {stats.maxPeakKw.toFixed(1)} kW
                      </span>
                      <span className="hidden sm:inline">
                        Tariffa € {config.tariffEurPerKwh.toFixed(2)}/kWh · Picco {stats.maxPeakKw.toFixed(1)} / 6.0 kW
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onNavigate('domotica')}
                    className="group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-sky-300 dark:hover:border-sky-500/40 rounded-2xl sm:rounded-xl p-3.5 sm:p-5 shadow-xs dark:shadow-none text-left transition-all active:scale-[0.99] min-w-0 flex flex-col justify-between"
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
                        <span className="sm:hidden">PdC Ariston</span>
                        <span className="hidden sm:inline">Pompa di Calore Ariston</span>
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-sky-600 dark:group-hover:text-sky-400 shrink-0 transition-colors" />
                    </div>
                    <div className="mt-2 flex items-baseline gap-1.5 min-w-0">
                      <span className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                        {config.floorFlowTemp}°C
                      </span>
                      <span className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
                        mandata
                      </span>
                    </div>
                    <div className="mt-2 text-[11px] sm:text-xs text-slate-700 dark:text-slate-300 flex items-center gap-1.5 min-w-0">
                      {isHeating && <Flame className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400 shrink-0" />}
                      {isCooling && <Snowflake className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />}
                      <span className="truncate">
                        <span className="sm:hidden">
                          {MODE_LABELS[config.aristonMode]} · ACS {config.dhwTargetTemp}°C
                        </span>
                        <span className="hidden sm:inline">
                          {MODE_LABELS[config.aristonMode]} · {config.aristonProfile} · ACS {config.dhwTargetTemp}°C
                        </span>
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onNavigate('domotica')}
                    className="group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-sky-300 dark:hover:border-sky-500/40 rounded-2xl sm:rounded-xl p-3.5 sm:p-5 shadow-xs dark:shadow-none text-left transition-all active:scale-[0.99] min-w-0 flex flex-col justify-between"
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
                        <span className="sm:hidden">NeaSmart</span>
                        <span className="hidden sm:inline">Deumidificatore NeaSmart</span>
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-sky-600 dark:group-hover:text-sky-400 shrink-0 transition-colors" />
                    </div>
                    <div className="mt-2 flex items-baseline gap-1.5 min-w-0">
                      <span className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                        {config.neasmartTargetHumidity}%
                      </span>
                      <span className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
                        UR target
                      </span>
                    </div>
                    <div className="mt-2 text-[11px] sm:text-xs text-slate-700 dark:text-slate-300 flex items-center gap-1.5 min-w-0">
                      <Droplets className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                      <span className="truncate">
                        {config.neasmartPower ? 'Attivo' : 'Standby'} · Ventola {config.neasmartFanSpeed}
                      </span>
                    </div>
                  </button>
                </div>
              </section>
            );
          }

          if (secId === 'monthly_chart') {
            return (
              <section
                key="monthly_chart"
                ref={getSectionRef('monthly_chart')}
                className={`${
                  kpisSeparatesPanels ? 'lg:col-span-3' : 'lg:col-span-2'
                } bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl sm:rounded-xl p-4 sm:p-6 shadow-xs dark:shadow-none`}
              >
                <div
                  {...getHeaderHoldProps('monthly_chart', visibleSectionIds)}
                  className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 sm:pb-5 border-b border-slate-200 dark:border-slate-800 select-none"
                >
                  <div className="flex items-start gap-2 min-w-0">
                    <span
                      role="presentation"
                      data-section-grip="true"
                      onClick={(e) => e.stopPropagation()}
                      title="Trascina per riordinare la sezione"
                      aria-label="Trascina per riordinare Andamento mensile"
                      className="inline-flex items-center justify-center w-8 h-8 -ml-1 rounded-lg text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 cursor-grab active:cursor-grabbing touch-none shrink-0 transition-colors"
                    >
                      <GripVertical className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                        Andamento mensile {selectedYear} (e-distribuzione)
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Totale mensile kWh suddiviso per fasce F1, F2 e F3
                      </p>
                    </div>
                  </div>
            <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs text-slate-700 dark:text-slate-300">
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

          <div className="mt-4 sm:mt-6 h-56 sm:h-72">
            {loading ? (
              <div className="h-full w-full bg-slate-200 dark:bg-slate-800/50 rounded-lg" />
            ) : yearReadings.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4 sm:px-6">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Nessun dato reale ancora presente per il {selectedYear}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm">
                  I consumi reali del POD {config.podCode} vengono sincronizzati automaticamente da e-distribuzione.
                </p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData} margin={{ top: 8, right: 6, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                  <XAxis
                    dataKey="label"
                    interval={0}
                    tick={{ fontSize: 10, fill: 'var(--chart-tick)' }}
                    axisLine={{ stroke: 'var(--chart-grid)' }}
                    tickLine={false}
                  />
                  <YAxis
                    width={46}
                    tickFormatter={(v) =>
                      Number(v) >= 1000 ? `${(Number(v) / 1000).toFixed(1)}k` : `${v}`
                    }
                    tick={{ fontSize: 10, fill: 'var(--chart-tick)' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{
                      fill: 'rgba(56, 189, 248, 0.08)',
                      stroke: 'rgba(56, 189, 248, 0.32)',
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
                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs shadow-xl space-y-1">
                          <div className="font-semibold text-slate-900 dark:text-slate-100 border-b border-slate-200 dark:border-slate-800 pb-1">
                            {label} {selectedYear}
                          </div>
                          <div className="flex items-center justify-between gap-4 font-mono tabular-nums">
                            <span className="inline-flex items-center gap-1.5 text-sky-700 dark:text-sky-300">
                              <span className="w-2 h-2 rounded-xs bg-sky-400" />
                              F3 (Fuori punta)
                            </span>
                            <span className="text-slate-900 dark:text-slate-100">{f3.toFixed(1)} kWh</span>
                          </div>
                          <div className="flex items-center justify-between gap-4 font-mono tabular-nums">
                            <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-300">
                              <span className="w-2 h-2 rounded-xs bg-amber-400" />
                              F2 (Intermedia)
                            </span>
                            <span className="text-slate-900 dark:text-slate-100">{f2.toFixed(1)} kWh</span>
                          </div>
                          <div className="flex items-center justify-between gap-4 font-mono tabular-nums">
                            <span className="inline-flex items-center gap-1.5 text-rose-700 dark:text-rose-300">
                              <span className="w-2 h-2 rounded-xs bg-rose-500" />
                              F1 (Punta)
                            </span>
                            <span className="text-slate-900 dark:text-slate-100">{f1.toFixed(1)} kWh</span>
                          </div>
                          <div className="flex items-center justify-between gap-4 font-mono tabular-nums pt-1 border-t border-slate-200 dark:border-slate-800 font-semibold">
                            <span className="text-slate-800 dark:text-slate-200">Totale</span>
                            <span className="text-emerald-700 dark:text-emerald-400">{tot.toFixed(1)} kWh</span>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Bar
                    dataKey="F1"
                    stackId="a"
                    fill="#F43F5E"
                    className="cursor-pointer"
                    onClick={(_barData, index) => setSelectedMonthIdx(index)}
                  />
                  <Bar
                    dataKey="F2"
                    stackId="a"
                    fill="#FBBF24"
                    className="cursor-pointer"
                    onClick={(_barData, index) => setSelectedMonthIdx(index)}
                  />
                  <Bar
                    dataKey="F3"
                    stackId="a"
                    fill="#38BDF8"
                    radius={[4, 4, 0, 0]}
                    className="cursor-pointer"
                    onClick={(_barData, index) => setSelectedMonthIdx(index)}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Touch-friendly month scroller + selected month F1/F2/F3 inspector */}
          {!loading && yearReadings.length > 0 && (
            <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {monthlyData.map((m) => {
                  const isActive = selectedMonthIdx === m.idx;
                  const hasData = m.days > 0;
                  return (
                    <button
                      key={m.idx}
                      type="button"
                      disabled={!hasData}
                      onClick={() => setSelectedMonthIdx(m.idx)}
                      className={`min-h-[42px] sm:min-h-[30px] px-3 sm:px-2.5 py-1.5 sm:py-1 text-xs font-mono font-medium rounded-lg sm:rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        isActive
                          ? 'bg-sky-600 text-white dark:bg-sky-400 dark:text-slate-950 font-semibold'
                          : hasData
                            ? 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                            : 'text-slate-400 dark:text-slate-600 opacity-50 cursor-not-allowed'
                      }`}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>

              {activeMonth && activeMonth.days > 0 && (
                <div className="space-y-2.5 pt-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {activeMonth.fullLabel} {selectedYear}
                      </span>{' '}
                      <span className="text-slate-400 dark:text-slate-600" aria-hidden="true">
                        ·
                      </span>{' '}
                      <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {activeMonth.days} gg · Picco {activeMonth.peakKw.toFixed(1)} kW
                      </span>
                    </div>
                    <div className="font-mono text-xs sm:text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {activeMonth.total.toFixed(1)} kWh{' '}
                      <span className="text-slate-400 dark:text-slate-600 font-normal">·</span>{' '}
                      <span className="text-emerald-700 dark:text-emerald-400">
                        € {activeMonth.cost.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 sm:gap-3 pt-1">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="w-2 h-2 rounded-xs bg-rose-500 shrink-0" />
                        <span>F1 Punta</span>
                      </div>
                      <div className="font-mono text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                        {activeMonth.F1.toFixed(1)} <span className="text-[10px] font-normal text-slate-500">kWh</span>
                      </div>
                    </div>
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="w-2 h-2 rounded-xs bg-amber-400 shrink-0" />
                        <span>F2 Interm.</span>
                      </div>
                      <div className="font-mono text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                        {activeMonth.F2.toFixed(1)} <span className="text-[10px] font-normal text-slate-500">kWh</span>
                      </div>
                    </div>
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="w-2 h-2 rounded-xs bg-sky-400 shrink-0" />
                        <span>F3 Fuori p.</span>
                      </div>
                      <div className="font-mono text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                        {activeMonth.F3.toFixed(1)} <span className="text-[10px] font-normal text-slate-500">kWh</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {stats.totalKwh > 0 && (
                <div className="pt-2 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    <span>Ripartizione annua {selectedYear}</span>
                    <span className="font-mono">
                      F1 {annualBands.f1Pct}% · F2 {annualBands.f2Pct}% · F3 {annualBands.f3Pct}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full overflow-hidden flex bg-slate-100 dark:bg-slate-800">
                    {annualBands.f1Pct > 0 && (
                      <div className="bg-rose-500 h-full" style={{ width: `${annualBands.f1Pct}%` }} />
                    )}
                    {annualBands.f2Pct > 0 && (
                      <div className="bg-amber-400 h-full" style={{ width: `${annualBands.f2Pct}%` }} />
                    )}
                    {annualBands.f3Pct > 0 && (
                      <div className="bg-sky-400 h-full" style={{ width: `${annualBands.f3Pct}%` }} />
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
              </section>
            );
          }

          return (
            <section
              key="plant_status"
              ref={getSectionRef('plant_status')}
              className={`${
                kpisSeparatesPanels ? 'lg:col-span-3' : 'lg:col-span-1'
              } bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl sm:rounded-xl p-4 sm:p-6 flex flex-col justify-between shadow-xs dark:shadow-none`}
            >
              <div>
                <div
                  {...getHeaderHoldProps('plant_status', visibleSectionIds)}
                  className="flex items-start gap-2 select-none"
                >
                  <span
                    role="presentation"
                    data-section-grip="true"
                    onClick={(e) => e.stopPropagation()}
                    title="Trascina per riordinare la sezione"
                    aria-label="Trascina per riordinare Stato Impianto Integrato"
                    className="inline-flex items-center justify-center w-8 h-8 -ml-1 rounded-lg text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 cursor-grab active:cursor-grabbing touch-none shrink-0 transition-colors"
                  >
                    <GripVertical className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      Stato Impianto Integrato
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Coordinamento Ariston + NeaSmart
                    </p>
                  </div>
                </div>

            <div className="mt-4 sm:mt-5 divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              <div className="min-h-[44px] py-2.5 flex items-center justify-between gap-3">
                <span className="text-slate-500 dark:text-slate-400">Zona Giorno</span>
                <span className="font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                  {config.zoneLivingTarget.toFixed(1)} °C
                </span>
              </div>
              <div className="min-h-[44px] py-2.5 flex items-center justify-between gap-3">
                <span className="text-slate-500 dark:text-slate-400">Zona Notte</span>
                <span className="font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                  {config.zoneBedroomTarget.toFixed(1)} °C
                </span>
              </div>
              <div className="min-h-[44px] py-2.5 flex items-center justify-between gap-3">
                <span className="text-slate-500 dark:text-slate-400">Acqua Calda (ACS)</span>
                <span className="font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                  {config.dhwTargetTemp} °C
                </span>
              </div>
              <div className="min-h-[44px] py-2.5 flex items-center justify-between gap-3">
                <span className="text-slate-500 dark:text-slate-400">Potenza Contratto</span>
                <span className="font-mono text-xs text-slate-800 dark:text-slate-200 tabular-nums">
                  6.0 kW
                </span>
              </div>
              <div className="min-h-[44px] py-2.5 flex items-center justify-between gap-3">
                <span className="text-slate-500 dark:text-slate-400">Codice POD</span>
                <span className="font-mono text-xs text-sky-700 dark:text-sky-400 tabular-nums truncate">
                  {config.podCode}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-5 sm:mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col gap-2.5 sm:gap-2">
            <button
              type="button"
              onClick={() => onNavigate('consumi')}
              className="w-full min-h-[48px] sm:min-h-[40px] inline-flex items-center justify-between px-4 py-3 sm:py-2.5 text-sm sm:text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 dark:text-slate-950 dark:bg-sky-500 dark:hover:bg-sky-400 rounded-xl sm:rounded-lg transition-colors"
            >
              <span>Calendario giornaliero {selectedYear}</span>
              <ArrowRight className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('domotica')}
              className="w-full min-h-[48px] sm:min-h-[40px] inline-flex items-center justify-between px-4 py-3 sm:py-2.5 text-sm sm:text-xs font-medium text-slate-800 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl sm:rounded-lg transition-colors"
            >
              <span>Controlla Ariston &amp; NeaSmart</span>
              <ArrowRight className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
            </button>
          </div>
            </section>
          );
        })}
      </div>

      <SectionDragOverlay
        dragState={dragState}
        visibleIds={visibleSectionIds}
        sectionMetaMap={sectionMetaMap}
        initialIndex={dragInitialIndexRef.current}
        slotPitch={dragSlotPitch}
        getDragSlotRef={getDragSlotRef}
      />
    </div>
  );
}
