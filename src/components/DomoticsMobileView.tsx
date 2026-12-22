import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  ChevronDown,
  Clock,
  Droplets,
  Flame,
  Gauge,
  LayoutGrid,
  List,
  Minus,
  MoreHorizontal,
  Pencil,
  Plus,
  Power,
  Search,
  Settings,
  ShieldCheck,
  Snowflake,
  Tag,
  Thermometer,
  Trash2,
  Wind,
  X,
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
  formatRoomTempGroupsCompact,
  formatSlotsSummary,
  getAbsenceDurationHours,
  getSessionTimeSlots,
  getTotalSlotsDurationHours,
  isAbsenceOnlySlots,
  isAllDaySlots,
  isPresenceScheduleSession,
  isVmcMaxForDate,
} from '../utils/climateTime';
import { getAppSettings, subscribeAppSettings, updateAppSettings } from '../utils/appSettings';
import { triggerHaptic } from '../utils/haptics';
import { scheduleResetLockedMobileViewportScroll } from '../utils/mobileKeyboardScroll';
import { AccessUnlockBanner } from './AccessUnlockBanner';
import { ClimateAutopilotCard, ClimateAutopilotInput } from './ClimateAutopilotCard';
import { RoomTempGroupsSummary } from './ClimateRoomTempsEditor';
import { NeaSmartGuideNote } from './NeaSmartGuideNote';
import { SplitSortDirection, SplitSortOption } from './SplitSortControl';
import { SwipeableSheet } from './SwipeableSheet';

export type DomoticsMobileTabId = 'autopilot' | 'ariston' | 'neasmart' | 'consumi';
export type DomoticsMobileFilterId = 'tutte' | 'riscaldamento' | 'raffrescamento' | 'vmc';
export type DomoticsMobileSortKey = 'date' | 'totalKwh' | 'targetTemp';
type MobileDomoticsLayoutMode = 'grid' | 'list';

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

const CARD_SURFACE_NEUTRAL =
  'border-slate-200/95 dark:border-spesa-border-strong/85 bg-white dark:bg-spesa-card/95 shadow-[0_4px_12px_-3px_rgba(15,23,42,0.09),0_1px_3px_0_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.92)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.52),0_1px_3px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.09)]';

const CARD_SURFACE_EMERALD =
  'border-emerald-400/75 dark:border-emerald-400/45 bg-gradient-to-b from-emerald-50/90 to-emerald-100/45 dark:from-emerald-950/40 dark:to-emerald-900/45 shadow-[0_5px_14px_-3px_rgba(16,185,129,0.14),0_1px_3px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(167,243,208,0.14)]';

const CARD_SURFACE_AMBER =
  'border-amber-400/80 dark:border-amber-400/45 bg-gradient-to-b from-amber-50/90 to-amber-100/45 dark:from-amber-950/40 dark:to-amber-900/45 shadow-[0_5px_14px_-3px_rgba(245,158,11,0.15),0_1px_3px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(253,230,138,0.14)]';

const CARD_SURFACE_SKY =
  'border-sky-400/75 dark:border-sky-400/45 bg-gradient-to-b from-sky-50/90 to-sky-100/45 dark:from-sky-950/40 dark:to-sky-900/45 shadow-[0_5px_14px_-3px_rgba(14,165,233,0.15),0_1px_3px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(125,211,252,0.14)]';

