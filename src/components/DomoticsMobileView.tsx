import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Clock,
  Droplets,
  Flame,
  Gauge,
  Minus,
  MoreHorizontal,
  Pencil,
  Plus,
  Power,
  Search,
  ShieldCheck,
  Snowflake,
  Thermometer,
  Trash2,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import {
  AristonMode,
  AristonProfile,
  ClimateAutopilotConfig,
  ClimateSession,
  EnergyReading,
  HomeSystemConfig,
  NeaSmartFanSpeed,
  RoomId,
} from '../types/home';
import { formatReadingDate } from '../utils/edistribuzioneCsv';
import {
  formatDurationCompact,
  formatSlotsSummary,
  getSessionTimeSlots,
  getTotalSlotsDurationHours,
  isAllDaySlots,
  isVmcMaxForDate,
} from '../utils/climateTime';
import { triggerHaptic } from '../utils/haptics';
import { AccessUnlockBanner } from './AccessUnlockBanner';
import { ClimateAutopilotCard, ClimateAutopilotInput } from './ClimateAutopilotCard';
import { SplitSortControl, SplitSortDirection, SplitSortOption } from './SplitSortControl';
import { SwipeableSheet } from './SwipeableSheet';

export type DomoticsMobileTabId = 'autopilot' | 'ariston' | 'neasmart' | 'consumi';
export type DomoticsMobileFilterId = 'tutte' | 'riscaldamento' | 'raffrescamento' | 'vmc';
export type DomoticsMobileSortKey = 'date' | 'totalKwh' | 'targetTemp';

const ARISTON_MODES: { value: AristonMode; label: string; icon: typeof Flame }[] = [
  { value: 'riscaldamento', label: 'Riscaldamento', icon: Flame },
  { value: 'raffrescamento', label: 'Raffrescamento', icon: Snowflake },
  { value: 'acs_solo', label: 'Solo ACS', icon: Droplets },
  { value: 'spento', label: 'Spento', icon: Power },
];

const ARISTON_PROFILES: { value: AristonProfile; label: string }[] = [
  { value: 'eco', label: 'Eco' },
  { value: 'comfort', label: 'Comfort' },
  { value: 'boost', label: 'Boost' },
];

const FAN_SPEEDS: { value: NeaSmartFanSpeed; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'bassa', label: 'Bassa' },
  { value: 'media', label: 'Media' },
  { value: 'alta', label: 'Alta' },
];

const ROOM_LABELS: Record<RoomId, string> = {
  salone: 'Salone',
  roberta: 'Roberta',
  bagno1: 'Bagno 1',
  matrimoniale: 'Matrimoniale',
  bagno2: 'Bagno 2',
  maurizio: 'Maurizio',
};

const LOG_SORT_OPTIONS: readonly SplitSortOption<DomoticsMobileSortKey>[] = [
  { key: 'date', label: 'Data sessione', shortLabel: 'Data', defaultDir: 'desc' },
  { key: 'totalKwh', label: 'Consumo (kWh)', shortLabel: 'Consumo', defaultDir: 'desc' },
  { key: 'targetTemp', label: 'Temperatura (°C)', shortLabel: 'Temp.', defaultDir: 'desc' },
];

interface MobileSliderStepperProps {
  label: string;
  value: number;
  unit: string;
  min: number;
  max: number;
  step?: number;
  accentTone?: 'brand' | 'sky';
  disabled?: boolean;
  onCommit: (nextValue: number) => void;
}

function MobileSliderStepper({
  label,
  value,
  unit,
  min,
  max,
  step = 1,
  accentTone = 'brand',
  disabled = false,
  onCommit,
}: MobileSliderStepperProps) {
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  function clamp(v: number) {
    return Math.min(max, Math.max(min, v));
  }

  function stepBy(delta: number) {
    if (disabled) return;
    triggerHaptic('light');
    const next = clamp(Math.round((draft + delta) * 10) / 10);
    setDraft(next);
    if (next !== value) {
      onCommit(next);
    }
  }

  function flushDraft() {
    if (disabled) return;
    const next = clamp(draft);
    if (next !== value) {
      triggerHaptic('selection');
      onCommit(next);
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-950/60 p-3.5 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">{label}</span>
        <span className="text-base font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
          {draft} {unit}
        </span>
      </div>

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          disabled={disabled || draft <= min}
          onClick={() => stepBy(-step)}
          aria-label={`Riduci ${label}`}
          className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 disabled:opacity-40 transition-transform active:scale-95 shrink-0"
        >
          <Minus className="w-4 h-4" />
        </button>

        <div className="flex-1 flex items-center py-2">
          <input
            type="range"
            min={min}
            max={max}
            step={step}
            disabled={disabled}
            value={draft}
            onChange={(e) => setDraft(Number(e.target.value))}
            onMouseUp={flushDraft}
            onTouchEnd={flushDraft}
            onKeyUp={flushDraft}
            className={`w-full h-2.5 rounded-lg cursor-pointer ${
              accentTone === 'sky'
                ? 'accent-sky-600 dark:accent-sky-400'
                : 'accent-brand-600 dark:accent-brand-400'
            }`}
          />
        </div>

        <button
          type="button"
          disabled={disabled || draft >= max}
          onClick={() => stepBy(step)}
          aria-label={`Aumenta ${label}`}
          className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 disabled:opacity-40 transition-transform active:scale-95 shrink-0"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

export interface DomoticsMobileViewProps {
  config: HomeSystemConfig;
  climateLogs: ClimateSession[];
  todaySessions: ClimateSession[];
  todayVmcMax: boolean;
  vmcDaysMap?: Map<string, boolean>;
  readingsByDate: Map<string, EnergyReading>;
  climateAutopilot?: ClimateAutopilotConfig | null;
  readOnly: boolean;
  saving: boolean;
  savedNotice: boolean;
  sessionFilter: DomoticsMobileFilterId;
  setSessionFilter: (filter: DomoticsMobileFilterId) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  sortKey: DomoticsMobileSortKey;
  sortDir: SplitSortDirection;
  onChangeSort: (key: DomoticsMobileSortKey, dir: SplitSortDirection) => void;
  onToggleSortDir: () => void;
  filteredAndSortedLogs: ClimateSession[];
  onSignIn?: () => void;
  onUpdateConfig: (patch: Partial<HomeSystemConfig>) => Promise<void>;
  onActivateAutopilot?: (input: ClimateAutopilotInput) => Promise<void>;
  onTurnOffAutopilot?: (removeTodayAutoSession: boolean) => Promise<void>;
  onOpenNewSession: () => void;
  onOpenEditSession: (log: ClimateSession) => void;
  onRequestDeleteSession: (log: ClimateSession) => void;
}

export function DomoticsMobileView({
  config,
  climateLogs,
  todaySessions,
  todayVmcMax,
  vmcDaysMap,
  readingsByDate,
  climateAutopilot = null,
  readOnly,
  saving,
  savedNotice,
  sessionFilter,
  setSessionFilter,
  searchQuery,
  setSearchQuery,
  sortKey,
  sortDir,
  onChangeSort,
  onToggleSortDir,
  filteredAndSortedLogs,
  onSignIn,
  onUpdateConfig,
  onActivateAutopilot,
  onTurnOffAutopilot,
  onOpenNewSession,
  onOpenEditSession,
  onRequestDeleteSession,
}: DomoticsMobileViewProps) {
  const [activeTab, setActiveTab] = useState<DomoticsMobileTabId>('autopilot');
  const [actionSession, setActionSession] = useState<ClimateSession | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef(false);

  // Bottom Thumb-Dock Search Drawer State
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const portalRef = useRef<HTMLDivElement | null>(null);
  const resultsScrollRef = useRef<HTMLDivElement | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const touchStartTimeRef = useRef<number>(0);
  const dragAllowedRef = useRef<boolean>(false);

  useEffect(() => {
    const portalEl = portalRef.current;
    if (!portalEl || typeof window === 'undefined') return;
    let rafId: number | null = null;
    const syncViewport = () => {
      rafId = null;
      const vv = window.visualViewport;
      if (!drawerOpen || !vv) {
        portalEl.style.top = '';
        portalEl.style.height = '';
        return;
      }
      portalEl.style.top = `${Math.max(0, Math.round(vv.offsetTop))}px`;
      portalEl.style.height = `${Math.max(240, Math.round(vv.height))}px`;
    };
    const scheduleSync = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(syncViewport);
    };
    syncViewport();
    const vv = window.visualViewport;
    vv?.addEventListener('resize', scheduleSync);
    vv?.addEventListener('scroll', scheduleSync);
    window.addEventListener('resize', scheduleSync);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      vv?.removeEventListener('resize', scheduleSync);
      vv?.removeEventListener('scroll', scheduleSync);
      window.removeEventListener('resize', scheduleSync);
      portalEl.style.top = '';
      portalEl.style.height = '';
    };
  }, [drawerOpen]);

  useEffect(() => {
    if (!drawerOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [drawerOpen]);

  function openDrawer() {
    triggerHaptic('light');
    setDrawerOpen(true);
    setDragOffsetY(0);
    setTimeout(() => {
      inputRef.current?.focus();
    }, 60);
  }

  function closeDrawer() {
    inputRef.current?.blur();
    setDrawerOpen(false);
    setDragOffsetY(0);
    setIsDragging(false);
  }

  function handleSwipeStart(e: React.TouchEvent, fromScrollContainer = false) {
    if (e.touches.length !== 1) return;
    if (fromScrollContainer && resultsScrollRef.current && resultsScrollRef.current.scrollTop > 4) {
      dragAllowedRef.current = false;
      return;
    }
    dragAllowedRef.current = true;
    touchStartYRef.current = e.touches[0].clientY;
    touchStartTimeRef.current = Date.now();
  }

  function handleSwipeMove(e: React.TouchEvent, fromScrollContainer = false) {
    if (!dragAllowedRef.current || touchStartYRef.current === null) return;
    if (fromScrollContainer && resultsScrollRef.current && resultsScrollRef.current.scrollTop > 4) {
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
    if (shouldClose) closeDrawer();
    else setDragOffsetY(0);
  }

  function startCardPress(log: ClimateSession) {
    longPressTriggeredRef.current = false;
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
    }
    longPressTimerRef.current = window.setTimeout(() => {
      longPressTriggeredRef.current = true;
      triggerHaptic('medium');
      setActionSession(log);
    }, 420);
  }

  function cancelCardPress() {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  }

  const aristonModeLabel =
    ARISTON_MODES.find((m) => m.value === config.aristonMode)?.label || config.aristonMode;
  const fanSpeedLabel =
    FAN_SPEEDS.find((f) => f.value === config.neasmartFanSpeed)?.label || config.neasmartFanSpeed;
  const latestLogReading = climateLogs[0] ? readingsByDate.get(climateLogs[0].date) : undefined;

  const consumptionStats = useMemo(() => {
    let matchedCount = 0;
    let totalKwh = 0;
    let totalEur = 0;
    let vmcCount = 0;
    for (const log of climateLogs) {
      if (isVmcMaxForDate(log.date, vmcDaysMap, [log])) vmcCount += 1;
      const r = readingsByDate.get(log.date);
      if (r) {
        matchedCount += 1;
        totalKwh += r.totalKwh;
        totalEur += r.estimatedCostEur;
      }
    }
    return {
      matchedCount,
      avgKwh: matchedCount > 0 ? totalKwh / matchedCount : 0,
      avgEur: matchedCount > 0 ? totalEur / matchedCount : 0,
      vmcCount,
    };
  }, [climateLogs, readingsByDate, vmcDaysMap]);

  const searchHits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return climateLogs
      .filter((log) => {
        const roomStr = log.rooms.map((r) => ROOM_LABELS[r] || r).join(' ');
        const dateStr = formatReadingDate(log.date);
        const modeStr = log.mode === 'riscaldamento' ? 'riscaldamento caldo' : 'raffrescamento freddo';
        const vmcStr = isVmcMaxForDate(log.date, vmcDaysMap, [log]) ? 'vmc max' : '';
        return `${roomStr} ${dateStr} ${log.notes || ''} ${modeStr} ${vmcStr}`
          .toLowerCase()
          .includes(q);
      })
      .slice(0, 8);
  }, [climateLogs, searchQuery, vmcDaysMap]);

  const liveActionSession = useMemo(() => {
    if (!actionSession) return null;
    return climateLogs.find((l) => l.id === actionSession.id) || actionSession;
  }, [actionSession, climateLogs]);

  const tabs: Array<{ id: DomoticsMobileTabId; label: string }> = [
    { id: 'autopilot', label: `Autopilot & Log (${climateLogs.length})` },
    { id: 'ariston', label: 'Ariston' },
    { id: 'neasmart', label: 'NeaSmart' },
    { id: 'consumi', label: 'Consumi' },
  ];

  // ==================== PORTALED BOTTOM THUMB-DOCK ====================
  const bottomDockPortalNode = (
    <div
      ref={portalRef}
      className={`md:hidden fixed inset-x-0 ${
        drawerOpen
          ? 'top-0 h-[100dvh] z-[75] flex flex-col justify-end overflow-hidden bg-slate-950/50 backdrop-blur-[2px]'
          : 'bottom-0 z-[70] pointer-events-none'
      }`}
      onClick={(e) => {
        if (drawerOpen && e.target === e.currentTarget) closeDrawer();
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
        onTouchStart={drawerOpen ? (e) => handleSwipeStart(e, false) : undefined}
        onTouchMove={drawerOpen ? (e) => handleSwipeMove(e, false) : undefined}
        onTouchEnd={drawerOpen ? handleSwipeEnd : undefined}
        onTouchCancel={drawerOpen ? handleSwipeEnd : undefined}
      >
        {drawerOpen && (
          <>
            <div className="pt-2.5 pb-1 flex flex-col items-center shrink-0">
              <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
            </div>

            <div
              ref={resultsScrollRef}
              onTouchStart={(e) => {
                e.stopPropagation();
                handleSwipeStart(e, true);
              }}
              onTouchMove={(e) => {
                e.stopPropagation();
                handleSwipeMove(e, true);
              }}
              onTouchEnd={(e) => {
                e.stopPropagation();
                handleSwipeEnd();
              }}
              className="flex-1 min-h-0 overflow-y-auto px-3 pb-2 space-y-2.5"
            >
              {!searchQuery.trim() ? (
                <div className="py-5 text-center space-y-2">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Cerca per stanza, data, modalità o VMC Max nel registro accensioni.
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    {['Salone', 'Roberta', 'Maurizio', 'VMC', 'Raffrescamento', 'Riscaldamento'].map(
                      (chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => {
                            triggerHaptic('selection');
                            setSearchQuery(chip);
                          }}
                          className="min-h-[36px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200"
                        >
                          {chip}
                        </button>
                      )
                    )}
                  </div>
                </div>
              ) : searchHits.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  Nessuna accensione corrisponde a &quot;{searchQuery}&quot;.
                </div>
              ) : (
                <div className="space-y-1">
                  <div className="px-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Accensioni trovate ({searchHits.length})
                  </div>
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
                    {searchHits.map((log) => {
                      const dayReading = readingsByDate.get(log.date);
                      return (
                        <button
                          key={log.id}
                          type="button"
                          onClick={() => {
                            triggerHaptic('light');
                            closeDrawer();
                            setActiveTab('autopilot');
                            setActionSession(log);
                          }}
                          className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left active:bg-slate-50 dark:active:bg-slate-800/60"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {formatReadingDate(log.date)} ·{' '}
                              {log.mode === 'riscaldamento' ? 'Risc.' : 'Raffr.'} ·{' '}
                              {log.targetTemp.toFixed(1)} °C
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                              {log.rooms.map((r) => ROOM_LABELS[r] || r).join(', ')}
                            </div>
                          </div>
                          {dayReading && (
                            <span className="font-mono font-bold text-xs text-sky-700 dark:text-sky-300 tabular-nums shrink-0">
                              {dayReading.totalKwh.toFixed(1)} kWh
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        <div className="px-3 pt-2 pb-[max(0.65rem,env(safe-area-inset-bottom))] flex items-center gap-2">
          {drawerOpen ? (
            <>
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={inputRef}
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cerca stanza, data o VMC..."
                  className="w-full h-11 pl-10 pr-9 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-base text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-sky-500"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Svuota ricerca"
                    className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-slate-400"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                className="min-h-[44px] px-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0"
              >
                Chiudi
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={openDrawer}
                className="flex-1 min-w-0 min-h-[46px] px-3.5 rounded-2xl bg-slate-100/95 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-2.5 text-left active:scale-[0.99] transition-transform"
              >
                <Search className="w-4 h-4 text-slate-400 shrink-0" />
                <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {searchQuery.trim()
                    ? `Filtro: "${searchQuery.trim()}"`
                    : 'Cerca stanza, data o nota...'}
                </span>
              </button>

              {!readOnly && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    onOpenNewSession();
                  }}
                  aria-label="Nuova accensione NeaSmart"
                  className="min-h-[46px] px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-400 dark:hover:bg-emerald-300 text-white dark:text-slate-950 font-semibold text-xs inline-flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-transform shrink-0"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>Accensione</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-4 pb-28">
      {/* ==================== COMPACT MOBILE HEADER ==================== */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[22px] font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-tight">
            Clima &amp; Domotica
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
            NeaSmart 6 stanze · Pompa Ariston · e-distribuzione
          </p>
        </div>
        {savedNotice && (
          <div className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-xs font-semibold text-emerald-700 dark:text-emerald-300 shrink-0">
            <Check className="w-3.5 h-3.5" />
            <span>Salvato</span>
          </div>
        )}
      </div>

      <AccessUnlockBanner
        isSignedIn={!readOnly}
        onSignIn={onSignIn}
        pageName="Clima & Domotica"
        unlockedFeatures={[
          'Modifica impostazioni Ariston, deumidificatore NeaSmart e tariffa kWh',
          'Imposta o spegni l’Autopilot Clima giornaliero con copia automatica',
          'Registra, modifica o elimina sessioni clima per le 6 stanze',
        ]}
      />

      {/* ==================== HERO LIVE TELEMETRY BENTO ==================== */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => {
            triggerHaptic('selection');
            setActiveTab('autopilot');
          }}
          className={`text-left rounded-2xl border p-3.5 space-y-1 transition-all active:scale-[0.98] ${
            activeTab === 'autopilot'
              ? 'border-emerald-400 dark:border-emerald-500/60 bg-emerald-50/70 dark:bg-emerald-950/25'
              : 'border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90'
          }`}
        >
          <div className="flex items-center justify-between gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <span>Autopilot</span>
            <Power
              className={`w-3.5 h-3.5 ${
                climateAutopilot?.active
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-slate-400'
              }`}
            />
          </div>
          <div className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums truncate">
            {climateAutopilot?.active
              ? `Acceso · ${climateAutopilot.targetTemp.toFixed(1)} °C`
              : 'Spento'}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
            {todaySessions.length > 0
              ? `${todaySessions.length} sessione oggi`
              : 'Nessuna sessione oggi'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            triggerHaptic('selection');
            setActiveTab('ariston');
          }}
          className={`text-left rounded-2xl border p-3.5 space-y-1 transition-all active:scale-[0.98] ${
            activeTab === 'ariston'
              ? 'border-amber-400 dark:border-amber-500/60 bg-amber-50/70 dark:bg-amber-950/25'
              : 'border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90'
          }`}
        >
          <div className="flex items-center justify-between gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <span>Pompa Ariston</span>
            {config.aristonMode === 'raffrescamento' ? (
              <Snowflake className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            ) : (
              <Flame className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
            )}
          </div>
          <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
            {aristonModeLabel}
          </div>
          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate tabular-nums">
            Mandata {config.floorFlowTemp}° · ACS {config.dhwTargetTemp}°
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            triggerHaptic('selection');
            setActiveTab('neasmart');
          }}
          className={`text-left rounded-2xl border p-3.5 space-y-1 transition-all active:scale-[0.98] ${
            activeTab === 'neasmart'
              ? 'border-sky-400 dark:border-sky-500/60 bg-sky-50/70 dark:bg-sky-950/25'
              : 'border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90'
          }`}
        >
          <div className="flex items-center justify-between gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <span>Deumidificatore</span>
            <Droplets className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
          </div>
          <div className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums truncate">
            {config.neasmartPower ? `Attivo · ${config.neasmartTargetHumidity}% UR` : 'In standby'}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            Ventola {fanSpeedLabel}
            {config.dewPointProtection ? ' · Rugiada OK' : ''}
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            triggerHaptic('selection');
            setActiveTab('consumi');
          }}
          className={`text-left rounded-2xl border p-3.5 space-y-1 transition-all active:scale-[0.98] ${
            activeTab === 'consumi'
              ? 'border-sky-400 dark:border-sky-500/60 bg-sky-50/70 dark:bg-sky-950/25'
              : 'border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90'
          }`}
        >
          <div className="flex items-center justify-between gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <span>Consumi Clima</span>
            <Zap className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
          </div>
          <div className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums truncate">
            {latestLogReading ? `${latestLogReading.totalKwh.toFixed(1)} kWh` : `${climateLogs.length} log`}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
            {climateLogs.length} sessioni · {consumptionStats.vmcCount} VMC Max
          </div>
        </button>
      </div>

      {/* ==================== SCROLLABLE SEGMENTED TAB STRIP ==================== */}
      <div className="-mx-4 px-4 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="inline-flex items-center gap-1.5 py-0.5 min-w-max">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  setActiveTab(tab.id);
                }}
                className={`min-h-[42px] px-3.5 py-1.5 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ==================== TAB 1: AUTOPILOT & SESSION LOG ==================== */}
      {activeTab === 'autopilot' && (
        <div className="space-y-4">
          {onActivateAutopilot && onTurnOffAutopilot && (
            <ClimateAutopilotCard
              autopilot={climateAutopilot}
              todaySessions={todaySessions}
              todayVmcMax={todayVmcMax}
              readOnly={readOnly}
              onActivateAutopilot={onActivateAutopilot}
              onTurnOffAutopilot={onTurnOffAutopilot}
            />
          )}

          {/* Filter & SplitSort Row */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Registro Accensioni (6 Stanze)
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {filteredAndSortedLogs.length} su {climateLogs.length} · Tocca o tieni premuto
                </p>
              </div>
              <SplitSortControl
                value={sortKey}
                direction={sortDir}
                options={LOG_SORT_OPTIONS}
                onChangeKey={onChangeSort}
                onToggleDirection={onToggleSortDir}
                size="sm"
              />
            </div>

            <div className="-mx-4 px-4 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <div className="inline-flex items-center gap-1.5 min-w-max">
                {(
                  [
                    { id: 'tutte', label: 'Tutte' },
                    { id: 'riscaldamento', label: 'Risc.' },
                    { id: 'raffrescamento', label: 'Raffr.' },
                    { id: 'vmc', label: 'VMC Max' },
                  ] as { id: DomoticsMobileFilterId; label: string }[]
                ).map((flt) => {
                  const active = sessionFilter === flt.id;
                  return (
                    <button
                      key={flt.id}
                      type="button"
                      onClick={() => {
                        triggerHaptic('selection');
                        setSessionFilter(flt.id);
                      }}
                      className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950'
                          : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {flt.label}
                    </button>
                  );
                })}
                {searchQuery.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setSearchQuery('');
                    }}
                    className="min-h-[38px] px-3 rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-200 text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <span>&quot;{searchQuery.trim()}&quot;</span>
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {filteredAndSortedLogs.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-8 text-center space-y-2.5">
              <Thermometer className="w-7 h-7 text-slate-400 mx-auto" />
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {climateLogs.length === 0
                  ? 'Nessuna accensione NeaSmart registrata. Usa il tasto "+ Accensione" in basso.'
                  : 'Nessuna sessione corrisponde ai filtri selezionati.'}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredAndSortedLogs.map((log) => {
                const dayReading = readingsByDate.get(log.date);
                const slots = getSessionTimeSlots(log);
                const durationStr = formatDurationCompact(getTotalSlotsDurationHours(slots));
                const rowVmcMax = isVmcMaxForDate(log.date, vmcDaysMap, [log]);
                const isHeat = log.mode === 'riscaldamento';

                return (
                  <article
                    key={log.id}
                    onClick={() => {
                      if (longPressTriggeredRef.current) {
                        longPressTriggeredRef.current = false;
                        return;
                      }
                      if (!readOnly) {
                        triggerHaptic('light');
                        setActionSession(log);
                      }
                    }}
                    onTouchStart={() => !readOnly && startCardPress(log)}
                    onTouchEnd={cancelCardPress}
                    onTouchMove={cancelCardPress}
                    onTouchCancel={cancelCardPress}
                    onContextMenu={(e) => {
                      if (!readOnly) {
                        e.preventDefault();
                        triggerHaptic('medium');
                        setActionSession(log);
                      }
                    }}
                    className={`rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-3.5 space-y-2 ${
                      !readOnly ? 'active:scale-[0.99] transition-transform' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                            isHeat
                              ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300'
                              : 'bg-sky-500/12 text-sky-700 dark:text-sky-300'
                          }`}
                        >
                          {isHeat ? (
                            <Flame className="w-4 h-4" />
                          ) : (
                            <Snowflake className="w-4 h-4" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                            {formatReadingDate(log.date)}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {isHeat ? 'Riscaldamento' : 'Raffrescamento'}
                            {rowVmcMax ? ' · VMC Max' : ''}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <div className="text-right font-mono tabular-nums">
                          {dayReading ? (
                            <>
                              <div className="text-xs font-bold text-sky-700 dark:text-sky-300">
                                {dayReading.totalKwh.toFixed(1)} kWh
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                € {dayReading.estimatedCostEur.toFixed(2)}
                              </div>
                            </>
                          ) : (
                            <span className="text-xs text-slate-400">— kWh</span>
                          )}
                        </div>
                        {!readOnly && (
                          <MoreHorizontal className="w-4 h-4 text-slate-400 ml-0.5 shrink-0" />
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs pt-0.5">
                      <span className="text-base font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                        {log.targetTemp > 0 ? `${log.targetTemp.toFixed(1)} °C` : '? °C'}
                      </span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                        ·
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                        <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        {isAllDaySlots(slots)
                          ? '24h (tutto il giorno)'
                          : `${formatSlotsSummary(slots)}${durationStr ? ` · ${durationStr}` : ''}`}
                      </span>
                      {rowVmcMax && (
                        <>
                          <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                            ·
                          </span>
                          <span className="inline-flex items-center gap-1 font-semibold text-fuchsia-700 dark:text-fuchsia-300">
                            <Wind className="w-3.5 h-3.5 shrink-0" />
                            VMC Max
                          </span>
                        </>
                      )}
                    </div>

                    <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {log.rooms.map((r) => ROOM_LABELS[r] || r).join(' · ')}
                      {log.notes && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {log.notes}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 2: POMPA DI CALORE ARISTON ==================== */}
      {activeTab === 'ariston' && (
        <section
          className={`rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 space-y-4 ${
            readOnly ? 'pointer-events-none opacity-85' : ''
          }`}
        >
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Pompa di Calore Ariston
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Impianto radiante a pavimento e Acqua Calda Sanitaria
              </p>
            </div>
            {config.aristonMode === 'raffrescamento' ? (
              <Snowflake className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" />
            ) : (
              <Flame className="w-5 h-5 text-amber-500 dark:text-amber-400 shrink-0" />
            )}
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Modalità operativa
            </span>
            <div className="grid grid-cols-2 gap-2">
              {ARISTON_MODES.map((m) => {
                const Icon = m.icon;
                const active = config.aristonMode === m.value;
                return (
                  <button
                    key={m.value}
                    type="button"
                    disabled={saving}
                    onClick={() => {
                      triggerHaptic('selection');
                      const nextFlow =
                        m.value === 'raffrescamento'
                          ? Math.min(config.floorFlowTemp, 19)
                          : m.value === 'riscaldamento'
                            ? Math.max(config.floorFlowTemp, 32)
                            : config.floorFlowTemp;
                      void onUpdateConfig({ aristonMode: m.value, floorFlowTemp: nextFlow });
                    }}
                    className={`min-h-[52px] px-3 py-2.5 rounded-2xl border flex items-center gap-2.5 text-left transition-all active:scale-[0.98] ${
                      active
                        ? 'bg-brand-600 border-brand-600 text-white dark:bg-brand-400 dark:border-brand-400 dark:text-slate-950 font-semibold'
                        : 'bg-slate-50/75 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-medium'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="text-xs truncate">{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Profilo energetico
            </span>
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl">
              {ARISTON_PROFILES.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    triggerHaptic('selection');
                    void onUpdateConfig({ aristonProfile: p.value });
                  }}
                  className={`min-h-[44px] px-3 py-2 text-xs rounded-xl transition-colors active:scale-[0.98] ${
                    config.aristonProfile === p.value
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-bold shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 font-medium'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <MobileSliderStepper
            label="Temperatura mandata pavimento"
            value={config.floorFlowTemp}
            unit="°C"
            min={14}
            max={45}
            step={1}
            disabled={saving}
            onCommit={(val) => void onUpdateConfig({ floorFlowTemp: val })}
          />

          <MobileSliderStepper
            label="Acqua Calda Sanitaria (ACS)"
            value={config.dhwTargetTemp}
            unit="°C"
            min={40}
            max={60}
            step={1}
            disabled={saving}
            onCommit={(val) => void onUpdateConfig({ dhwTargetTemp: val })}
          />
        </section>
      )}

      {/* ==================== TAB 3: DEUMIDIFICATORE NEASMART ==================== */}
      {activeTab === 'neasmart' && (
        <section
          className={`rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 space-y-4 ${
            readOnly ? 'pointer-events-none opacity-85' : ''
          }`}
        >
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Deumidificatore NeaSmart
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Controllo igrometrico e protezione raffrescamento
              </p>
            </div>
            <Droplets className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" />
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={config.neasmartPower}
            disabled={saving}
            onClick={() => {
              triggerHaptic('selection');
              void onUpdateConfig({ neasmartPower: !config.neasmartPower });
            }}
            className="w-full min-h-[62px] px-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-950/60 flex items-center justify-between gap-4 text-left active:scale-[0.99] transition-transform"
          >
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Stato unità NeaSmart
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {config.neasmartPower
                  ? 'Deumidificazione attiva secondo setpoint'
                  : 'Unità spenta / in standby'}
              </div>
            </div>
            <span
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                config.neasmartPower ? 'bg-sky-600 dark:bg-sky-500' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  config.neasmartPower ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </span>
          </button>

          <MobileSliderStepper
            label="Umidità relativa target (UR)"
            value={config.neasmartTargetHumidity}
            unit="%"
            min={40}
            max={65}
            step={1}
            accentTone="sky"
            disabled={saving}
            onCommit={(val) => void onUpdateConfig({ neasmartTargetHumidity: val })}
          />

          <div className="space-y-2">
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Velocità ventilazione
            </span>
            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl">
              {FAN_SPEEDS.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    triggerHaptic('selection');
                    void onUpdateConfig({ neasmartFanSpeed: f.value });
                  }}
                  className={`min-h-[46px] px-3 py-2 text-xs rounded-xl transition-colors active:scale-[0.98] ${
                    config.neasmartFanSpeed === f.value
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-bold shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 font-medium'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={config.dewPointProtection}
            disabled={saving}
            onClick={() => {
              triggerHaptic('selection');
              void onUpdateConfig({ dewPointProtection: !config.dewPointProtection });
            }}
            className="w-full min-h-[68px] px-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-950/60 flex items-center justify-between gap-3 text-left active:scale-[0.99] transition-transform"
          >
            <div className="flex items-start gap-3 min-w-0">
              <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Protezione Punto di Rugiada
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                  Deumidificazione automatica in raffrescamento a pavimento.
                </p>
              </div>
            </div>
            <span
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                config.dewPointProtection
                  ? 'bg-emerald-600 dark:bg-emerald-500'
                  : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  config.dewPointProtection ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </span>
          </button>
        </section>
      )}

      {/* ==================== TAB 4: CONSUMI & CORRELAZIONE ==================== */}
      {activeTab === 'consumi' && (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-3 space-y-0.5">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Sessioni</div>
              <div className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {climateLogs.length}
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                {consumptionStats.matchedCount} con kWh
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-3 space-y-0.5">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Media gg</div>
              <div className="text-base font-bold font-mono tabular-nums text-sky-700 dark:text-sky-300">
                {consumptionStats.avgKwh.toFixed(1)} kWh
              </div>
              <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                ~€ {consumptionStats.avgEur.toFixed(2)}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-3 space-y-0.5">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">VMC Max</div>
              <div className="text-base font-bold font-mono tabular-nums text-fuchsia-700 dark:text-fuchsia-300">
                {consumptionStats.vmcCount}
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">giorni</div>
            </div>
          </div>

          <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
                <Gauge className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                <span>Correlazione Sessioni ↔ e-distribuzione</span>
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                Ultimi {Math.min(20, climateLogs.length)}
              </span>
            </div>

            {climateLogs.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                Nessuna sessione clima salvata finora.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {climateLogs.slice(0, 20).map((log) => {
                  const dayReading = readingsByDate.get(log.date);
                  const rowVmc = isVmcMaxForDate(log.date, vmcDaysMap, [log]);
                  return (
                    <button
                      key={log.id}
                      type="button"
                      onClick={() => {
                        if (!readOnly) {
                          triggerHaptic('light');
                          setActionSession(log);
                        }
                      }}
                      className="w-full min-h-[54px] px-4 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-50 dark:active:bg-slate-800/60"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                          {formatReadingDate(log.date)} ·{' '}
                          <span
                            className={
                              log.mode === 'riscaldamento'
                                ? 'text-amber-700 dark:text-amber-300'
                                : 'text-sky-700 dark:text-sky-300'
                            }
                          >
                            {log.mode === 'riscaldamento' ? 'Risc.' : 'Raffr.'}
                          </span>
                          {rowVmc ? ' · VMC' : ''}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                          {log.targetTemp.toFixed(1)} °C ·{' '}
                          {log.rooms.map((r) => ROOM_LABELS[r] || r).join(', ')}
                        </div>
                      </div>
                      <div className="text-right font-mono tabular-nums shrink-0">
                        {dayReading ? (
                          <>
                            <div className="text-xs font-bold text-sky-700 dark:text-sky-300">
                              {dayReading.totalKwh.toFixed(2)} kWh
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              € {dayReading.estimatedCostEur.toFixed(2)}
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
            )}
          </section>
        </div>
      )}

      {/* ==================== ACTION SHEET: SESSIONE CLIMA (z-[80]) ==================== */}
      {liveActionSession && !readOnly && (
        <SwipeableSheet
          portal
          mobileBreakpoint="md"
          onDismiss={() => setActionSession(null)}
          backdropClassName="fixed inset-0 z-[80] flex items-end bg-slate-950/60 backdrop-blur-xs animate-sheet-backdrop-in"
          sheetClassName="w-full max-h-[85dvh] overflow-y-auto bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 rounded-t-3xl p-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-1.5 shadow-2xl animate-sheet-slide-up"
          ariaLabel={`Azioni sessione ${formatReadingDate(liveActionSession.date)}`}
        >
          <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-2" />
          <div className="px-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
            <div className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {formatReadingDate(liveActionSession.date)} ·{' '}
              {liveActionSession.mode === 'riscaldamento' ? 'Riscaldamento' : 'Raffrescamento'}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {liveActionSession.targetTemp.toFixed(1)} °C ·{' '}
              {formatSlotsSummary(getSessionTimeSlots(liveActionSession))} ·{' '}
              {liveActionSession.rooms.map((r) => ROOM_LABELS[r] || r).join(', ')}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              const target = liveActionSession;
              setActionSession(null);
              onOpenEditSession(target);
            }}
            className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-semibold text-sky-700 dark:text-sky-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Pencil className="w-4 h-4 shrink-0" />
            <span>Modifica accensione</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const target = liveActionSession;
              setActionSession(null);
              onRequestDeleteSession(target);
            }}
            className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
          >
            <Trash2 className="w-4 h-4 shrink-0" />
            <span>Elimina accensione</span>
          </button>

          <button
            type="button"
            onClick={() => setActionSession(null)}
            className="min-h-[44px] w-full rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 mt-1"
          >
            Annulla
          </button>
        </SwipeableSheet>
      )}

      {typeof document !== 'undefined' ? createPortal(bottomDockPortalNode, document.body) : null}
    </div>
  );
}