const DomoticsMetricArt = React.memo(function DomoticsMetricArt({
  kind,
  active = false,
  aristonMode = 'riscaldamento',
  className = 'w-11 h-11',
}: {
  kind: DomoticsMobileTabId;
  active?: boolean;
  aristonMode?: AristonMode;
  className?: string;
}) {
  const renderArt = () => {
    switch (kind) {
      case 'autopilot':
        return active ? (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#d1fae5" stroke="#059669" strokeWidth="1.3" />
            <path
              d="M15.4 15.2 A6.8 6.8 0 1 0 24.6 15.2"
              fill="none"
              stroke="#047857"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <line
              x1="20"
              y1="11.5"
              x2="20"
              y2="19.5"
              stroke="#047857"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </>
        ) : (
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

      case 'ariston':
        if (aristonMode === 'raffrescamento') {
          return (
            <>
              <circle cx="20" cy="20" r="12.5" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.3" />
              <line x1="20" y1="11" x2="20" y2="29" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" />
              <line x1="12.2" y1="15.5" x2="27.8" y2="24.5" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" />
              <line x1="27.8" y1="15.5" x2="12.2" y2="24.5" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" />
              <circle cx="20" cy="20" r="2.2" fill="#0ea5e9" />
            </>
          );
        }
        if (aristonMode === 'spento') {
          return (
            <>
              <circle cx="20" cy="20" r="12.5" fill="#f1f5f9" stroke="#64748b" strokeWidth="1.3" />
              <rect x="14" y="13" width="12" height="14" rx="2.5" fill="#e2e8f0" stroke="#475569" strokeWidth="1.3" />
              <circle cx="20" cy="20" r="2.6" fill="#64748b" />
            </>
          );
        }
        return (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#fef3c7" stroke="#d97706" strokeWidth="1.3" />
            <path
              d="M20.5 11.2 C23.8 14.5 25.5 17.6 25.5 20.6 C25.5 24 23 26.8 19.9 26.8 C16.7 26.8 14.5 24.3 14.5 21 C14.5 18.8 15.6 16.9 17.1 15.2 C17.1 17.1 18.2 18.2 19.3 18.2 C18.5 15.9 19.1 13.4 20.5 11.2 Z"
              fill="#f59e0b"
              stroke="#b45309"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
          </>
        );

      case 'neasmart':
        return (
          <>
            <circle
              cx="20"
              cy="20"
              r="12.5"
              fill={active ? '#cffafe' : '#f1f5f9'}
              stroke={active ? '#0891b2' : '#64748b'}
              strokeWidth="1.3"
            />
            <path
              d="M20 11.5 C22.8 15.4 25.4 18.4 25.4 21.4 C25.4 24.6 23 27 20 27 C17 27 14.6 24.6 14.6 21.4 C14.6 18.4 17.2 15.4 20 11.5 Z"
              fill={active ? '#06b6d4' : '#94a3b8'}
              stroke={active ? '#0e7490' : '#475569'}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path
              d="M17.8 21.8 C18 23.2 18.9 24.1 20.3 24.3"
              fill="none"
              stroke="#ffffff"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </>
        );

      case 'consumi':
      default:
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
    <div className="rounded-2xl border border-slate-200/85 dark:border-spesa-border bg-slate-50/75 dark:bg-spesa-canvas/65 p-3.5 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-700 dark:text-stone-300">{label}</span>
        <span className="text-base font-mono font-bold text-slate-900 dark:text-stone-100 tabular-nums">
          {draft} {unit}
        </span>
      </div>

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          disabled={disabled || draft <= min}
          onClick={() => stepBy(-step)}
          aria-label={`Riduci ${label}`}
          className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-slate-700 dark:text-stone-200 disabled:opacity-40 transition-transform active:scale-95 shrink-0"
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
                : 'accent-emerald-600 dark:accent-emerald-400'
            }`}
          />
        </div>

        <button
          type="button"
          disabled={disabled || draft >= max}
          onClick={() => stepBy(step)}
          aria-label={`Aumenta ${label}`}
          className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-slate-700 dark:text-stone-200 disabled:opacity-40 transition-transform active:scale-95 shrink-0"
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
  const [layoutMode, setLayoutMode] = useState<MobileDomoticsLayoutMode>(
    () => getAppSettings().domoticsMobileLayout
  );
  const layoutModeRef = useRef(layoutMode);
  layoutModeRef.current = layoutMode;

  const [showAutopilot, setShowAutopilot] = useState<boolean>(
    () => getAppSettings().domoticsMobileShowAutopilot
  );
  const showAutopilotRef = useRef(showAutopilot);
  showAutopilotRef.current = showAutopilot;

  useEffect(() => {
    return subscribeAppSettings((nextSettings) => {
      if (nextSettings.domoticsMobileLayout !== layoutModeRef.current) {
        setLayoutMode(nextSettings.domoticsMobileLayout);
      }
      if (nextSettings.domoticsMobileShowAutopilot !== showAutopilotRef.current) {
        setShowAutopilot(nextSettings.domoticsMobileShowAutopilot);
      }
    });
  }, []);

  const [showSectionSheet, setShowSectionSheet] = useState(false);
  const [showSettingsSheet, setShowSettingsSheet] = useState(false);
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

  function changeLayoutMode(next: MobileDomoticsLayoutMode) {
    triggerHaptic('selection');
    setLayoutMode(next);
    if (getAppSettings().domoticsMobileLayout !== next) {
      updateAppSettings({ domoticsMobileLayout: next });
    }
  }

  function toggleShowAutopilot() {
    triggerHaptic('light');
    const next = !showAutopilotRef.current;
    setShowAutopilot(next);
    if (getAppSettings().domoticsMobileShowAutopilot !== next) {
      updateAppSettings({ domoticsMobileShowAutopilot: next });
    }
  }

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

  // Android back button support for drawer & sheets
  const overlayOpen = Boolean(drawerOpen || showSettingsSheet || actionSession);
  const wasOverlayOpenRef = useRef(false);
  const closedByPopstateRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (overlayOpen && !wasOverlayOpenRef.current) {
      wasOverlayOpenRef.current = true;
      closedByPopstateRef.current = false;
      try {
        window.history.pushState({ myhomeDomoticsMobileOverlay: true }, '');
      } catch {
        // ignore
      }
    } else if (!overlayOpen && wasOverlayOpenRef.current) {
      wasOverlayOpenRef.current = false;
      scheduleResetLockedMobileViewportScroll();
      if (!closedByPopstateRef.current && window.history.state?.myhomeDomoticsMobileOverlay) {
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
      if (actionSession) {
        setActionSession(null);
      } else if (showSettingsSheet) {
        setShowSettingsSheet(false);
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
  }, [overlayOpen, actionSession, showSettingsSheet, drawerOpen]);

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
    scheduleResetLockedMobileViewportScroll();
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

  const hasActiveSessionFilters =
    sessionFilter !== 'tutte' || Boolean(searchQuery.trim());
  const activeSettingsCount =
    (layoutMode !== 'grid' ? 1 : 0) +
    (!showAutopilot ? 1 : 0) +
    (sessionFilter !== 'tutte' ? 1 : 0) +
    (sortKey !== 'date' || sortDir !== 'desc' ? 1 : 0);

  const isAutopilotOn = Boolean(climateAutopilot?.active);
  const isCooling = config.aristonMode === 'raffrescamento';
  const isHeating = config.aristonMode === 'riscaldamento';

  const kpiCards = [
    {
      id: 'autopilot' as DomoticsMobileTabId,
      cornerLabel: isAutopilotOn ? 'Acceso' : 'Spento',
      cornerClass: isAutopilotOn
        ? 'border-emerald-400/45 dark:border-emerald-400/35 bg-emerald-500/18 text-emerald-800 dark:text-emerald-200'
        : 'border-slate-300/70 dark:border-spesa-border-strong bg-slate-100 dark:bg-spesa-subtle text-slate-700 dark:text-stone-300',
      title: 'Autopilot',
      value: isAutopilotOn
        ? isPresenceScheduleSession(climateAutopilot!)
          ? 'Pres./Ass.'
          : `${climateAutopilot!.targetTemp.toFixed(1)}`
        : 'Off',
      unit: isAutopilotOn
        ? isPresenceScheduleSession(climateAutopilot!)
          ? `~${climateAutopilot!.targetTemp.toFixed(1)} °C`
          : '°C'
        : '',
      sub:
        todaySessions.length > 0
          ? `${todaySessions.length} sessione oggi`
          : 'Nessuna oggi',
      surfaceClass: isAutopilotOn ? CARD_SURFACE_EMERALD : CARD_SURFACE_NEUTRAL,
      artActive: isAutopilotOn,
    },
    {
      id: 'ariston' as DomoticsMobileTabId,
      cornerLabel: aristonModeLabel,
      cornerClass: isCooling
        ? 'border-sky-400/45 dark:border-sky-400/35 bg-sky-500/18 text-sky-800 dark:text-sky-200'
        : isHeating
          ? 'border-amber-400/45 dark:border-amber-400/35 bg-amber-500/18 text-amber-800 dark:text-amber-200'
          : 'border-slate-300/70 dark:border-spesa-border-strong bg-slate-100 dark:bg-spesa-subtle text-slate-700 dark:text-stone-300',
      title: 'Pompa Ariston',
      value: `${config.floorFlowTemp}°`,
      unit: 'mandata',
      sub: `ACS ${config.dhwTargetTemp}° · ${config.aristonProfile}`,
      surfaceClass: isCooling
        ? CARD_SURFACE_SKY
        : isHeating
          ? CARD_SURFACE_AMBER
          : CARD_SURFACE_NEUTRAL,
      artActive: config.aristonMode !== 'spento',
    },
    {
      id: 'neasmart' as DomoticsMobileTabId,
      cornerLabel: config.neasmartPower ? 'Attivo' : 'Standby',
      cornerClass: config.neasmartPower
        ? 'border-cyan-400/45 dark:border-cyan-400/35 bg-cyan-500/18 text-cyan-800 dark:text-cyan-200'
        : 'border-slate-300/70 dark:border-spesa-border-strong bg-slate-100 dark:bg-spesa-subtle text-slate-700 dark:text-stone-300',
      title: 'Deumidificatore',
      value: `${config.neasmartTargetHumidity}%`,
      unit: 'UR target',
      sub: `Ventola ${fanSpeedLabel}${config.dewPointProtection ? ' · Rugiada' : ''}`,
      surfaceClass: config.neasmartPower ? CARD_SURFACE_SKY : CARD_SURFACE_NEUTRAL,
      artActive: config.neasmartPower,
    },
    {
      id: 'consumi' as DomoticsMobileTabId,
      cornerLabel: `${climateLogs.length} log`,
      cornerClass:
        'border-sky-300/60 dark:border-sky-500/35 bg-sky-500/14 text-sky-800 dark:text-sky-200',
      title: 'Consumi Clima',
      value: latestLogReading ? latestLogReading.totalKwh.toFixed(1) : `${climateLogs.length}`,
      unit: latestLogReading ? 'kWh' : 'sessioni',
      sub: `${consumptionStats.matchedCount} con kWh · ${consumptionStats.vmcCount} VMC`,
      surfaceClass: CARD_SURFACE_NEUTRAL,
      artActive: true,
    },
  ];

  const tabs: Array<{ id: DomoticsMobileTabId; label: string }> = [
    { id: 'autopilot', label: `Autopilot & Log (${climateLogs.length})` },
    { id: 'ariston', label: 'Ariston' },
    { id: 'neasmart', label: 'NeaSmart' },
    { id: 'consumi', label: 'Consumi' },
  ];

  // ==================== PORTALED LIQUID GLASS THUMB-DOCK ====================
  const bottomDockPortalNode = (
    <div
      ref={portalRef}
      className={`md:hidden fixed inset-x-0 ${
        drawerOpen
          ? 'top-0 h-[100dvh] z-[75] flex flex-col justify-end overflow-hidden bg-stone-950/50 backdrop-blur-[2px] touch-none select-none'
          : 'bottom-0 z-[70] pointer-events-none px-4 pt-5 pb-[max(0.85rem,env(safe-area-inset-bottom))] bg-gradient-to-t from-stone-950/[0.08] via-stone-950/[0.025] to-transparent dark:from-black/45 dark:via-black/14 dark:to-transparent'
      }`}
      onTouchMove={(e) => {
        if (drawerOpen && e.target === e.currentTarget && e.cancelable) {
          e.preventDefault();
        }
      }}
      onClick={(e) => {
        if (drawerOpen && e.target === e.currentTarget) {
          e.stopPropagation();
          closeDrawer();
        }
      }}
    >
      {drawerOpen ? (
        <div
          className="w-full pointer-events-auto bg-white/96 dark:bg-spesa-card/96 backdrop-blur-2xl border-t border-slate-200 dark:border-spesa-border-strong shadow-[0_-10px_30px_-12px_rgba(15,23,42,0.22)] rounded-t-3xl flex flex-col max-h-full overflow-hidden"
          style={
            dragOffsetY > 0
              ? {
                  transform: `translateY(${dragOffsetY}px)`,
                  transition: isDragging ? 'none' : 'transform 200ms ease-out',
                }
              : undefined
          }
          onTouchStart={(e) => handleSwipeStart(e, false)}
          onTouchMove={(e) => handleSwipeMove(e, false)}
          onTouchEnd={handleSwipeEnd}
          onTouchCancel={handleSwipeEnd}
        >
          <div className="pt-2.5 pb-1 flex flex-col items-center shrink-0">
            <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-spesa-strong" />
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
            className="flex-1 min-h-0 overflow-y-auto px-3.5 pb-2 space-y-2.5"
          >
            {!searchQuery.trim() ? (
              <div className="py-5 text-center space-y-2.5">
                <div className="text-xs text-slate-500 dark:text-stone-400">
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
                        className="min-h-[36px] px-3 rounded-xl bg-slate-100 dark:bg-spesa-subtle border border-slate-200/70 dark:border-spesa-border text-xs font-medium text-slate-700 dark:text-stone-200"
                      >
                        {chip}
                      </button>
                    )
                  )}
                </div>
              </div>
            ) : searchHits.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500 dark:text-stone-400">
                Nessuna accensione corrisponde a &quot;{searchQuery}&quot;.
              </div>
            ) : (
              <div className="space-y-1.5">
                <div className="px-1 text-[11px] font-semibold text-slate-500 dark:text-stone-400">
                  Accensioni trovate ({searchHits.length})
                </div>
                <div className="rounded-2xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50/75 dark:bg-spesa-canvas/65 divide-y divide-slate-200/75 dark:divide-spesa-border overflow-hidden">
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
                        className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 dark:text-stone-100 truncate tabular-nums">
                            {formatReadingDate(log.date)} ·{' '}
                            {log.mode === 'riscaldamento' ? 'Risc.' : 'Raffr.'} ·{' '}
                            {isPresenceScheduleSession(log)
                              ? `Pres./Ass. (~${log.targetTemp.toFixed(1)}°)`
                              : `${log.targetTemp.toFixed(1)} °C`}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-stone-400 truncate">
                            {isPresenceScheduleSession(log)
                              ? formatRoomTempGroupsCompact(log, true)
                              : log.rooms.map((r) => ROOM_LABELS[r] || r).join(', ')}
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

          <div className="px-3.5 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-slate-100 dark:border-spesa-border flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 dark:text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={inputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cerca stanza, data o VMC..."
                className="w-full h-11 pl-10 pr-9 rounded-2xl bg-slate-100 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border-strong text-base text-slate-900 dark:text-stone-100 placeholder:text-slate-400 dark:placeholder:text-stone-500 focus:outline-none focus:border-emerald-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Svuota ricerca"
                  className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-slate-400 dark:text-stone-400"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={closeDrawer}
              className="min-h-[44px] px-3.5 rounded-2xl bg-slate-100 dark:bg-spesa-subtle text-xs font-semibold text-slate-700 dark:text-stone-200 shrink-0"
            >
              Chiudi
            </button>
          </div>
        </div>
      ) : (
        <div
          className="w-full max-w-lg mx-auto pointer-events-auto rounded-full backdrop-blur-2xl backdrop-saturate-[190%] bg-gradient-to-b from-white/88 via-white/76 to-white/70 dark:from-spesa-strong/76 dark:via-spesa-subtle/70 dark:to-spesa-card/82 border border-white/95 dark:border-white/[0.24] ring-1 ring-slate-900/[0.09] dark:ring-black/35 shadow-[0_14px_34px_-6px_rgba(15,23,42,0.24),0_4px_12px_-2px_rgba(15,23,42,0.10),inset_0_1.5px_0_rgba(255,255,255,0.96),inset_0_-1px_0_rgba(15,23,42,0.05)] dark:shadow-[0_16px_38px_-6px_rgba(0,0,0,0.80),0_4px_14px_-2px_rgba(0,0,0,0.45),inset_0_1.5px_0_rgba(255,255,255,0.22),inset_0_-1px_0_rgba(0,0,0,0.35)] pl-2 pr-1.5 py-1.5 flex items-center justify-between gap-2 overflow-hidden"
          style={{ transform: 'translate3d(0, 0, 0)' }}
        >
          <button
            type="button"
            onClick={openDrawer}
            className="flex-1 min-w-0 min-h-[38px] pr-2 rounded-full flex items-center gap-2.5 text-left active:scale-[0.985] transition-transform"
          >
            <span className="w-8 h-8 rounded-full shrink-0 inline-flex items-center justify-center border bg-brand-500/14 dark:bg-brand-400/20 border-brand-500/25 dark:border-brand-300/25 text-brand-700 dark:text-brand-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]">
              <Search className="w-[15px] h-[15px]" strokeWidth={2.3} />
            </span>
            <span className="text-[13px] font-medium text-slate-600 dark:text-stone-300 truncate">
              {searchQuery.trim()
                ? `Filtro: "${searchQuery.trim()}"`
                : 'Cerca stanza, data o nota...'}
            </span>
          </button>

          {searchQuery.trim() && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setSearchQuery('');
              }}
              aria-label="Rimuovi filtro di ricerca"
              className="w-8 h-8 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 inline-flex items-center justify-center shrink-0 active:scale-90 transition-transform"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          {!readOnly && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onOpenNewSession();
              }}
              aria-label="Nuova accensione NeaSmart"
              className="min-h-[38px] px-3.5 rounded-full bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:text-stone-950 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 shadow-xs active:scale-95 transition-all shrink-0"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>Accensione</span>
            </button>
          )}
        </div>
      )}
    </div>
  );

  // ==================== SECTION PICKER SHEET ====================
  const sectionSheetPortalNode = showSectionSheet ? (
    <SwipeableSheet
      onDismiss={() => setShowSectionSheet(false)}
      mobileBreakpoint="always"
      backdropClassName="md:hidden fixed inset-0 z-[80] bg-stone-950/50 backdrop-blur-[2px] flex items-end justify-center animate-sheet-backdrop-in"
      sheetClassName="w-full max-w-lg rounded-t-3xl bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl max-h-[85vh] flex flex-col animate-sheet-slide-up"
      ariaLabel="Scegli sezione Clima & Domotica"
    >
      <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-spesa-strong mx-auto mb-2 shrink-0" />
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-spesa-border shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Thermometer className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <h3 className="text-base font-bold text-slate-900 dark:text-stone-100 truncate">
            Scegli sezione
          </h3>
        </div>
        <button
          type="button"
          onClick={() => setShowSectionSheet(false)}
          className="min-h-[44px] px-3.5 rounded-xl text-[13px] font-semibold text-slate-600 dark:text-stone-300"
        >
          Chiudi
        </button>
      </div>
      <div className="overflow-y-auto overscroll-contain py-3">
        <div className="rounded-2xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border divide-y divide-slate-200/80 dark:divide-spesa-border overflow-hidden">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  setActiveTab(tab.id);
                  setShowSectionSheet(false);
                }}
                className={`w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left transition-colors ${
                  active
                    ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-900 dark:text-emerald-100 font-semibold'
                    : 'text-slate-800 dark:text-stone-200 active:bg-slate-100 dark:active:bg-spesa-subtle'
                }`}
              >
                <span className="text-sm truncate">{tab.label}</span>
                {active && <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>
    </SwipeableSheet>
  ) : null;

  // ==================== SETTINGS SHEET ====================
  const settingsSheetPortalNode = showSettingsSheet ? (
    <SwipeableSheet
      onDismiss={() => setShowSettingsSheet(false)}
      mobileBreakpoint="always"
      backdropClassName="md:hidden fixed inset-0 z-[80] bg-stone-950/50 backdrop-blur-[2px] flex items-end justify-center animate-sheet-backdrop-in"
      sheetClassName="w-full max-w-lg rounded-t-3xl bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl max-h-[85vh] flex flex-col animate-sheet-slide-up"
      ariaLabel="Impostazioni Clima & Domotica"
    >
      <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-spesa-strong mx-auto mb-2 shrink-0" />
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-spesa-border shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Settings className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <h3 className="text-base font-bold text-slate-900 dark:text-stone-100 truncate">
            Impostazioni Clima
          </h3>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {activeSettingsCount > 0 && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                changeLayoutMode('grid');
                if (!showAutopilot) toggleShowAutopilot();
                setSessionFilter('tutte');
                setSearchQuery('');
                if (sortKey !== 'date') onChangeSort('date', 'desc');
                else if (sortDir !== 'desc') onToggleSortDir();
              }}
              className="min-h-[40px] px-3 rounded-xl text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-500/15"
            >
              Azzera
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowSettingsSheet(false)}
            className="min-h-[44px] px-3.5 rounded-xl text-[13px] font-semibold text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white"
          >
            Chiudi
          </button>
        </div>
      </div>

      <div className="overflow-y-auto overscroll-contain py-3 space-y-4">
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
                    Formato stato rapido KPI
                  </div>
                  <div className="text-xs text-slate-500 dark:text-stone-400">
                    Griglia 2×2 o elenco compatto
                  </div>
                </div>
              </div>

              <div
                className="grid grid-cols-2 gap-1 p-1 bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong rounded-xl"
                role="group"
                aria-label="Formato stato rapido"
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
                    Controllo copia automatica giornaliera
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
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
            Filtro accensioni
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { id: 'tutte', label: 'Tutte' },
                { id: 'riscaldamento', label: 'Riscaldamento' },
                { id: 'raffrescamento', label: 'Raffrescamento' },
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
                  className={`min-h-[42px] px-3 rounded-xl border text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-emerald-600 text-white border-emerald-600 dark:bg-emerald-500 dark:text-stone-950 dark:border-emerald-500'
                      : 'bg-slate-50 dark:bg-spesa-canvas/65 border-slate-200 dark:border-spesa-border text-slate-700 dark:text-stone-200'
                  }`}
                >
                  {flt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
            Ordina accensioni
          </div>
          <div className="rounded-2xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border divide-y divide-slate-200/80 dark:divide-spesa-border overflow-hidden">
            {LOG_SORT_OPTIONS.map((opt) => {
              const active = sortKey === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    if (active) {
                      onToggleSortDir();
                    } else {
                      onChangeSort(opt.key, opt.defaultDir ?? 'desc');
                    }
                  }}
                  className={`w-full min-h-[48px] px-3.5 py-2 flex items-center justify-between gap-3 text-left transition-colors ${
                    active
                      ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-900 dark:text-emerald-100 font-semibold'
                      : 'text-slate-800 dark:text-stone-200'
                  }`}
                >
                  <span className="text-sm">{opt.label}</span>
                  <span className="text-xs font-mono text-emerald-700 dark:text-emerald-300 shrink-0">
                    {active ? (sortDir === 'desc' ? '↓' : '↑') : ''}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </SwipeableSheet>
  ) : null;

  return (
    <div className="space-y-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))]">
      {/* ==================== CLEAN 1-ROW NATIVE MOBILE HEADER ==================== */}
      <header className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-stone-100 leading-none truncate">
          Clima
        </h1>

        <div className="flex items-center gap-1.5 shrink-0">
          {savedNotice && (
            <div className="inline-flex items-center gap-1 px-2.5 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/80 dark:border-emerald-500/30 text-xs font-semibold text-emerald-700 dark:text-emerald-300 shrink-0">
              <Check className="w-3.5 h-3.5" />
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setShowSectionSheet(true);
            }}
            aria-label={`Sezione selezionata: ${activeTab}. Tocca per cambiare`}
            className="min-h-[44px] max-w-[168px] px-3 rounded-xl border border-emerald-300/80 dark:border-emerald-500/35 bg-emerald-50/90 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 text-xs font-bold uppercase tracking-wide inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-[0.97] transition-all"
          >
            <span className="truncate">
              {activeTab === 'autopilot'
                ? 'Log'
                : activeTab === 'ariston'
                  ? 'Ariston'
                  : activeTab === 'neasmart'
                    ? 'NeaSmart'
                    : 'Consumi'}
            </span>
            <ChevronDown className="w-3.5 h-3.5 opacity-75 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setShowSettingsSheet(true);
            }}
            aria-label="Impostazioni Clima"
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
        onSignIn={onSignIn}
        pageName="Clima & Domotica"
        unlockedFeatures={[
          'Modifica impostazioni Ariston, deumidificatore NeaSmart e tariffa kWh',
          'Imposta o spegni l’Autopilot Clima giornaliero con copia automatica',
          'Registra, modifica o elimina sessioni clima per le 6 stanze',
        ]}
      />

      {/* ==================== HERO LIVE TELEMETRY BENTO (GRIGLIA / ELENCO) ==================== */}
      <section className="space-y-2">
        {layoutMode === 'grid' ? (
          <div className="grid grid-cols-2 gap-2.5">
            {kpiCards.map((card) => {
              const selected = activeTab === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setActiveTab(card.id);
                  }}
                  className={`relative overflow-hidden min-h-[132px] rounded-2xl border ${card.surfaceClass} ${
                    selected
                      ? 'ring-2 ring-emerald-500/45 dark:ring-emerald-400/45'
                      : ''
                  } px-3 pt-7 pb-3 flex flex-col items-center justify-between text-center active:scale-[0.96] transition-all touch-manipulation select-none`}
                >
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute top-0 left-0 z-10 max-w-[78%] truncate rounded-br-xl border-b border-r px-2 py-1 text-[10px] font-bold uppercase tracking-wide leading-none tabular-nums ${card.cornerClass}`}
                  >
                    {card.cornerLabel}
                  </span>

                  <DomoticsMetricArt
                    kind={card.id}
                    active={card.artActive}
                    aristonMode={config.aristonMode}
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
              );
            })}
          </div>
        ) : (
          <div className="space-y-1.5">
            {kpiCards.map((card) => {
              const selected = activeTab === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setActiveTab(card.id);
                  }}
                  className={`w-full min-h-[68px] rounded-2xl border ${card.surfaceClass} ${
                    selected
                      ? 'ring-2 ring-emerald-500/45 dark:ring-emerald-400/45'
                      : ''
                  } px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:scale-[0.985] transition-all touch-manipulation select-none`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <DomoticsMetricArt
                      kind={card.id}
                      active={card.artActive}
                      aristonMode={config.aristonMode}
                      className="w-10 h-10 shrink-0"
                    />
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
              );
            })}
          </div>
        )}
      </section>

      {/* Section tabs moved into header switcher pill */}

      {/* ==================== TAB 1: AUTOPILOT & SESSION LOG ==================== */}
      {activeTab === 'autopilot' && (
        <div className="space-y-4">
          {showAutopilot && onActivateAutopilot && onTurnOffAutopilot && (
            <ClimateAutopilotCard
              autopilot={climateAutopilot}
              todaySessions={todaySessions}
              todayVmcMax={todayVmcMax}
              readOnly={readOnly}
              onActivateAutopilot={onActivateAutopilot}
              onTurnOffAutopilot={onTurnOffAutopilot}
            />
          )}

          {/* Section Heading + Compact Active Filter Escape Chip */}
          <div className="flex items-center justify-between gap-2 px-0.5">
            <h2 className="text-[15.5px] font-bold text-slate-900 dark:text-stone-100 truncate">
              Registro Accensioni
            </h2>
            {hasActiveSessionFilters && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setSessionFilter('tutte');
                  setSearchQuery('');
                }}
                className="min-h-[34px] max-w-[60%] px-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300/70 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-200 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
              >
                <Tag className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {sessionFilter !== 'tutte' ? sessionFilter : searchQuery.trim()}
                </span>
                <X className="w-3.5 h-3.5 shrink-0" />
              </button>
            )}
          </div>

          {filteredAndSortedLogs.length === 0 ? (
            <div className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} p-8 text-center space-y-2.5`}>
              <Thermometer className="w-7 h-7 text-slate-400 dark:text-stone-500 mx-auto" />
              <p className="text-xs text-slate-600 dark:text-stone-400 leading-relaxed">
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
                const isPA = isPresenceScheduleSession(log);
                const isAbsOnly = isAbsenceOnlySlots(slots);
                const absDurationStr = formatDurationCompact(getAbsenceDurationHours(slots));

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
                    className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} p-3.5 space-y-2 ${
                      !readOnly ? 'active:scale-[0.985] transition-transform touch-manipulation' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            isHeat
                              ? 'bg-amber-500/14 text-amber-700 dark:text-amber-300'
                              : 'bg-sky-500/14 text-sky-700 dark:text-sky-300'
                          }`}
                        >
                          {isHeat ? (
                            <Flame className="w-4 h-4" />
                          ) : (
                            <Snowflake className="w-4 h-4" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-sm font-bold text-slate-900 dark:text-stone-100 tabular-nums">
                              {formatReadingDate(log.date)}
                            </span>
                            {isPA && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-500/12 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold">
                                Presenza / Assenza
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-stone-400">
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
                              <div className="text-[11px] text-slate-500 dark:text-stone-400">
                                € {dayReading.estimatedCostEur.toFixed(2)}
                              </div>
                            </>
                          ) : (
                            <span className="text-xs text-slate-400 dark:text-stone-500">— kWh</span>
                          )}
                        </div>
                        {!readOnly && (
                          <MoreHorizontal className="w-4 h-4 text-slate-400 dark:text-stone-500 ml-0.5 shrink-0" />
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs pt-0.5">
                      <span className="text-base font-mono font-bold text-slate-900 dark:text-stone-100 tabular-nums">
                        {isPA
                          ? `~${log.targetTemp.toFixed(1)} °C`
                          : log.targetTemp > 0
                            ? `${log.targetTemp.toFixed(1)} °C`
                            : '? °C'}
                      </span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-stone-600">
                        ·
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono text-slate-700 dark:text-stone-300 tabular-nums">
                        <Clock className="w-3.5 h-3.5 text-slate-400 dark:text-stone-500 shrink-0" />
                        {isAbsOnly
                          ? 'Solo Assenza · 24h'
                          : isAllDaySlots(slots)
                            ? isPA
                              ? 'Presenza · 24h'
                              : '24h (tutto il giorno)'
                            : `${isPA ? 'Presenza ' : ''}${formatSlotsSummary(slots)}${
                                durationStr
                                  ? isPA
                                    ? ` (${durationStr} pres. / ${absDurationStr} ass.)`
                                    : ` · ${durationStr}`
                                  : ''
                              }`}
                      </span>
                      {rowVmcMax && (
                        <>
                          <span aria-hidden="true" className="text-slate-300 dark:text-stone-600">
                            ·
                          </span>
                          <span className="inline-flex items-center gap-1 font-semibold text-fuchsia-700 dark:text-fuchsia-300">
                            <Wind className="w-3.5 h-3.5 shrink-0" />
                            VMC Max
                          </span>
                        </>
                      )}
                    </div>

                    <div className="text-xs text-slate-600 dark:text-stone-300 leading-relaxed space-y-1">
                      {isPA ? (
                        <RoomTempGroupsSummary
                          mode={log.mode}
                          rooms={log.rooms}
                          presenceRoomTemps={log.presenceRoomTemps}
                          absenceRoomTemps={log.absenceRoomTemps}
                          fallbackTemp={log.targetTemp}
                          compact
                        />
                      ) : (
                        <div>{log.rooms.map((r) => ROOM_LABELS[r] || r).join(' · ')}</div>
                      )}
                      {log.notes && (
                        <div className="text-[11px] text-slate-500 dark:text-stone-400 mt-0.5">
                          {log.notes}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          <NeaSmartGuideNote compact />
        </div>
      )}

      {/* ==================== TAB 2: POMPA DI CALORE ARISTON ==================== */}
      {activeTab === 'ariston' && (
        <section
          className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} p-4 space-y-4 ${
            readOnly ? 'pointer-events-none opacity-85' : ''
          }`}
        >
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-spesa-border">
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-stone-100">
                Pompa di Calore Ariston
              </h2>
              <p className="text-xs text-slate-500 dark:text-stone-400 mt-0.5">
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
            <span className="block text-xs font-semibold text-slate-700 dark:text-stone-300">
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
                        ? 'bg-emerald-600 border-emerald-600 text-white dark:bg-emerald-500 dark:border-emerald-500 dark:text-stone-950 font-semibold shadow-xs'
                        : 'bg-slate-50/75 dark:bg-spesa-canvas/65 border-slate-200/85 dark:border-spesa-border text-slate-700 dark:text-stone-300 font-medium'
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
            <span className="block text-xs font-semibold text-slate-700 dark:text-stone-300">
              Profilo energetico
            </span>
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border rounded-2xl">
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
                      ? 'bg-white dark:bg-spesa-card text-slate-900 dark:text-stone-100 font-bold shadow-xs'
                      : 'text-slate-600 dark:text-stone-400 font-medium'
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
          className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} p-4 space-y-4 ${
            readOnly ? 'pointer-events-none opacity-85' : ''
          }`}
        >
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-spesa-border">
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-stone-100">
                Deumidificatore NeaSmart
              </h2>
              <p className="text-xs text-slate-500 dark:text-stone-400 mt-0.5">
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
            className="w-full min-h-[62px] px-4 py-3 rounded-2xl border border-slate-200/85 dark:border-spesa-border bg-slate-50/75 dark:bg-spesa-canvas/65 flex items-center justify-between gap-4 text-left active:scale-[0.99] transition-transform"
          >
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                Stato unità NeaSmart
              </div>
              <div className="text-xs text-slate-500 dark:text-stone-400 mt-0.5">
                {config.neasmartPower
                  ? 'Deumidificazione attiva secondo setpoint'
                  : 'Unità spenta / in standby'}
              </div>
            </div>
            <span
              className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors ${
                config.neasmartPower ? 'bg-sky-600 dark:bg-sky-500' : 'bg-slate-300 dark:bg-spesa-control'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                  config.neasmartPower ? 'translate-x-5' : 'translate-x-0'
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
            <span className="block text-xs font-semibold text-slate-700 dark:text-stone-300">
              Velocità ventilazione
            </span>
            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border rounded-2xl">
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
                      ? 'bg-white dark:bg-spesa-card text-slate-900 dark:text-stone-100 font-bold shadow-xs'
                      : 'text-slate-600 dark:text-stone-400 font-medium'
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
            className="w-full min-h-[68px] px-4 py-3 rounded-2xl border border-slate-200/85 dark:border-spesa-border bg-slate-50/75 dark:bg-spesa-canvas/65 flex items-center justify-between gap-3 text-left active:scale-[0.99] transition-transform"
          >
            <div className="flex items-start gap-3 min-w-0">
              <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                  Protezione Punto di Rugiada
                </div>
                <p className="text-xs text-slate-500 dark:text-stone-400 mt-0.5 leading-relaxed">
                  Deumidificazione automatica in raffrescamento a pavimento.
                </p>
              </div>
            </div>
            <span
              className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors ${
                config.dewPointProtection
                  ? 'bg-emerald-600 dark:bg-emerald-500'
                  : 'bg-slate-300 dark:bg-spesa-control'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                  config.dewPointProtection ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </span>
          </button>
        </section>
      )}

      {activeTab === 'neasmart' && (
        <NeaSmartGuideNote compact defaultOpen />
      )}

      {/* ==================== TAB 4: CONSUMI & CORRELAZIONE ==================== */}
      {activeTab === 'consumi' && (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <div className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} p-3 space-y-0.5`}>
              <div className="text-[11px] text-slate-500 dark:text-stone-400">Sessioni</div>
              <div className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-stone-100">
                {climateLogs.length}
              </div>
              <div className="text-[10px] text-slate-500 dark:text-stone-400 truncate">
                {consumptionStats.matchedCount} con kWh
              </div>
            </div>
            <div className={`rounded-2xl border ${CARD_SURFACE_SKY} p-3 space-y-0.5`}>
              <div className="text-[11px] text-slate-500 dark:text-stone-400">Media gg</div>
              <div className="text-base font-bold font-mono tabular-nums text-sky-700 dark:text-sky-300">
                {consumptionStats.avgKwh.toFixed(1)} kWh
              </div>
              <div className="text-[10px] font-mono text-slate-500 dark:text-stone-400 tabular-nums">
                ~€ {consumptionStats.avgEur.toFixed(2)}
              </div>
            </div>
            <div className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} p-3 space-y-0.5`}>
              <div className="text-[11px] text-slate-500 dark:text-stone-400">VMC Max</div>
              <div className="text-base font-bold font-mono tabular-nums text-fuchsia-700 dark:text-fuchsia-300">
                {consumptionStats.vmcCount}
              </div>
              <div className="text-[10px] text-slate-500 dark:text-stone-400">giorni</div>
            </div>
          </div>

          <section className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} overflow-hidden`}>
            <div className="px-4 py-3 border-b border-slate-100 dark:border-spesa-border flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-stone-100">
                <Gauge className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                <span>Correlazione Sessioni ↔ e-distribuzione</span>
              </div>
              <span className="text-[11px] text-slate-500 dark:text-stone-400 tabular-nums">
                Ultimi {Math.min(20, climateLogs.length)}
              </span>
            </div>

            {climateLogs.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 dark:text-stone-400">
                Nessuna sessione clima salvata finora.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-spesa-border/80">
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
                      className="w-full min-h-[54px] px-4 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-50 dark:active:bg-spesa-subtle/60 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-stone-100 tabular-nums">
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
                        <div className="text-[11px] text-slate-500 dark:text-stone-400 truncate tabular-nums">
                          {isPresenceScheduleSession(log)
                            ? `Pres./Ass. (~${log.targetTemp.toFixed(1)}°) · ${formatRoomTempGroupsCompact(log, true)}`
                            : `${log.targetTemp.toFixed(1)} °C · ${log.rooms.map((r) => ROOM_LABELS[r] || r).join(', ')}`}
                        </div>
                      </div>
                      <div className="text-right font-mono tabular-nums shrink-0">
                        {dayReading ? (
                          <>
                            <div className="text-xs font-bold text-sky-700 dark:text-sky-300">
                              {dayReading.totalKwh.toFixed(2)} kWh
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-stone-400">
                              € {dayReading.estimatedCostEur.toFixed(2)}
                            </div>
                          </>
                        ) : (
                          <span className="text-xs text-slate-400 dark:text-stone-500">—</span>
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
          backdropClassName="fixed inset-0 z-[80] flex items-end bg-stone-950/60 backdrop-blur-[2px] animate-sheet-backdrop-in"
          sheetClassName="w-full max-h-[85dvh] overflow-y-auto bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong rounded-t-3xl p-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-1.5 shadow-2xl animate-sheet-slide-up"
          ariaLabel={`Azioni sessione ${formatReadingDate(liveActionSession.date)}`}
        >
          <div className="w-10 h-1.5 bg-slate-300 dark:bg-spesa-strong rounded-full mx-auto mb-2" />
          <div className="px-2 pb-2.5 border-b border-slate-100 dark:border-spesa-border">
            <div className="text-sm font-bold text-slate-900 dark:text-stone-100 tabular-nums">
              {formatReadingDate(liveActionSession.date)} ·{' '}
              {liveActionSession.mode === 'riscaldamento' ? 'Riscaldamento' : 'Raffrescamento'}
            </div>
            <div className="text-xs text-slate-500 dark:text-stone-400 mt-0.5 tabular-nums">
              {isPresenceScheduleSession(liveActionSession)
                ? `${
                    isAbsenceOnlySlots(getSessionTimeSlots(liveActionSession))
                      ? 'Solo Assenza 24h'
                      : formatSlotsSummary(getSessionTimeSlots(liveActionSession))
                  } · ${formatRoomTempGroupsCompact(liveActionSession, true)}`
                : `${liveActionSession.targetTemp.toFixed(1)} °C · ${formatSlotsSummary(
                    getSessionTimeSlots(liveActionSession)
                  )} · ${liveActionSession.rooms.map((r) => ROOM_LABELS[r] || r).join(', ')}`}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              const target = liveActionSession;
              setActionSession(null);
              onOpenEditSession(target);
            }}
            className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-semibold text-sky-700 dark:text-sky-300 hover:bg-slate-100 dark:hover:bg-spesa-subtle"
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
            className="min-h-[44px] w-full rounded-xl bg-slate-100 dark:bg-spesa-subtle text-xs font-semibold text-slate-700 dark:text-stone-200 mt-1"
          >
            Annulla
          </button>
        </SwipeableSheet>
      )}

      {typeof document !== 'undefined' ? createPortal(bottomDockPortalNode, document.body) : null}
      {sectionSheetPortalNode &&
        (typeof document !== 'undefined'
          ? createPortal(sectionSheetPortalNode, document.body)
          : sectionSheetPortalNode)}
      {settingsSheetPortalNode &&
        (typeof document !== 'undefined'
          ? createPortal(settingsSheetPortalNode, document.body)
          : settingsSheetPortalNode)}
    </div>
  );
}
