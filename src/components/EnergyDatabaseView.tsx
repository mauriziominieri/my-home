import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  AlertTriangle,
  BarChart3,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardPaste,
  Clock,
  Copy,
  Flame,
  GripVertical,
  Info,
  LayoutGrid,
  Minus,
  Pencil,
  Plus,
  Power,
  Snowflake,
  Trash2,
  Trophy,
  Wind,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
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
import {
  ClimateAutopilotCard,
  ClimateAutopilotInput,
} from './ClimateAutopilotCard';
import { ClimateRoomTempsEditor, RoomTempGroupsSummary } from './ClimateRoomTempsEditor';
import { getLocalTodayIso } from '../utils/climateAutopilot';
import { getAppSettings, subscribeAppSettings, updateAppSettings } from '../utils/appSettings';
import {
  formatReadingDate,
  getDaysInMonth,
  MONTHS_IT,
  MONTHS_SHORT_IT,
  summarizeReadings,
} from '../utils/edistribuzioneCsv';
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
  compareSortValues,
  SortableTh,
  SortState,
  toggleSort,
} from './SortableHeader';
import { AccessUnlockBanner } from './AccessUnlockBanner';
import { DragOverlaySectionMeta, SectionDragOverlay } from './SectionDragOverlay';
import { attachSwipeDownDismiss, SwipeableSheet } from './SwipeableSheet';
import { attachOverlayVisualViewportSync } from '../utils/mobileKeyboardScroll';
import { useReorderableSections } from '../hooks/useReorderableSections';
import { EnergyDatabaseMobileView } from './EnergyDatabaseMobileView';

const ROOM_LABELS: Record<RoomId, string> = {
  salone: 'Salone',
  roberta: 'Roberta',
  bagno1: 'Bagno 1',
  matrimoniale: 'Matrimoniale',
  bagno2: 'Bagno 2',
  maurizio: 'Maurizio',
};

const ZOOM_STEPS = [65, 75, 85, 100, 115] as const;
type ZoomStep = (typeof ZOOM_STEPS)[number];

const ZOOM_CLASS_MAP: Record<ZoomStep, string> = {
  65: '[zoom:0.65]',
  75: '[zoom:0.75]',
  85: '[zoom:0.85]',
  100: '[zoom:1]',
  115: '[zoom:1.15]',
};

interface EnergyDatabaseViewProps {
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
  onAddClimateLog: (
    session: Omit<ClimateSession, 'id' | 'ownerId'>
  ) => Promise<void>;
  onUpdateClimateLog: (
    id: string,
    session: Omit<ClimateSession, 'id' | 'ownerId'>
  ) => Promise<void>;
  onDeleteClimateLog: (id: string) => Promise<void>;
  onToggleVmcDays?: (dates: string[], enabled: boolean) => Promise<void>;
  onNavigate: (section: NavSection) => void;
}

function getHeatColor(kwh: number | undefined): string {
  if (kwh === undefined) return 'bg-slate-100 dark:bg-slate-800/40 text-slate-400 dark:text-slate-600';
  if (kwh < 5) return 'bg-emerald-500/15 dark:bg-emerald-500/25 text-emerald-800 dark:text-emerald-300 border-emerald-500/30';
  if (kwh < 12) return 'bg-sky-500/15 dark:bg-sky-500/30 text-sky-800 dark:text-sky-200 border-sky-500/35 dark:border-sky-500/40';
  if (kwh < 20) return 'bg-amber-500/20 dark:bg-amber-500/35 text-amber-800 dark:text-amber-200 border-amber-500/35 dark:border-amber-500/40';
  return 'bg-rose-500/20 dark:bg-rose-500/40 text-rose-800 dark:text-rose-200 border-rose-500/40 dark:border-rose-500/50';
}

function getDefaultModeForIso(iso: string): ClimateMode {
  const month = Number(iso.split('-')[1]);
  // Maggio - Settembre: periodo estivo -> raffrescamento
  return month >= 5 && month <= 9 ? 'raffrescamento' : 'riscaldamento';
}

type EnergyTabId = 'tutte' | 'principali' | 'mappa' | 'classifica' | 'accensioni' | 'dettaglio';

export function EnergyDatabaseView({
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
}: EnergyDatabaseViewProps) {
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 767px)').matches
      : false
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => setIsMobileViewport(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const [activeTab, setActiveTab] = useState<EnergyTabId>('tutte');
  const now = new Date();
  const defaultMonth =
    selectedYear === now.getFullYear() ? now.getMonth() : 0;
  const [selectedMonth, setSelectedMonth] = useState<number>(defaultMonth);
  const [selectedDayIso, setSelectedDayIso] = useState<string | null>(null);
  const [selectedDayIsos, setSelectedDayIsos] = useState<string[]>([]);
  const [highlightedComboKeys, setHighlightedComboKeys] = useState<string[]>([]);
  const [rowDragAnchorKey, setRowDragAnchorKey] = useState<string | null>(null);
  const rowDragMovedRef = useRef(false);
  const rowPressDeselectCandidateRef = useRef(false);
  const [zoomStep, setZoomStep] = useState<ZoomStep>(100);
  const [mapViewMode, setMapViewMode] = useState<'grid' | 'bars'>('grid');
  const [fixedYAxisMax, setFixedYAxisMax] = useState<boolean>(false);
  const [showFasciaInfo, setShowFasciaInfo] = useState<boolean>(false);
  const [liveTick, setLiveTick] = useState<number>(() => Date.now());
  const [dragAnchorIso, setDragAnchorIso] = useState<string | null>(null);
  const selectedDayBackdropRef = useRef<HTMLDivElement | null>(null);
  const selectedDayPanelRef = useRef<HTMLDivElement | null>(null);

  type ComboSortKey =
    | 'rank'
    | 'mode'
    | 'time'
    | 'targetTemp'
    | 'rooms'
    | 'period'
    | 'realisticAvgKwh'
    | 'avgKwh';
  type LogSortKey =
    | 'date'
    | 'mode'
    | 'time'
    | 'targetTemp'
    | 'rooms'
    | 'phase'
    | 'totalKwh';
  type MonthDaySortKey =
    | 'iso'
    | 'f1'
    | 'f2'
    | 'f3'
    | 'total'
    | 'peak'
    | 'cost'
    | 'climate';

  const [comboSort, setComboSort] = useState<SortState<ComboSortKey> | null>(null);
  const [logSort, setLogSort] = useState<SortState<LogSortKey>>({
    key: 'date',
    dir: 'desc',
  });
  const [monthDaySort, setMonthDaySort] = useState<SortState<MonthDaySortKey>>({
    key: 'iso',
    dir: 'desc',
  });

  useEffect(() => {
    const id = window.setInterval(() => setLiveTick(Date.now()), 60000);
    return () => window.clearInterval(id);
  }, []);

  const liveStatus = useMemo(
    () => computeLiveClimateStatus(climateLogs, homeConfig, new Date(liveTick)),
    [climateLogs, homeConfig, liveTick]
  );

  // Schede richiudibili: di default solo Mappa Annuale e Classifica aperte
  const [openSections, setOpenSections] = useState(
    () => getAppSettings().energyOpenSections
  );
  const openSectionsRef = useRef(openSections);
  openSectionsRef.current = openSections;

  useEffect(() => {
    return subscribeAppSettings((nextSettings) => {
      const target = nextSettings.energyOpenSections;
      const cur = openSectionsRef.current;
      if (
        target.mappa !== cur.mappa ||
        target.classifica !== cur.classifica ||
        target.accensioni !== cur.accensioni ||
        target.dettaglioMensile !== cur.dettaglioMensile ||
        target.bollette !== cur.bollette
      ) {
        setOpenSections(target);
      }
    });
  }, []);

  useEffect(() => {
    const cur = getAppSettings().energyOpenSections;
    if (
      openSections.mappa !== cur.mappa ||
      openSections.classifica !== cur.classifica ||
      openSections.accensioni !== cur.accensioni ||
      openSections.dettaglioMensile !== cur.dettaglioMensile ||
      openSections.bollette !== cur.bollette
    ) {
      updateAppSettings({ energyOpenSections: openSections });
    }
  }, [openSections]);

  function toggleSection(key: keyof typeof openSections) {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  const allSectionsOpen =
    openSections.mappa &&
    openSections.classifica &&
    openSections.accensioni &&
    openSections.dettaglioMensile &&
    openSections.bollette;

  const todayIso = getLocalTodayIso();
  const todaySessions = useMemo(
    () => climateLogs.filter((l) => l.date === todayIso),
    [climateLogs, todayIso]
  );
  const todayVmcMax = useMemo(
    () => isVmcMaxForDate(todayIso, vmcDaysMap, todaySessions),
    [todayIso, vmcDaysMap, todaySessions]
  );

  // Stato form inline per registrare o modificare accensione NeaSmart sul giorno selezionato
  const [showInlineForm, setShowInlineForm] = useState(false);
  const [editingLogId, setEditingLogId] = useState<string | null>(null);
  const [pendingDeleteLog, setPendingDeleteLog] = useState<ClimateSession | null>(null);
  const [deletingLog, setDeletingLog] = useState(false);
  const [togglingVmc, setTogglingVmc] = useState(false);
  const [rankingFilter, setRankingFilter] = useState<'all' | ClimateMode>('all');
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

  const isInlinePresenceMode = Boolean(
    selectedDayIso && isPresenceScheduleDate(selectedDayIso)
  );

  const formatTargetTemp = (temp: number, compact = false) =>
    temp > 0
      ? compact
        ? `${temp.toFixed(0)}°C`
        : `${temp.toFixed(1)} °C`
      : compact
        ? '?°C'
        : '? °C';

  useEffect(() => {
    if (
      !selectedDayIso &&
      selectedDayIsos.length === 0 &&
      highlightedComboKeys.length === 0
    ) {
      return;
    }
    const handlePointerDownOutside = (event: MouseEvent) => {
      if (pendingDeleteLog) return;
      const target = event.target as Node | null;
      if (!target) return;
      if (selectedDayPanelRef.current?.contains(target)) return;
      if (
        target instanceof Element &&
        (target.closest('[data-day-cell="true"]') ||
          target.closest('[data-day-sheet="true"]') ||
          target.closest('[data-combo-row="true"]'))
      ) {
        return;
      }
      setSelectedDayIso(null);
      setSelectedDayIsos([]);
      setHighlightedComboKeys([]);
      setShowInlineForm(false);
      setEditingLogId(null);
    };
    document.addEventListener('mousedown', handlePointerDownOutside);
    return () => {
      document.removeEventListener('mousedown', handlePointerDownOutside);
    };
  }, [selectedDayIso, selectedDayIsos.length, highlightedComboKeys.length, pendingDeleteLog]);

  useEffect(() => {
    const panelEl = selectedDayPanelRef.current;
    const backdropEl = selectedDayBackdropRef.current;
    if (!selectedDayIso || !panelEl) return;
    const detachSwipe = attachSwipeDownDismiss(panelEl, backdropEl, {
      mobileBreakpoint: 'md',
      onDismiss: () => {
        setSelectedDayIso(null);
        setSelectedDayIsos([]);
        setShowInlineForm(false);
        setEditingLogId(null);
      },
    });
    const detachVv = backdropEl
      ? attachOverlayVisualViewportSync(backdropEl, panelEl, {
          mobileBreakpoint: 'md',
          expandWhenKeyboardOpen: false,
        })
      : undefined;
    return () => {
      detachSwipe();
      detachVv?.();
    };
  }, [selectedDayIso]);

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
      prev.includes(roomId)
        ? prev.filter((r) => r !== roomId)
        : [...prev, roomId]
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
      setShowInlineForm(false);
      setEditingLogId(null);
      setInlineNotes('');
    } finally {
      setInlineSaving(false);
    }
  }

  async function handleToggleVmcForDates(dates: string[], enabled: boolean) {
    if (!onToggleVmcDays || dates.length === 0) return;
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
      setPendingDeleteLog(null);
    } finally {
      setDeletingLog(false);
    }
  }

  function showClipboardFeedback(msg: string) {
    setClipboardNotice(msg);
    window.setTimeout(() => {
      setClipboardNotice((curr) => (curr === msg ? null : curr));
    }, 2800);
  }

  function copySessionFromLog(log: ClimateSession) {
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
      `Combinazione del ${formatReadingDate(log.date)} copiata (premi Ctrl+V su un altro giorno per incollarla).`
    );
  }

  async function pasteSessionToDays(targetIsos: string[]) {
    if (!copiedSession || targetIsos.length === 0) return;
    const rawSlots = normalizeTimeSlots(copiedSession.timeSlots);
    for (const targetIso of targetIsos) {
      const existingLogs = climateByDate.get(targetIso) || [];
      const targetPresence = isPresenceScheduleDate(targetIso);
      const cleanedSlots =
        !targetPresence && isAbsenceOnlySlots(rawSlots)
          ? [{ startTime: '09:00', endTime: '20:00' }]
          : rawSlots.length > 0
            ? rawSlots
            : [{ startTime: '09:00', endTime: '20:00' }];
      const first = cleanedSlots[0];
      const last = cleanedSlots[cleanedSlots.length - 1] || first;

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
      if (existingLogs.length > 0) {
        for (const extra of existingLogs.slice(1)) {
          await onDeleteClimateLog(extra.id);
        }
        await onUpdateClimateLog(existingLogs[0].id, payload);
      } else {
        await onAddClimateLog(payload);
      }
    }
    setShowInlineForm(false);
    setEditingLogId(null);
    showClipboardFeedback(
      targetIsos.length === 1
        ? `Combinazione del ${formatReadingDate(copiedSession.sourceDate)} incollata sul ${formatReadingDate(targetIsos[0])}.`
        : `Combinazione del ${formatReadingDate(copiedSession.sourceDate)} incollata su ${targetIsos.length} giorni!`
    );
  }

  async function pasteSessionToDay(targetIso: string) {
    await pasteSessionToDays([targetIso]);
  }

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

  function getIsoRange(startIso: string, endIso: string): string[] {
    const [from, to] = startIso <= endIso ? [startIso, endIso] : [endIso, startIso];
    const [sy, sm, sd] = from.split('-').map(Number);
    const [ey, em, ed] = to.split('-').map(Number);
    const startDt = new Date(Date.UTC(sy, sm - 1, sd));
    const endDt = new Date(Date.UTC(ey, em - 1, ed));
    const result: string[] = [];
    const cursor = new Date(startDt);
    while (cursor <= endDt) {
      const iso = cursor.toISOString().slice(0, 10);
      if (readingsByDate.has(iso) || climateByDate.has(iso)) {
        result.push(iso);
      }
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    return result;
  }

  useEffect(() => {
    if (!dragAnchorIso) return;
    const handleMouseUp = () => setDragAnchorIso(null);
    window.addEventListener('mouseup', handleMouseUp);
    return () => window.removeEventListener('mouseup', handleMouseUp);
  }, [dragAnchorIso]);

  useEffect(() => {
    if (!rowDragAnchorKey) return;
    const handleMouseUp = () => setRowDragAnchorKey(null);
    window.addEventListener('mouseup', handleMouseUp);
    return () => window.removeEventListener('mouseup', handleMouseUp);
  }, [rowDragAnchorKey]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (!(e.ctrlKey || e.metaKey)) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const key = e.key.toLowerCase();
      if (key === 'c' && selectedDayIso && !readOnly) {
        const dayLogs = climateByDate.get(selectedDayIso);
        if (dayLogs && dayLogs.length > 0) {
          e.preventDefault();
          copySessionFromLog(dayLogs[0]);
        }
      } else if (key === 'v' && copiedSession && !readOnly) {
        const targets =
          selectedDayIsos.length > 0
            ? selectedDayIsos
            : selectedDayIso
              ? [selectedDayIso]
              : [];
        if (targets.length > 0) {
          e.preventDefault();
          void pasteSessionToDays(targets);
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedDayIso, selectedDayIsos, copiedSession, climateByDate, readOnly]);

  // Calcola fase termica impianto a pavimento (1° giorno: Prima accensione, 2°: Assestamento, 3°+: A regime)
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

  const annualTotalKwh = useMemo(
    () => yearReadings.reduce((acc, r) => acc + r.totalKwh, 0),
    [yearReadings]
  );

  // Media realistica annuale: esclude i giorni di prima accensione e assestamento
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

  // Statistiche da Spento (OFF) annuali con distinzione per giorni con VMC al massimo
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
    const monthsSet = new Set<string>();

    for (const r of yearReadings) {
      if (climateByDate.has(r.date)) continue;
      allKwh += r.totalKwh;
      allCost += r.estimatedCostEur;
      allCount += 1;
      const mIdx = Number(r.date.slice(5, 7)) - 1;
      const mLabel = MONTHS_SHORT_IT[mIdx] || '';
      if (mLabel) monthsSet.add(mLabel);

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
      monthsList: Array.from(monthsSet),
    };
  }, [yearReadings, climateByDate, vmcDaysMap]);

  // Classifica combinazioni NeaSmart ordinate per Media Realistica (a regime, senza 1° giorno e assestamento)
  const combinationRanking = useMemo(() => {
    interface ComboBucket {
      key: string;
      mode: ClimateMode;
      slots: ClimateTimeSlot[];
      startTime: string;
      endTime: string;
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
      const first = slots[0] || { startTime: primary.startTime, endTime: primary.endTime };
      const last = slots[slots.length - 1] || first;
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
          startTime: first.startTime,
          endTime: last.endTime,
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
          b.realisticDaysCount > 0
            ? b.realisticTotalKwh / b.realisticDaysCount
            : null,
        realisticAvgCostEur:
          b.realisticDaysCount > 0
            ? b.realisticTotalCostEur / b.realisticDaysCount
            : null,
        monthsList: Array.from(b.months),
      }))
      .sort((a, b) => {
        // Prima chi ha dati realistici a regime, ordinati dal consumo realistico più basso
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

  const sortedCombinationRanking = useMemo(() => {
    if (!comboSort) return combinationRanking;
    return [...combinationRanking].sort((a, b) => {
      switch (comboSort.key) {
        case 'rank':
          return compareSortValues(a.rank, b.rank, comboSort.dir);
        case 'mode':
          return compareSortValues(a.mode, b.mode, comboSort.dir);
        case 'time':
          return compareSortValues(
            isAbsenceOnlySlots(a.slots)
              ? 'ASSENZA-24H'
              : a.isAllDay
                ? '00:00-24:00'
                : formatSlotsCompact(a.slots),
            isAbsenceOnlySlots(b.slots)
              ? 'ASSENZA-24H'
              : b.isAllDay
                ? '00:00-24:00'
                : formatSlotsCompact(b.slots),
            comboSort.dir
          );
        case 'targetTemp':
          return compareSortValues(
            a.targetTemp > 0 ? a.targetTemp : null,
            b.targetTemp > 0 ? b.targetTemp : null,
            comboSort.dir
          );
        case 'rooms':
          return compareSortValues(
            a.rooms.map((r) => ROOM_LABELS[r] || r).join(', '),
            b.rooms.map((r) => ROOM_LABELS[r] || r).join(', '),
            comboSort.dir
          );
        case 'period':
          return compareSortValues(a.sampleDate, b.sampleDate, comboSort.dir);
        case 'realisticAvgKwh':
          return compareSortValues(
            a.realisticAvgKwh,
            b.realisticAvgKwh,
            comboSort.dir
          );
        case 'avgKwh':
          return compareSortValues(a.avgKwh, b.avgKwh, comboSort.dir);
      }
    });
  }, [combinationRanking, comboSort]);

  const displayedComboRowKeys = useMemo(() => {
    const keys: string[] = [];
    if (offDaySummary.allCount > 0) keys.push('__OFF__');
    for (const c of sortedCombinationRanking) keys.push(c.key);
    return keys;
  }, [offDaySummary.allCount, sortedCombinationRanking]);

  // Mappa ogni combinazione univoca dell'anno a una lettera (A, B, C...) in ordine cronologico di prima comparsa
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
      const code = String.fromCharCode(65 + (idx % 26)); // A, B, C...
      const badgeClass =
        entry.mode === 'riscaldamento'
          ? 'bg-orange-500 text-white dark:bg-amber-400 dark:text-slate-950'
          : 'bg-cyan-600 text-white dark:bg-cyan-400 dark:text-slate-950';
      map.set(entry.key, { code, badgeClass });
    });
    return map;
  }, [climateByDate, selectedYear]);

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

  const sortedMonthDays = useMemo(() => {
    return [...monthDays].sort((a, b) => {
      const aLog = climateByDate.get(a.iso)?.[0];
      const bLog = climateByDate.get(b.iso)?.[0];
      const aSlots = aLog ? getSessionTimeSlots(aLog) : [];
      const bSlots = bLog ? getSessionTimeSlots(bLog) : [];
      switch (monthDaySort.key) {
        case 'iso':
          return compareSortValues(a.iso, b.iso, monthDaySort.dir);
        case 'f1':
          return compareSortValues(a.reading?.f1Kwh ?? null, b.reading?.f1Kwh ?? null, monthDaySort.dir);
        case 'f2':
          return compareSortValues(a.reading?.f2Kwh ?? null, b.reading?.f2Kwh ?? null, monthDaySort.dir);
        case 'f3':
          return compareSortValues(a.reading?.f3Kwh ?? null, b.reading?.f3Kwh ?? null, monthDaySort.dir);
        case 'total':
          return compareSortValues(a.reading?.totalKwh ?? null, b.reading?.totalKwh ?? null, monthDaySort.dir);
        case 'peak':
          return compareSortValues(a.reading?.peakKw ?? null, b.reading?.peakKw ?? null, monthDaySort.dir);
        case 'cost':
          return compareSortValues(
            a.reading?.estimatedCostEur ?? null,
            b.reading?.estimatedCostEur ?? null,
            monthDaySort.dir
          );
        case 'climate':
          return compareSortValues(
            aLog ? `${aLog.mode} ${aSlots[0]?.startTime || aLog.startTime}` : null,
            bLog ? `${bLog.mode} ${bSlots[0]?.startTime || bLog.startTime}` : null,
            monthDaySort.dir
          );
      }
    });
  }, [monthDays, monthDaySort, climateByDate]);

  const sortedYearClimateLogs = useMemo(() => {
    const phaseRank = (iso: string): number | null => {
      const p = phaseByDate.get(iso);
      if (p === 'prima_accensione') return 1;
      if (p === 'assestamento') return 2;
      if (p === 'a_regime') return 3;
      return null;
    };
    return climateLogs
      .filter((l) => l.date.startsWith(`${selectedYear}-`))
      .sort((a, b) => {
        const aSlots = getSessionTimeSlots(a);
        const bSlots = getSessionTimeSlots(b);
        switch (logSort.key) {
          case 'date':
            return compareSortValues(a.date, b.date, logSort.dir);
          case 'mode':
            return compareSortValues(a.mode, b.mode, logSort.dir);
          case 'time':
            return compareSortValues(
              isAllDaySlots(aSlots) ? '00:00-24:00' : formatSlotsCompact(aSlots),
              isAllDaySlots(bSlots) ? '00:00-24:00' : formatSlotsCompact(bSlots),
              logSort.dir
            );
          case 'targetTemp':
            return compareSortValues(
              a.targetTemp > 0 ? a.targetTemp : null,
              b.targetTemp > 0 ? b.targetTemp : null,
              logSort.dir
            );
          case 'rooms':
            return compareSortValues(
              a.rooms.map((r) => ROOM_LABELS[r] || r).join(', '),
              b.rooms.map((r) => ROOM_LABELS[r] || r).join(', '),
              logSort.dir
            );
          case 'phase':
            return compareSortValues(phaseRank(a.date), phaseRank(b.date), logSort.dir);
          case 'totalKwh':
            return compareSortValues(
              readingsByDate.get(a.date)?.totalKwh ?? null,
              readingsByDate.get(b.date)?.totalKwh ?? null,
              logSort.dir
            );
        }
      });
  }, [climateLogs, selectedYear, logSort, phaseByDate, readingsByDate]);

  const monthReadings = useMemo(
    () =>
      monthDays
        .map((d) => d.reading)
        .filter((r): r is EnergyReading => Boolean(r)),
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
      })),
    [monthDays]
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

  const activeDayReading = selectedDayIso
    ? readingsByDate.get(selectedDayIso)
    : undefined;

  const selectedDayComboKeys = useMemo(() => {
    const targetDays =
      selectedDayIsos.length > 0
        ? selectedDayIsos
        : selectedDayIso
          ? [selectedDayIso]
          : [];
    if (targetDays.length === 0) return [];
    const keys = new Set<string>();
    for (const iso of targetDays) {
      const dayLogs = climateByDate.get(iso);
      if (dayLogs && dayLogs.length > 0) {
        keys.add(getDayComboKey(dayLogs));
      } else if (readingsByDate.has(iso)) {
        keys.add('__OFF__');
      }
    }
    return Array.from(keys);
  }, [selectedDayIsos, selectedDayIso, climateByDate, readingsByDate]);

  const effectiveHighlightedComboKeys =
    highlightedComboKeys.length > 0
      ? highlightedComboKeys
      : selectedDayComboKeys;

  function handleComboRowMouseDown(key: string, e: React.MouseEvent) {
    if (e.button !== 0) return;
    setSelectedDayIso(null);
    setSelectedDayIsos([]);
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      setRowDragAnchorKey(null);
      rowPressDeselectCandidateRef.current = false;
      setHighlightedComboKeys((prev) =>
        prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
      );
      return;
    }
    if (e.shiftKey && highlightedComboKeys.length > 0) {
      e.preventDefault();
      const anchor = highlightedComboKeys[0];
      const aIdx = displayedComboRowKeys.indexOf(anchor);
      const bIdx = displayedComboRowKeys.indexOf(key);
      if (aIdx !== -1 && bIdx !== -1) {
        const [start, end] = aIdx <= bIdx ? [aIdx, bIdx] : [bIdx, aIdx];
        setHighlightedComboKeys(displayedComboRowKeys.slice(start, end + 1));
        return;
      }
    }
    rowPressDeselectCandidateRef.current =
      highlightedComboKeys.length === 1 && highlightedComboKeys[0] === key;
    rowDragMovedRef.current = false;
    setRowDragAnchorKey(key);
    setHighlightedComboKeys([key]);
  }

  function handleComboRowMouseEnter(key: string) {
    if (!rowDragAnchorKey) return;
    if (key !== rowDragAnchorKey) {
      rowDragMovedRef.current = true;
    }
    const aIdx = displayedComboRowKeys.indexOf(rowDragAnchorKey);
    const bIdx = displayedComboRowKeys.indexOf(key);
    if (aIdx === -1 || bIdx === -1) return;
    const [start, end] = aIdx <= bIdx ? [aIdx, bIdx] : [bIdx, aIdx];
    setHighlightedComboKeys(displayedComboRowKeys.slice(start, end + 1));
  }

  function handleComboRowClick(e: React.MouseEvent) {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (!rowDragMovedRef.current && rowPressDeselectCandidateRef.current) {
      setHighlightedComboKeys([]);
    }
    rowPressDeselectCandidateRef.current = false;
    rowDragMovedRef.current = false;
  }

  const zoomIdx = ZOOM_STEPS.indexOf(zoomStep);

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
    const comboCode = dayLogs.length > 0 ? comboMetaByKey.get(getDayComboKey(dayLogs))?.code : undefined;
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs shadow-xl space-y-1 min-w-[210px]">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-1">
          <span className="font-semibold text-slate-900 dark:text-slate-100">
            {formatReadingDate(row.iso)}
          </span>
          {dayLogs.length > 0 && (
            <span
              className={`text-[10px] font-medium ${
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
            <span className="w-2 h-2 rounded-xs bg-sky-500 dark:bg-sky-400" />
            F3 (Fuori punta)
          </span>
          <span className="text-slate-900 dark:text-slate-100">{row.F3.toFixed(2)} kWh</span>
        </div>
        <div className="flex items-center justify-between gap-4 font-mono tabular-nums">
          <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-300">
            <span className="w-2 h-2 rounded-xs bg-amber-500 dark:bg-amber-400" />
            F2 (Intermedia)
          </span>
          <span className="text-slate-900 dark:text-slate-100">{row.F2.toFixed(2)} kWh</span>
        </div>
        <div className="flex items-center justify-between gap-4 font-mono tabular-nums">
          <span className="inline-flex items-center gap-1.5 text-rose-700 dark:text-rose-300">
            <span className="w-2 h-2 rounded-xs bg-rose-500" />
            F1 (Punta)
          </span>
          <span className="text-slate-900 dark:text-slate-100">{row.F1.toFixed(2)} kWh</span>
        </div>
        <div className="flex items-center justify-between gap-4 font-mono tabular-nums pt-1 border-t border-slate-200 dark:border-slate-800 font-semibold">
          <span className="text-slate-700 dark:text-slate-200">Totale giorno</span>
          <span className="text-emerald-600 dark:text-emerald-400">
            {tot.toFixed(2)} kWh
            {row.costEur !== null ? ` (€ ${row.costEur.toFixed(2)})` : ''}
          </span>
        </div>
      </div>
    );
  };

  const isAutopilotVisible = activeTab === 'principali' || activeTab === 'tutte';
  const isMapVisible = activeTab === 'principali' || activeTab === 'mappa' || activeTab === 'tutte';
  const isClassificaVisible =
    activeTab === 'principali' || activeTab === 'classifica' || activeTab === 'tutte';
  const isAccensioniVisible = activeTab === 'accensioni' || activeTab === 'tutte';
  const isDettaglioVisible = activeTab === 'dettaglio' || activeTab === 'tutte';

  const showMapContent = activeTab === 'mappa' ? true : openSections.mappa;
  const showClassificaContent = activeTab === 'classifica' ? true : openSections.classifica;
  const showAccensioniContent = activeTab === 'accensioni' ? true : openSections.accensioni;
  const showDettaglioContent = activeTab === 'dettaglio' ? true : openSections.dettaglioMensile;

  const bestCombo = combinationRanking[0];

  type EnergySectionId = 'mappa' | 'classifica' | 'accensioni' | 'dettaglio';
  const DEFAULT_ENERGY_SECTION_ORDER = useMemo<readonly EnergySectionId[]>(
    () => ['mappa', 'classifica', 'accensioni', 'dettaglio'],
    []
  );
  const {
    sectionOrder: energySectionOrder,
    dragState: energyDragState,
    dragInitialIndexRef: energyDragInitialIndexRef,
    dragSlotPitch: energyDragSlotPitch,
    suppressClickRef: energySuppressClickRef,
    setVisibleIds: setEnergyVisibleIds,
    getSectionRef: getEnergySectionRef,
    getDragSlotRef: getEnergyDragSlotRef,
    getHeaderHoldProps: getEnergyHeaderHoldProps,
  } = useReorderableSections<EnergySectionId>(
    'myhome_energy_section_order_v1',
    DEFAULT_ENERGY_SECTION_ORDER
  );

  const visibleEnergySections = useMemo<EnergySectionId[]>(
    () =>
      energySectionOrder.filter((id) => {
        if (id === 'mappa') return isMapVisible;
        if (id === 'classifica') return isClassificaVisible;
        if (id === 'accensioni') return isAccensioniVisible;
        if (id === 'dettaglio') return isDettaglioVisible;
        return false;
      }),
    [
      energySectionOrder,
      isMapVisible,
      isClassificaVisible,
      isAccensioniVisible,
      isDettaglioVisible,
    ]
  );

  useEffect(() => {
    setEnergyVisibleIds(visibleEnergySections);
  }, [visibleEnergySections, setEnergyVisibleIds]);

  const energyDragMetaMap = useMemo<Record<EnergySectionId, DragOverlaySectionMeta>>(
    () => ({
      mappa: {
        title: `Mappa Annuale ${selectedYear}`,
        icon: <LayoutGrid className="w-4 h-4" />,
        iconSurfaceClass: 'bg-brand-500/10 text-brand-600 dark:text-brand-400',
      },
      classifica: {
        title: `Classifica Combinazioni ${selectedYear}`,
        count: combinationRanking.length,
        icon: <Trophy className="w-4 h-4" />,
        iconSurfaceClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
      },
      accensioni: {
        title: `Accensioni NeaSmart ${selectedYear}`,
        count: sortedYearClimateLogs.length,
        icon: <Power className="w-4 h-4" />,
        iconSurfaceClass: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
      },
      dettaglio: {
        title: `Dettaglio Mensile — ${MONTHS_IT[selectedMonth]}`,
        icon: <Calendar className="w-4 h-4" />,
        iconSurfaceClass: 'bg-violet-500/10 text-violet-600 dark:text-violet-400',
      },
    }),
    [selectedYear, combinationRanking.length, sortedYearClimateLogs.length, selectedMonth]
  );

  if (isMobileViewport) {
    return (
      <EnergyDatabaseMobileView
        readings={readings}
        climateLogs={climateLogs}
        vmcDaysMap={vmcDaysMap}
        climateAutopilot={climateAutopilot}
        homeConfig={homeConfig}
        selectedYear={selectedYear}
        onSelectYear={onSelectYear}
        availableYears={availableYears}
        loading={loading}
        readOnly={readOnly}
        isGmailConnected={isGmailConnected}
        onSignIn={onSignIn}
        onConnectGmail={onConnectGmail}
        onActivateAutopilot={onActivateAutopilot}
        onTurnOffAutopilot={onTurnOffAutopilot}
        onAddClimateLog={onAddClimateLog}
        onUpdateClimateLog={onUpdateClimateLog}
        onDeleteClimateLog={onDeleteClimateLog}
        onToggleVmcDays={onToggleVmcDays}
        onNavigate={onNavigate}
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Header + Year Tabs + Live HVAC Status + Desktop Zoom */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <h1 className="text-[22px] sm:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Consumi Annuali {selectedYear}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Dati reali e-distribuzione ·{' '}
              <span
                className={`font-medium ${
                  liveStatus.isOn
                    ? liveStatus.activeSession?.mode === 'riscaldamento'
                      ? 'text-amber-700 dark:text-amber-300'
                      : 'text-sky-700 dark:text-sky-300'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
                title={liveStatus.detailLabel}
              >
                {liveStatus.modeLabel}
              </span>
              <span className="hidden sm:inline text-slate-400 dark:text-slate-500">
                {' '}· {liveStatus.detailLabel}
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2">
          {/* Swipeable Year Selector */}
          <div className="-mx-4 px-4 sm:mx-0 sm:px-0 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl min-w-max">
              {availableYears.map((yr) => {
                const yrCount = readings.filter((r) => r.date.startsWith(`${yr}-`)).length;
                return (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => {
                      onSelectYear(yr);
                      setSelectedDayIso(null);
                      setSelectedDayIsos([]);
                      setHighlightedComboKeys([]);
                    }}
                    className={`min-h-[42px] md:min-h-[30px] px-3 py-1 text-xs font-mono font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      selectedYear === yr
                        ? 'bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950 font-semibold'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {yr}
                    {yrCount > 0 ? ` (${yrCount})` : ''}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Controlli Zoom (solo desktop) */}
          <div
            className="hidden md:inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs"
            title="Zooma o riduci Mappa Annuale e Classifica per vederle insieme"
          >
            <button
              type="button"
              disabled={zoomIdx <= 0}
              onClick={() => zoomIdx > 0 && setZoomStep(ZOOM_STEPS[zoomIdx - 1])}
              aria-label="Riduci zoom"
              className="p-1 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 disabled:opacity-35 rounded"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoomStep(zoomStep === 75 ? 100 : 75)}
              className="px-2 py-0.5 font-mono text-[11px] text-slate-800 dark:text-slate-200 hover:text-sky-600 dark:hover:text-sky-300 rounded"
              title="Clicca per passare rapidamente tra 75% (vista intera) e 100%"
            >
              {zoomStep}%
            </button>
            <button
              type="button"
              disabled={zoomIdx >= ZOOM_STEPS.length - 1}
              onClick={() =>
                zoomIdx < ZOOM_STEPS.length - 1 &&
                setZoomStep(ZOOM_STEPS[zoomIdx + 1])
              }
              aria-label="Aumenta zoom"
              className="p-1 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 disabled:opacity-35 rounded"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          {activeTab === 'tutte' && (
            <button
              type="button"
              onClick={() =>
                setOpenSections(
                  allSectionsOpen
                    ? {
                        mappa: true,
                        classifica: true,
                        accensioni: false,
                        dettaglioMensile: false,
                        bollette: false,
                      }
                    : {
                        mappa: true,
                        classifica: true,
                        accensioni: true,
                        dettaglioMensile: true,
                        bollette: true,
                      }
                )
              }
              className="hidden md:inline-flex px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl transition-colors whitespace-nowrap"
            >
              {allSectionsOpen ? 'Chiudi schede secondarie' : 'Espandi tutte le schede'}
            </button>
          )}
        </div>
      </div>

      <AccessUnlockBanner
        isSignedIn={!readOnly}
        isGmailConnected={isGmailConnected}
        onSignIn={onSignIn}
        onConnectGmail={onConnectGmail}
        pageName="Consumi Annuali"
        unlockedFeatures={[
          'Attiva/spegni l’Autopilot Clima giornaliero (copia automatica su tutti i giorni successivi)',
          'Registra, modifica o elimina accensioni e fasce orarie su qualsiasi giorno',
        ]}
        gmailFeatures={[
          'Importazione automatica CSV/report consumi e-distribuzione ed Edison/Acegas/TARI dalla INBOX Gmail',
        ]}
      />

      {/* Quick Glance KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 space-y-1">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Totale {selectedYear}
          </div>
          <div className="text-base sm:text-lg font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {annualTotalKwh.toFixed(0)} kWh
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {yearReadings.length} giorni · {yearReadings.length > 0 ? `${(annualTotalKwh / yearReadings.length).toFixed(1)} kWh/g` : '—'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 space-y-1">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Media realistica
          </div>
          <div className="text-base sm:text-lg font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {annualRealisticStats.avg !== null ? `${annualRealisticStats.avg.toFixed(1)} kWh/g` : '—'}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {annualRealisticStats.count} g a regime / spento
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 space-y-1">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Base casa (OFF)
          </div>
          <div className="text-base sm:text-lg font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {offDaySummary.cleanAvgKwh !== null ? `${offDaySummary.cleanAvgKwh.toFixed(1)} kWh/g` : '—'}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {offDaySummary.cleanCount} g puliti
            {offDaySummary.vmcCount > 0 ? ` · +${offDaySummary.vmcCount}g VMC` : ''}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('classifica')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-2xl p-3.5 space-y-1 transition-colors"
        >
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Migliore combinazione
          </div>
          <div className="text-base sm:text-lg font-mono font-bold text-sky-600 dark:text-sky-400 tabular-nums truncate">
            {bestCombo
              ? `${(bestCombo.realisticAvgKwh ?? bestCombo.avgKwh).toFixed(1)} kWh/g`
              : '—'}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {bestCombo
              ? bestCombo.isPresenceSchedule
                ? `${bestCombo.mode === 'riscaldamento' ? 'Risc.' : 'Raffr.'} · Pres. ${isAbsenceOnlySlots(bestCombo.slots) ? 'Assenza 24h' : formatSlotsCompact(bestCombo.slots)} · ~${bestCombo.targetTemp.toFixed(1)}°`
                : `${bestCombo.mode === 'riscaldamento' ? 'Risc.' : 'Raffr.'} · ${formatTargetTemp(bestCombo.targetTemp, true)} · ${bestCombo.isAllDay ? '24h' : formatSlotsCompact(bestCombo.slots)}`
              : 'Nessuna combinazione'}
          </div>
        </button>
      </div>

      {/* Swipeable Single-Row Section Tabs */}
      <div className="-mx-4 px-4 sm:mx-0 sm:px-0 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl min-w-max">
          {(
            [
              { id: 'tutte', label: 'Tutte' },
              { id: 'principali', label: 'Principali' },
              { id: 'mappa', label: 'Mappa & Grafico' },
              { id: 'classifica', label: `Classifica (${combinationRanking.length})` },
              { id: 'accensioni', label: `Accensioni (${sortedYearClimateLogs.length})` },
              { id: 'dettaglio', label: `Mese (${MONTHS_SHORT_IT[selectedMonth]})` },
            ] as { id: EnergyTabId; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[42px] md:min-h-[34px] px-3.5 py-1.5 text-xs rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                activeTab === tab.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-semibold shadow-xs dark:shadow-none'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 font-medium'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {isAutopilotVisible && onActivateAutopilot && onTurnOffAutopilot && (
        <ClimateAutopilotCard
          autopilot={climateAutopilot}
          todaySessions={todaySessions}
          todayVmcMax={todayVmcMax}
          readOnly={readOnly}
          onActivateAutopilot={onActivateAutopilot}
          onTurnOffAutopilot={onTurnOffAutopilot}
        />
      )}

      <div className="space-y-6">
      {visibleEnergySections.map((energySecId) => {
        const isEnergyDragged = energyDragState?.sectionId === energySecId;
        const reorderEnergyCls = `transition-[transform,opacity] duration-200 ${
          isEnergyDragged ? 'opacity-40 scale-[0.985]' : ''
        }`;

        if (energySecId === 'mappa' && isMapVisible) {
          return (
            <div key="mappa" ref={getEnergySectionRef('mappa')} className={`${ZOOM_CLASS_MAP[zoomStep]} ${reorderEnergyCls}`}>
              {/* Annual 12 Months x 31 Days Matrix + Mobile Calendar */}
              <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs dark:shadow-none">
                <div
                  {...getEnergyHeaderHoldProps('mappa', visibleEnergySections)}
                  onClick={() => {
                    if (energySuppressClickRef.current) return;
                    if (activeTab !== 'mappa') toggleSection('mappa');
                  }}
                  className={`px-4 sm:px-5 py-3.5 sm:py-4 flex flex-wrap items-center justify-between gap-3 transition-colors select-none ${
                    activeTab !== 'mappa' ? 'cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/30' : ''
                  }`}
                >
                  <div className="flex items-center gap-3 flex-wrap">
                    <div className="flex items-center gap-2">
                      {Boolean(energyDragState) && (
                        <GripVertical className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                      {activeTab !== 'mappa' && (
                        showMapContent ? (
                          <ChevronDown className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                        )
                      )}
                      <Calendar className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Mappa Annuale {selectedYear}
                      </h3>
                    </div>
            {showMapContent && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs"
              >
                <button
                  type="button"
                  onClick={() => setMapViewMode('grid')}
                  className={`inline-flex items-center gap-1.5 min-h-[40px] md:min-h-[28px] px-3 py-1 rounded-lg font-medium transition-colors whitespace-nowrap ${
                    mapViewMode === 'grid'
                      ? 'bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  Calendario
                </button>
                <button
                  type="button"
                  onClick={() => setMapViewMode('bars')}
                  className={`inline-flex items-center gap-1.5 min-h-[40px] md:min-h-[28px] px-3 py-1 rounded-lg font-medium transition-colors whitespace-nowrap ${
                    mapViewMode === 'bars'
                      ? 'bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  Barre
                </button>
              </div>
            )}
          </div>
          {showMapContent && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-slate-600 dark:text-slate-400">
            {highlightedComboKeys.length > 0 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setHighlightedComboKeys([]);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 dark:bg-emerald-500/20 border border-emerald-500/35 dark:border-emerald-400/40 text-emerald-700 dark:text-emerald-300 font-semibold"
              >
                Evidenziati:{' '}
                {highlightedComboKeys
                  .map((k) =>
                    k === '__OFF__'
                      ? 'OFF'
                      : `Combo ${comboMetaByKey.get(k)?.code ?? ''}`
                  )
                  .join(', ')}
                <X className="w-3 h-3" />
              </button>
            )}
            <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-300 font-medium">
              <span className="relative w-3 h-3 rounded-xs bg-slate-100 dark:bg-slate-800 border-2 border-amber-500 dark:border-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.4)]">
                <span className="absolute -top-1 -right-1 w-1.5 h-1.5 rounded-full bg-amber-500 dark:bg-amber-400" />
              </span>
              Riscaldamento ON
            </span>
            <span className="inline-flex items-center gap-1.5 text-cyan-700 dark:text-cyan-300 font-medium">
              <span className="relative w-3 h-3 rounded-xs bg-slate-100 dark:bg-slate-800 border-2 border-cyan-500 dark:border-cyan-400 shadow-[0_0_6px_rgba(34,211,238,0.4)]">
                <span className="absolute -top-1 -right-1 w-1.5 h-1.5 rounded-full bg-cyan-500 dark:bg-cyan-400" />
              </span>
              Raffrescamento ON
            </span>
            <span
              className="inline-flex items-center gap-1.5 text-fuchsia-700 dark:text-fuchsia-300 font-medium"
              title="VMC Max: Ventilazione Meccanica Controllata (ricambio d'aria) accesa al massimo"
            >
              <span className="relative w-3 h-3 rounded-xs bg-slate-100 dark:bg-slate-800 border-2 border-dashed border-fuchsia-500 dark:border-fuchsia-400">
                <span className="absolute -bottom-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-fuchsia-500 dark:bg-fuchsia-400" />
              </span>
              VMC Max
            </span>
            <span className="text-slate-300 dark:text-slate-700">|</span>
            <span className="inline-flex items-center gap-1.5 text-rose-700 dark:text-rose-300">
              <span className="relative w-3.5 h-3.5 rounded-xs bg-slate-100 dark:bg-slate-800/80 border-2 border-dashed border-orange-500/80 dark:border-amber-400/80 overflow-hidden">
                <span className="absolute bottom-0 inset-x-0 h-[2.5px] bg-rose-500 dark:bg-rose-400" />
              </span>
              1° Prima accensione
            </span>
            <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-200">
              <span className="relative w-3.5 h-3.5 rounded-xs bg-slate-100 dark:bg-slate-800/80 border-2 border-dotted border-orange-500/80 dark:border-amber-400/80 overflow-hidden">
                <span className="absolute bottom-0 inset-x-0 h-[2.5px] bg-amber-500 dark:bg-amber-300" />
              </span>
              2° Assestamento
            </span>
            <span className="text-slate-300 dark:text-slate-700">|</span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500/30 border border-emerald-500/40" />
              &lt;5 kWh
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-sky-500/35 border border-sky-500/50" />
              5–12
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-500/40 border border-amber-500/50" />
              12–20
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-rose-500/45 border border-rose-500/50" />
              &gt;20 kWh
            </span>
          </div>
          )}
        </div>

        {showMapContent && (
        <div className="px-4 sm:px-5 pb-5 space-y-4">
        {mapViewMode === 'bars' ? (
          (() => {
            const activeChart =
              annualMonthlyCharts[selectedMonth] ?? annualMonthlyCharts[0];
            const activeMonthTotal = monthlyTotals[activeChart.mIdx];

            const handleChartBarClick = (index: number) => {
              const row = activeChart.data[index];
              if (!row || !row.hasData) return;
              setHighlightedComboKeys([]);
              setSelectedMonth(activeChart.mIdx);
              setShowInlineForm(false);
              setEditingLogId(null);
              setSelectedDayIso(row.iso);
              setSelectedDayIsos([row.iso]);
            };

            return (
              <div className="space-y-4">
                {/* Selettore Mese + Controlli Scala Y e Info Fasce */}
                <div className="pt-1 pb-3 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                  <div className="-mx-4 px-4 sm:mx-0 sm:px-0 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    <div className="inline-flex items-center gap-1 min-w-max">
                      {MONTHS_SHORT_IT.map((mLabel, idx) => {
                        const monthChart = annualMonthlyCharts[idx];
                        const hasComboMatch =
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
                            onClick={() => setSelectedMonth(idx)}
                            className={`inline-flex items-center gap-1.5 min-h-[42px] md:min-h-[32px] px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                              selectedMonth === idx
                                ? 'bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950 font-semibold'
                                : monthChart?.hasReadings
                                  ? 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
                                  : 'text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                            }`}
                          >
                            <span>{mLabel}</span>
                            {hasComboMatch && (
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  selectedMonth === idx ? 'bg-white dark:bg-slate-950' : 'bg-emerald-500 dark:bg-emerald-400'
                                }`}
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-[11px]">
                      <button
                        type="button"
                        onClick={() => setFixedYAxisMax(false)}
                        className={`min-h-[40px] md:min-h-[28px] px-2.5 py-1 rounded-lg font-medium transition-colors whitespace-nowrap ${
                          !fixedYAxisMax
                            ? 'bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                        }`}
                      >
                        Scala Y: Variabile
                      </button>
                      <button
                        type="button"
                        onClick={() => setFixedYAxisMax(true)}
                        className={`min-h-[40px] md:min-h-[28px] px-2.5 py-1 rounded-lg font-medium transition-colors whitespace-nowrap ${
                          fixedYAxisMax
                            ? 'bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                        }`}
                      >
                        Scala Y: 30 kWh
                      </button>
                    </div>
                    {fixedYAxisMax && monthMaxDayKwh > 30 && (
                      <span className="text-[11px] text-amber-700 dark:text-amber-300 font-mono tabular-nums">
                        (picco reale {monthMaxDayKwh.toFixed(1)} kWh &gt; 30)
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowFasciaInfo((v) => !v)}
                      className={`inline-flex items-center gap-1.5 min-h-[40px] md:min-h-[30px] px-3 py-1 text-[11px] font-medium rounded-xl border transition-colors whitespace-nowrap ${
                        showFasciaInfo
                          ? 'bg-sky-500/15 border-sky-500/40 text-sky-700 dark:text-sky-300'
                          : 'bg-slate-100 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      <Info className="w-3.5 h-3.5" />
                      F1, F2, F3
                    </button>
                  </div>
                </div>

                {/* Riepilogo mese selezionato */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    {activeChart.monthName} {selectedYear}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono tabular-nums">
                    <span className="text-slate-500 dark:text-slate-400">
                      OFF:{' '}
                      <span className="text-slate-800 dark:text-slate-200 font-semibold">
                        {activeMonthTotal.offCount > 0
                          ? `${(activeMonthTotal.offKwh / activeMonthTotal.offCount).toFixed(1)}`
                          : '—'}
                      </span>
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      ON Real.:{' '}
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                        {activeMonthTotal.onRealCount > 0
                          ? `${(activeMonthTotal.onRealKwh / activeMonthTotal.onRealCount).toFixed(1)}`
                          : '—'}
                      </span>
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      ON Tot.:{' '}
                      <span className="text-sky-700 dark:text-sky-300 font-semibold">
                        {activeMonthTotal.transientCount > 0 && activeMonthTotal.onTotCount > 0
                          ? `${(activeMonthTotal.onTotKwh / activeMonthTotal.onTotCount).toFixed(1)}`
                          : '—'}
                      </span>
                    </span>
                    <span className="text-slate-300 dark:text-slate-700">|</span>
                    <span className="text-sky-600 dark:text-sky-400 font-semibold">
                      {activeChart.stats.totalKwh.toFixed(1)} kWh
                    </span>
                    <span className="text-emerald-600 dark:text-emerald-400">
                      € {activeChart.stats.totalCost.toFixed(2)}
                    </span>
                  </div>
                </div>

                {/* Legenda colori F1 / F2 / F3 allineata alla barra */}
                <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="inline-flex items-center gap-1.5 text-slate-800 dark:text-slate-200">
                      <span className="w-3 h-3 rounded-xs bg-rose-500 shrink-0" />
                      <strong className="text-rose-700 dark:text-rose-300">F1</strong>
                      <span className="text-slate-500 dark:text-slate-400">Ore di punta (lun–ven 8–19)</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-slate-800 dark:text-slate-200">
                      <span className="w-3 h-3 rounded-xs bg-amber-500 dark:bg-amber-400 shrink-0" />
                      <strong className="text-amber-700 dark:text-amber-300">F2</strong>
                      <span className="text-slate-500 dark:text-slate-400">Intermedia (sera/sabato)</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-slate-800 dark:text-slate-200">
                      <span className="w-3 h-3 rounded-xs bg-sky-500 dark:bg-sky-400 shrink-0" />
                      <strong className="text-sky-700 dark:text-sky-300">F3</strong>
                      <span className="text-slate-500 dark:text-slate-400">Fuori punta (notte, dom e festivi)</span>
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-500">
                    Asse Y in <span className="font-mono text-slate-700 dark:text-slate-300">kWh</span> · Barra dal basso: F1 → F2 → F3
                  </span>
                </div>

                {showFasciaInfo && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 text-xs">
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 font-semibold text-rose-700 dark:text-rose-300">
                        <span className="w-2.5 h-2.5 rounded-xs bg-rose-500" />
                        Fascia F1 — Ore di punta
                      </div>
                      <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                        Lunedì–Venerdì dalle <span className="font-mono text-slate-800 dark:text-slate-200">08:00</span> alle{' '}
                        <span className="font-mono text-slate-800 dark:text-slate-200">19:00</span> (esclusi i festivi nazionali). Storicamente è la fascia più costosa nelle tariffe multiorarie.
                      </p>
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 font-semibold text-amber-700 dark:text-amber-300">
                        <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 dark:bg-amber-400" />
                        Fascia F2 — Ore intermedie
                      </div>
                      <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                        Lunedì–Venerdì <span className="font-mono text-slate-800 dark:text-slate-200">07:00–08:00</span> e{' '}
                        <span className="font-mono text-slate-800 dark:text-slate-200">19:00–23:00</span>, più il Sabato dalle{' '}
                        <span className="font-mono text-slate-800 dark:text-slate-200">07:00</span> alle <span className="font-mono text-slate-800 dark:text-slate-200">23:00</span> (esclusi festivi).
                      </p>
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 font-semibold text-sky-700 dark:text-sky-300">
                        <span className="w-2.5 h-2.5 rounded-xs bg-sky-500 dark:bg-sky-400" />
                        Fascia F3 — Ore fuori punta
                      </div>
                      <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                        Tutti i giorni dalle <span className="font-mono text-slate-800 dark:text-slate-200">23:00</span> alle{' '}
                        <span className="font-mono text-slate-800 dark:text-slate-200">07:00</span>, più tutte le <strong className="text-slate-900 dark:text-slate-200">Domeniche</strong> e i <strong className="text-slate-900 dark:text-slate-200">festivi nazionali</strong> (24h). Con Edison monoraria F0 paghi lo stesso prezzo in F1/F2/F3, ma il contatore le misura comunque separatamente.
                      </p>
                    </div>
                  </div>
                )}

                <div className="h-56">
                  {loading ? (
                    <div className="h-full w-full bg-slate-200 dark:bg-slate-800/50 rounded-lg animate-pulse" />
                  ) : !activeChart.hasReadings ? (
                    <div className="h-full flex items-center justify-center rounded-lg border border-dashed border-slate-300 dark:border-slate-800 text-xs text-slate-500">
                      Nessun consumo reale registrato per {activeChart.monthName} {selectedYear}.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={activeChart.data}
                        margin={{ top: 10, right: 10, left: 4, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                        <XAxis
                          dataKey="day"
                          tick={{ fontSize: 11, fill: 'var(--chart-tick)' }}
                          axisLine={{ stroke: 'var(--chart-grid)' }}
                          tickLine={false}
                        />
                        <YAxis
                          width={60}
                          tickFormatter={(v) => `${v} kWh`}
                          domain={fixedYAxisMax ? [0, 30] : [0, 'auto']}
                          allowDataOverflow={fixedYAxisMax}
                          tick={{ fontSize: 11, fill: 'var(--chart-tick)' }}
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
                          content={(props) => renderDailyTooltip(props)}
                        />
                        <Bar
                          dataKey="F1"
                          stackId="a"
                          fill="#F43F5E"
                          isAnimationActive={false}
                          className="cursor-pointer"
                          onClick={(_barData, index) => handleChartBarClick(index)}
                        >
                          {activeChart.data.map((entry) => {
                            const dayClimate = climateByDate.get(entry.iso);
                            const hasClimate = Boolean(dayClimate && dayClimate.length > 0);
                            const matches =
                              highlightedComboKeys.length === 0 ||
                              (hasClimate
                                ? highlightedComboKeys.includes(getDayComboKey(dayClimate!))
                                : entry.hasData && highlightedComboKeys.includes('__OFF__'));
                            return (
                              <Cell
                                key={entry.iso}
                                fillOpacity={matches ? 1 : 0.18}
                              />
                            );
                          })}
                        </Bar>
                        <Bar
                          dataKey="F2"
                          stackId="a"
                          fill="#FBBF24"
                          isAnimationActive={false}
                          className="cursor-pointer"
                          onClick={(_barData, index) => handleChartBarClick(index)}
                        >
                          {activeChart.data.map((entry) => {
                            const dayClimate = climateByDate.get(entry.iso);
                            const hasClimate = Boolean(dayClimate && dayClimate.length > 0);
                            const matches =
                              highlightedComboKeys.length === 0 ||
                              (hasClimate
                                ? highlightedComboKeys.includes(getDayComboKey(dayClimate!))
                                : entry.hasData && highlightedComboKeys.includes('__OFF__'));
                            return (
                              <Cell
                                key={entry.iso}
                                fillOpacity={matches ? 1 : 0.18}
                              />
                            );
                          })}
                        </Bar>
                        <Bar
                          dataKey="F3"
                          stackId="a"
                          fill="#38BDF8"
                          radius={[3, 3, 0, 0]}
                          isAnimationActive={false}
                          className="cursor-pointer"
                          onClick={(_barData, index) => handleChartBarClick(index)}
                        >
                          {activeChart.data.map((entry) => {
                            const dayClimate = climateByDate.get(entry.iso);
                            const hasClimate = Boolean(dayClimate && dayClimate.length > 0);
                            const matches =
                              highlightedComboKeys.length === 0 ||
                              (hasClimate
                                ? highlightedComboKeys.includes(getDayComboKey(dayClimate!))
                                : entry.hasData && highlightedComboKeys.includes('__OFF__'));
                            return (
                              <Cell
                                key={entry.iso}
                                fillOpacity={matches ? 1 : 0.18}
                              />
                            );
                          })}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>

                <div className="pt-2 mt-1 border-t border-slate-200 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="text-slate-500 dark:text-slate-400">
                      Media realistica {selectedYear} ({annualRealisticStats.count} g):{' '}
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold tabular-nums">
                        {annualRealisticStats.avg !== null
                          ? `${annualRealisticStats.avg.toFixed(1)} kWh/g`
                          : '—'}
                      </span>
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      Media giornaliera {selectedYear} ({yearReadings.length} g):{' '}
                      <span className="text-sky-600 dark:text-sky-400 font-semibold tabular-nums">
                        {yearReadings.length > 0
                          ? `${(annualTotalKwh / yearReadings.length).toFixed(1)} kWh/g`
                          : '—'}
                      </span>
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-500 font-sans">
                    Clicca una barra per vedere i dettagli del giorno · Usa i tab sopra per cambiare mese
                  </span>
                </div>
              </div>
            );
          })()
        ) : (
        <>
          {/* Mobile Interactive Month Calendar (< md) */}
          <div className="md:hidden space-y-4">
            {/* Month Switcher + Navigation */}
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                aria-label="Mese precedente"
                onClick={() => setSelectedMonth((m) => (m + 11) % 12)}
                className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200 active:scale-95 transition-transform shrink-0"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="text-center min-w-0">
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {MONTHS_IT[selectedMonth]} {selectedYear}
                </div>
                <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 truncate">
                  {(() => {
                    const mt = monthlyTotals[selectedMonth];
                    const offAvg = mt.offCount > 0 ? `${(mt.offKwh / mt.offCount).toFixed(1)}` : '—';
                    const onAvg = mt.onRealCount > 0 ? `${(mt.onRealKwh / mt.onRealCount).toFixed(1)}` : '—';
                    return `OFF ${offAvg} · ON Real. ${onAvg} kWh/g`;
                  })()}
                </div>
              </div>

              <button
                type="button"
                aria-label="Mese successivo"
                onClick={() => setSelectedMonth((m) => (m + 1) % 12)}
                className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200 active:scale-95 transition-transform shrink-0"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Swipeable Month Pills */}
            <div className="-mx-4 px-4 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl min-w-max">
                {MONTHS_SHORT_IT.map((mLabel, mIdx) => {
                  const hasMatch =
                    highlightedComboKeys.length > 0 &&
                    Boolean(
                      annualMonthlyCharts[mIdx]?.data.some((entry) => {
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
                      onClick={() => setSelectedMonth(mIdx)}
                      className={`inline-flex items-center gap-1 min-h-[40px] px-2.5 py-1 text-xs rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                        selectedMonth === mIdx
                          ? 'bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950 font-semibold'
                          : 'text-slate-600 dark:text-slate-400 font-medium'
                      }`}
                    >
                      <span>{mLabel}</span>
                      {hasMatch && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            selectedMonth === mIdx ? 'bg-white dark:bg-slate-950' : 'bg-emerald-500'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 7-Column Italian Month Calendar Grid */}
            {(() => {
              const daysCount = getDaysInMonth(selectedYear, selectedMonth);
              const mm = String(selectedMonth + 1).padStart(2, '0');
              const firstWeekdayMon0 =
                (new Date(Date.UTC(selectedYear, selectedMonth, 1)).getUTCDay() + 6) % 7;

              return (
                <div className="space-y-1.5">
                  <div className="grid grid-cols-7 gap-1.5 text-[11px] font-medium text-slate-400 dark:text-slate-500 text-center">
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
                        dayClimate && dayClimate.length > 0 ? getDayComboKey(dayClimate) : undefined;
                      const comboMeta = dayComboKey ? comboMetaByKey.get(dayComboKey) : undefined;
                      const dayVmcMax = isVmcMaxForDate(iso, vmcDaysMap, dayClimate);
                      const isVmcOnlyOff = !hasClimate && dayVmcMax;
                      const isPicked = selectedDayIso === iso || selectedDayIsos.includes(iso);
                      const hasData = Boolean(r) || hasClimate || dayVmcMax;
                      const matchesHighlightedCombo =
                        highlightedComboKeys.length > 0 &&
                        (hasClimate
                          ? Boolean(dayComboKey && highlightedComboKeys.includes(dayComboKey))
                          : Boolean(r) && highlightedComboKeys.includes('__OFF__'));
                      const dimmedByComboHighlight =
                        highlightedComboKeys.length > 0 && !matchesHighlightedCombo;

                      return (
                        <button
                          key={iso}
                          type="button"
                          data-day-cell="true"
                          onClick={() => {
                            setHighlightedComboKeys([]);
                            setShowInlineForm(false);
                            setEditingLogId(null);
                            setSelectedDayIso(iso);
                            setSelectedDayIsos([iso]);
                          }}
                          className={`relative min-h-[54px] rounded-xl p-1 flex flex-col items-center justify-between text-center transition-all active:scale-95 ${
                            getHeatColor(r?.totalKwh)
                          } ${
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
                                : 'border border-slate-200/70 dark:border-slate-800/70'
                          } ${
                            matchesHighlightedCombo
                              ? 'ring-2 ring-emerald-500 dark:ring-emerald-300 z-10'
                              : isPicked
                                ? 'ring-2 ring-sky-600 dark:ring-white z-10'
                                : ''
                          } ${dimmedByComboHighlight ? 'opacity-25' : hasData ? 'opacity-100' : 'opacity-55'}`}
                        >
                          <span className="text-[10px] font-medium opacity-75 leading-none self-start pl-0.5 tabular-nums">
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
                              className={`absolute -top-1 -right-1 w-4 h-4 rounded-full ring-2 ring-white dark:ring-slate-900 text-[9px] font-sans font-extrabold flex items-center justify-center leading-none ${comboMeta.badgeClass}`}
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

            {/* Compact 12-Month Averages Overview (tap to switch month) */}
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-2">
                Confronto mesi {selectedYear} (tocca un mese)
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {MONTHS_SHORT_IT.map((mLabel, mIdx) => {
                  const mt = monthlyTotals[mIdx];
                  const active = mIdx === selectedMonth;
                  return (
                    <button
                      key={mLabel}
                      type="button"
                      onClick={() => setSelectedMonth(mIdx)}
                      className={`px-2.5 py-2 rounded-xl border text-left transition-colors ${
                        active
                          ? 'bg-sky-50 dark:bg-sky-500/15 border-sky-300 dark:border-sky-500/40'
                          : 'bg-slate-50/70 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="text-[11px] font-semibold text-slate-900 dark:text-slate-100">
                        {mLabel}
                      </div>
                      <div className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        OFF:{' '}
                        <span className="text-slate-800 dark:text-slate-200 font-semibold">
                          {mt.offCount > 0 ? (mt.offKwh / mt.offCount).toFixed(1) : '—'}
                        </span>
                        {' · '}
                        ON:{' '}
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                          {mt.onRealCount > 0 ? (mt.onRealKwh / mt.onRealCount).toFixed(1) : '—'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Desktop 12x31 Matrix (md+) */}
          <div className="hidden md:block overflow-x-auto">
          <div className="min-w-[1250px] space-y-1.5 select-none">
            <div className="grid grid-cols-[44px_repeat(31,minmax(0,1fr))_48px_60px_56px] gap-1 text-[11px] font-mono text-slate-500 text-center pb-1">
              <div className="text-left">Mese</div>
              {Array.from({ length: 31 }, (_, i) => (
                <div key={i}>{i + 1}</div>
              ))}
              <div
                className="text-right pr-1 text-slate-500 dark:text-slate-400 font-semibold"
                title="Media dei soli giorni a impianto spento (OFF)"
              >
                OFF
              </div>
              <div
                className="text-right pr-1 text-emerald-600 dark:text-emerald-400/90 font-semibold"
                title="Media realistica: soli giorni acceso a regime (esclusi 1° giorno e assestamento)"
              >
                ON Real.
              </div>
              <div
                className="text-right pr-1 text-sky-600 dark:text-sky-400/90 font-semibold"
                title="Media totale dei giorni acceso (inclusi 1° giorno e assestamento)"
              >
                ON Tot.
              </div>
            </div>

            {MONTHS_SHORT_IT.map((mLabel, mIdx) => {
              const daysCount = getDaysInMonth(selectedYear, mIdx);
              const mm = String(mIdx + 1).padStart(2, '0');
              const isSelectedMonth = selectedMonth === mIdx;
              const monthTotal = monthlyTotals[mIdx];

              return (
                <div
                  key={mLabel}
                  className="grid grid-cols-[44px_repeat(31,minmax(0,1fr))_48px_60px_56px] gap-1 items-center"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedMonth(mIdx)}
                    className={`text-left text-xs sm:text-sm font-medium px-1.5 py-1.5 rounded transition-colors ${
                      isSelectedMonth
                        ? 'text-sky-700 dark:text-sky-400 bg-sky-50 dark:bg-slate-800'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {mLabel}
                  </button>

                  {Array.from({ length: 31 }, (_, dIdx) => {
                    const dayNum = dIdx + 1;
                    if (dayNum > daysCount) {
                      return <div key={dIdx} className="h-8 sm:h-9" />;
                    }
                    const iso = `${selectedYear}-${mm}-${String(dayNum).padStart(2, '0')}`;
                    const r = readingsByDate.get(iso);
                    const isPicked =
                      selectedDayIsos.length > 0
                        ? selectedDayIsos.includes(iso)
                        : selectedDayIso === iso;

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
                    const isVmcWithClimate = hasClimate && dayVmcMax;
                    const hasData = Boolean(r) || hasClimate || dayVmcMax;
                    const matchesHighlightedCombo =
                      highlightedComboKeys.length > 0 &&
                      (hasClimate
                        ? Boolean(dayComboKey && highlightedComboKeys.includes(dayComboKey))
                        : Boolean(r) && highlightedComboKeys.includes('__OFF__'));
                    const dimmedByComboHighlight =
                      highlightedComboKeys.length > 0 && !matchesHighlightedCombo;
                    const phaseLabel =
                      dayPhase === 'prima_accensione'
                        ? ' · 1° Prima accensione'
                        : dayPhase === 'assestamento'
                          ? ' · 2° Assestamento'
                          : dayPhase === 'a_regime'
                            ? ' · A regime'
                            : '';
                    const slotsCompact =
                      hasClimate && dayClimate
                        ? formatSlotsCompact(getDayEffectiveSlots(dayClimate))
                        : '';

                    return (
                      <button
                        key={dIdx}
                        type="button"
                        aria-disabled={!hasData}
                        data-day-cell={hasData ? 'true' : undefined}
                        title={
                          r
                            ? `${formatReadingDate(iso)}: ${r.totalKwh.toFixed(2)} kWh (€ ${r.estimatedCostEur.toFixed(2)})${hasClimate ? ` · ${climateMode === 'riscaldamento' ? 'Riscaldamento ON' : 'Raffrescamento ON'} (${slotsCompact})${comboMeta ? ` [Combo ${comboMeta.code}]` : ''}${dayVmcMax ? ' · VMC Max' : ''}${phaseLabel}` : isVmcOnlyOff ? ' · Impianto OFF ma VMC accesa al massimo' : ' · Impianto Spento (OFF)'}`
                            : hasClimate
                              ? `${formatReadingDate(iso)}: ${climateMode === 'riscaldamento' ? 'Riscaldamento ON' : 'Raffrescamento ON'} (${slotsCompact})${dayVmcMax ? ' · VMC Max' : ''}`
                              : dayVmcMax
                                ? `${formatReadingDate(iso)}: VMC al massimo`
                                : `${formatReadingDate(iso)}: nessun dato`
                        }
                        onMouseDown={(e) => {
                          if (!hasData || e.button !== 0) return;
                          setHighlightedComboKeys([]);
                          setSelectedMonth(mIdx);
                          setShowInlineForm(false);
                          setEditingLogId(null);
                          if (e.ctrlKey || e.metaKey) {
                            e.preventDefault();
                            setDragAnchorIso(null);
                            setSelectedDayIsos((prev) => {
                              const base =
                                prev.length > 0
                                  ? prev
                                  : selectedDayIso
                                    ? [selectedDayIso]
                                    : [];
                              const next = base.includes(iso)
                                ? base.filter((d) => d !== iso)
                                : [...base, iso].sort();
                              setSelectedDayIso(
                                next.includes(iso)
                                  ? iso
                                  : next[next.length - 1] ?? null
                              );
                              return next;
                            });
                            return;
                          }
                          if (e.shiftKey && selectedDayIso) {
                            e.preventDefault();
                            setDragAnchorIso(null);
                            const range = getIsoRange(selectedDayIso, iso);
                            setSelectedDayIsos(range);
                            setSelectedDayIso(iso);
                            return;
                          }
                          setDragAnchorIso(iso);
                          setSelectedDayIso(iso);
                          setSelectedDayIsos([iso]);
                        }}
                        onMouseEnter={() => {
                          if (!dragAnchorIso || !hasData) return;
                          setSelectedDayIsos(getIsoRange(dragAnchorIso, iso));
                        }}
                        className={`relative h-8 sm:h-9 rounded text-[10px] xl:text-[11px] leading-none tracking-tight font-mono tabular-nums flex items-center justify-center transition-all ${
                          hasData
                            ? hasClimate || matchesHighlightedCombo
                              ? 'hover:scale-105 cursor-pointer font-bold opacity-100'
                              : 'hover:scale-105 cursor-pointer font-medium opacity-70 hover:opacity-100'
                            : 'cursor-default opacity-45'
                        } ${dimmedByComboHighlight ? '!opacity-25' : ''} ${getHeatColor(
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
                                  ? 'border-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.45)]'
                                  : 'border-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.45)]'
                              }`
                            : isVmcOnlyOff
                              ? 'border-2 border-dashed border-fuchsia-400/80 shadow-[0_0_8px_rgba(232,121,249,0.28)]'
                              : 'border border-transparent'
                        } ${
                          matchesHighlightedCombo
                            ? 'ring-2 ring-emerald-500 dark:ring-emerald-300 ring-offset-1 ring-offset-white dark:ring-offset-slate-900 scale-105 z-10'
                            : isPicked
                              ? 'ring-2 ring-sky-600 dark:ring-white ring-offset-1 ring-offset-white dark:ring-offset-slate-900 z-10'
                              : ''
                        }`}
                      >
                        {r ? r.totalKwh.toFixed(1) : '·'}
                        {hasClimate && comboMeta && (
                          <span
                            className={`absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full ring-2 ring-white dark:ring-slate-900 text-[8px] font-sans font-extrabold flex items-center justify-center leading-none ${comboMeta.badgeClass}`}
                          >
                            {comboMeta.code}
                          </span>
                        )}
                        {isVmcOnlyOff && (
                          <span
                            className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-fuchsia-500 dark:bg-fuchsia-400 ring-2 ring-white dark:ring-slate-900"
                            title="VMC accesa al massimo"
                          />
                        )}
                        {isVmcWithClimate && (
                          <span
                            className="absolute -bottom-1 -right-1 w-2.5 h-2.5 rounded-full bg-fuchsia-500 dark:bg-fuchsia-400 ring-2 ring-white dark:ring-slate-900"
                            title="VMC accesa al massimo"
                          />
                        )}
                        {hasClimate && dayPhase === 'prima_accensione' && (
                          <span className="absolute bottom-0.5 inset-x-1 h-[2.5px] rounded-full bg-rose-500 dark:bg-rose-400" />
                        )}
                        {hasClimate && dayPhase === 'assestamento' && (
                          <span className="absolute bottom-0.5 inset-x-1 h-[2.5px] rounded-full bg-amber-500 dark:bg-amber-300" />
                        )}
                      </button>
                    );
                  })}

                  <div
                    className="text-right pr-1 font-mono text-xs tabular-nums whitespace-nowrap"
                    title={
                      monthTotal.offCount > 0
                        ? `Media da spento su ${monthTotal.offCount} giorni (${(monthTotal.offKwh / monthTotal.offCount).toFixed(2)} kWh/g)`
                        : 'Nessun giorno da spento in questo mese'
                    }
                  >
                    {monthTotal.offCount > 0 ? (
                      <span className="text-slate-700 dark:text-slate-300 font-semibold">
                        {(monthTotal.offKwh / monthTotal.offCount).toFixed(1)}
                      </span>
                    ) : (
                      <span className="text-slate-400 dark:text-slate-600">—</span>
                    )}
                  </div>

                  <div
                    className="text-right pr-1 font-mono text-xs tabular-nums whitespace-nowrap"
                    title={
                      monthTotal.onRealCount > 0
                        ? `Media acceso a regime su ${monthTotal.onRealCount} giorni (${(monthTotal.onRealKwh / monthTotal.onRealCount).toFixed(2)} kWh/g)`
                        : 'Nessun giorno acceso a regime in questo mese'
                    }
                  >
                    {monthTotal.onRealCount > 0 ? (
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                        {(monthTotal.onRealKwh / monthTotal.onRealCount).toFixed(1)}
                      </span>
                    ) : (
                      <span className="text-slate-400 dark:text-slate-600">—</span>
                    )}
                  </div>

                  <div
                    className="text-right pr-1 font-mono text-xs tabular-nums whitespace-nowrap"
                    title={
                      monthTotal.transientCount > 0 && monthTotal.onTotCount > 0
                        ? `Media acceso totale su ${monthTotal.onTotCount} giorni, inclusi ${monthTotal.transientCount} g di accensione/assestamento (${(monthTotal.onTotKwh / monthTotal.onTotCount).toFixed(2)} kWh/g)`
                        : 'Nessun giorno di accensione o assestamento in questo mese'
                    }
                  >
                    {monthTotal.transientCount > 0 && monthTotal.onTotCount > 0 ? (
                      <span className="text-sky-700 dark:text-sky-300 font-semibold">
                        {(monthTotal.onTotKwh / monthTotal.onTotCount).toFixed(1)}
                      </span>
                    ) : (
                      <span className="text-slate-400 dark:text-slate-600">—</span>
                    )}
                  </div>
                </div>
              );
            })}

            <div className="pt-2 mt-1 border-t border-slate-200 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
              <div className="flex flex-wrap items-center gap-4">
                <span className="text-slate-500 dark:text-slate-400">
                  Media realistica {selectedYear} ({annualRealisticStats.count} g):{' '}
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold tabular-nums">
                    {annualRealisticStats.avg !== null
                      ? `${annualRealisticStats.avg.toFixed(1)} kWh/g`
                      : '—'}
                  </span>
                </span>
                <span className="text-slate-500 dark:text-slate-400">
                  Media giornaliera {selectedYear} ({yearReadings.length} g):{' '}
                  <span className="text-sky-600 dark:text-sky-400 font-semibold tabular-nums">
                    {yearReadings.length > 0
                      ? `${(annualTotalKwh / yearReadings.length).toFixed(1)} kWh/g`
                      : '—'}
                  </span>
                </span>
              </div>
              <span className="text-[11px] text-slate-500 font-sans">
                La media realistica esclude 1° giorno e assestamento
              </span>
            </div>
          </div>
        </div>
        </>
        )}
        {selectedDayIso && (
          <div
            ref={selectedDayBackdropRef}
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setSelectedDayIso(null);
                setSelectedDayIsos([]);
                setShowInlineForm(false);
                setEditingLogId(null);
              }
            }}
            className="fixed inset-0 z-40 flex items-end justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-sm max-md:pt-[max(0.75rem,calc(env(safe-area-inset-top)+0.5rem))] md:static md:inset-auto md:z-auto md:block md:bg-transparent md:dark:bg-transparent md:backdrop-blur-none"
          >
          <div
            ref={selectedDayPanelRef}
            data-day-sheet="true"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-h-[min(88dvh,100%)] overflow-y-auto bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700 rounded-t-3xl p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] md:pb-0 shadow-2xl space-y-3 text-xs md:max-h-none md:overflow-visible md:bg-transparent md:dark:bg-transparent md:border-t md:border-slate-200 md:dark:border-slate-800 md:rounded-none md:p-0 md:pt-3 md:shadow-none"
          >
            {/* Mobile Sheet Handle + Close Button */}
            <div className="md:hidden space-y-2 pb-2 border-b border-slate-200 dark:border-slate-800">
              <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto" />
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Dettaglio del {formatReadingDate(selectedDayIso)}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDayIso(null);
                    setSelectedDayIsos([]);
                    setShowInlineForm(false);
                    setEditingLogId(null);
                  }}
                  aria-label="Chiudi dettaglio giorno"
                  className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2 text-slate-700 dark:text-slate-300">
                {selectedDayIsos.length > 1 ? (
                  <>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {selectedDayIsos.length} giorni selezionati
                    </span>
                    <span className="font-mono text-slate-500 dark:text-slate-400">
                      ({formatReadingDate(selectedDayIsos[0])} →{' '}
                      {formatReadingDate(selectedDayIsos[selectedDayIsos.length - 1])})
                    </span>
                    {copiedSession && !readOnly && (
                      <button
                        type="button"
                        onClick={() => void pasteSessionToDays(selectedDayIsos)}
                        className="min-h-[40px] md:min-h-0 inline-flex items-center gap-1 px-3 py-1.5 md:px-2 md:py-0.5 rounded-lg md:rounded bg-emerald-500/15 dark:bg-emerald-500/20 border border-emerald-500/35 dark:border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/25 font-medium transition-colors"
                      >
                        Incolla su {selectedDayIsos.length} giorni (Ctrl+V)
                      </button>
                    )}
                    {!readOnly && onToggleVmcDays && (
                      <>
                        <button
                          type="button"
                          disabled={togglingVmc}
                          onClick={() => void handleToggleVmcForDates(selectedDayIsos, true)}
                          className="min-h-[40px] md:min-h-0 inline-flex items-center gap-1 px-3 py-1.5 md:px-2 md:py-0.5 rounded-lg md:rounded bg-fuchsia-500/15 dark:bg-fuchsia-500/20 border border-fuchsia-500/35 dark:border-fuchsia-400/40 text-fuchsia-700 dark:text-fuchsia-200 hover:bg-fuchsia-500/25 font-medium transition-colors disabled:opacity-50"
                        >
                          <Wind className="w-3 h-3" />
                          VMC Max ON ({selectedDayIsos.length}g)
                        </button>
                        <button
                          type="button"
                          disabled={togglingVmc}
                          onClick={() => void handleToggleVmcForDates(selectedDayIsos, false)}
                          className="min-h-[40px] md:min-h-0 inline-flex items-center gap-1 px-3 py-1.5 md:px-2 md:py-0.5 rounded-lg md:rounded bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 font-medium transition-colors disabled:opacity-50"
                        >
                          VMC Max OFF
                        </button>
                      </>
                    )}
                  </>
                ) : (
                  <>
                    <span>
                      Giorno selezionato:{' '}
                      <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                        {formatReadingDate(selectedDayIso)}
                      </span>
                    </span>
                    {isVmcMaxForDate(
                      selectedDayIso,
                      vmcDaysMap,
                      climateByDate.get(selectedDayIso)
                    ) && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-fuchsia-500/15 dark:bg-fuchsia-500/20 border border-fuchsia-500/40 dark:border-fuchsia-400/50 text-fuchsia-700 dark:text-fuchsia-200 text-[11px] font-semibold">
                        <Wind className="w-3 h-3" />
                        VMC al massimo
                      </span>
                    )}
                    {!readOnly && onToggleVmcDays && (() => {
                      const activeVmc = isVmcMaxForDate(
                        selectedDayIso,
                        vmcDaysMap,
                        climateByDate.get(selectedDayIso)
                      );
                      return (
                        <button
                          type="button"
                          disabled={togglingVmc}
                          onClick={() =>
                            void handleToggleVmcForDates([selectedDayIso], !activeVmc)
                          }
                          className={`min-h-[40px] md:min-h-0 inline-flex items-center gap-1 px-3 py-1.5 md:px-2 md:py-0.5 rounded-lg md:rounded border text-[11px] font-medium transition-colors disabled:opacity-50 ${
                            activeVmc
                              ? 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
                              : 'bg-fuchsia-500/10 dark:bg-fuchsia-500/15 border-fuchsia-500/35 dark:border-fuchsia-400/40 text-fuchsia-700 dark:text-fuchsia-200 hover:bg-fuchsia-500/20'
                          }`}
                        >
                          <Wind className="w-3 h-3" />
                          {activeVmc ? 'Disattiva VMC Max' : 'Imposta VMC al massimo'}
                        </button>
                      );
                    })()}
                  </>
                )}
              </div>
              {activeDayReading ? (
                <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                  <span>F1: {activeDayReading.f1Kwh.toFixed(2)} kWh</span>
                  <span>F2: {activeDayReading.f2Kwh.toFixed(2)} kWh</span>
                  <span>F3: {activeDayReading.f3Kwh.toFixed(2)} kWh</span>
                  <span className="text-sky-600 dark:text-sky-400 font-semibold">
                    Totale: {activeDayReading.totalKwh.toFixed(2)} kWh
                  </span>
                  <span>Picco: {activeDayReading.peakKw.toFixed(1)} kW</span>
                  <span className="text-emerald-600 dark:text-emerald-400">
                    € {activeDayReading.estimatedCostEur.toFixed(2)}
                  </span>
                </div>
              ) : (
                <span className="text-slate-500">
                  Nessuna lettura reale presente per questa data.
                </span>
              )}
            </div>

            {(() => {
              const allDayInline = isAllDaySlots(inlineTimeSlots);
              const absenceOnlyInline = isAbsenceOnlySlots(inlineTimeSlots);
              const presenceHoursInline = getTotalSlotsDurationHours(inlineTimeSlots);
              const absenceHoursInline = getAbsenceDurationHours(inlineTimeSlots);
              const inlineFormElement = (
                <form
                  onSubmit={handleSaveInlineClimate}
                  className="bg-slate-50 dark:bg-slate-950/90 border border-slate-200 dark:border-slate-700/80 rounded-lg p-3.5 space-y-3"
                >
                  {isInlinePresenceMode && (
                    <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-[11px] text-emerald-800 dark:text-emerald-200">
                      <span className="font-semibold">
                        Logica Presenza / Assenza attiva (dal 14/12/2026)
                      </span>
                      <span>
                        In fascia oraria vale Presenza; nelle altre ore Assenza continua
                      </span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-end gap-3">
                    <div className="space-y-1">
                      <label className="block text-[11px] text-slate-600 dark:text-slate-400">
                        Modalità
                      </label>
                      <div className="inline-flex rounded-xl md:rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-0.5">
                        <button
                          type="button"
                          onClick={() => handleSelectInlineMode('riscaldamento')}
                          className={`min-h-[42px] md:min-h-0 inline-flex items-center gap-1 px-3 py-1.5 md:px-2.5 text-xs font-medium rounded-lg md:rounded-md transition-colors ${
                            inlineMode === 'riscaldamento'
                              ? 'bg-amber-500 text-slate-950 dark:bg-amber-400 dark:text-slate-950 font-semibold'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                          }`}
                        >
                          <Flame className="w-3.5 h-3.5" />
                          Riscaldamento
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSelectInlineMode('raffrescamento')}
                          className={`min-h-[42px] md:min-h-0 inline-flex items-center gap-1 px-3 py-1.5 md:px-2.5 text-xs font-medium rounded-lg md:rounded-md transition-colors ${
                            inlineMode === 'raffrescamento'
                              ? 'bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                          }`}
                        >
                          <Snowflake className="w-3.5 h-3.5" />
                          Raffrescamento
                        </button>
                      </div>
                    </div>

                    {!isInlinePresenceMode && (
                      <div className="space-y-1">
                        <label className="block text-[11px] text-slate-600 dark:text-slate-400">
                          Temp. (°C)
                        </label>
                        <select
                          value={inlineTargetTemp}
                          onChange={(e) => setInlineTargetTemp(e.target.value)}
                          className="w-32 h-11 md:h-9 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-xl px-3 py-1.5 text-base md:text-xs font-mono text-slate-900 dark:text-slate-100 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-sky-500"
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
                      </div>
                    )}

                    <div className="space-y-1">
                      <label className="block text-[11px] text-slate-600 dark:text-slate-400">
                        VMC (Ricambio Aria)
                      </label>
                      <button
                        type="button"
                        onClick={() => setInlineVmcMax((v) => !v)}
                        className={`h-11 md:h-9 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl md:rounded-lg border transition-colors ${
                          inlineVmcMax
                            ? 'bg-fuchsia-500/15 dark:bg-fuchsia-500/20 border-fuchsia-500 dark:border-fuchsia-400 text-fuchsia-700 dark:text-fuchsia-200'
                            : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                      >
                        <Wind className="w-3.5 h-3.5" />
                        {inlineVmcMax ? 'VMC al massimo: SÌ' : 'VMC normale'}
                      </button>
                    </div>

                    <div className="flex-1 min-w-[160px] space-y-1">
                      <label className="block text-[11px] text-slate-600 dark:text-slate-400">
                        Note (opzionale)
                      </label>
                      <input
                        type="text"
                        value={inlineNotes}
                        onChange={(e) => setInlineNotes(e.target.value)}
                        placeholder="Es. prima accensione, ospiti..."
                        className="w-full h-11 md:h-9 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-xl px-3 py-1.5 text-base md:text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
                      />
                    </div>
                  </div>

                  {/* Multi-slot fasce orarie */}
                  <div className="space-y-2 bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-[11px] text-slate-600 dark:text-slate-400">
                        {isInlinePresenceMode ? (
                          <span>
                            <strong className="text-slate-800 dark:text-slate-200">
                              Fascia Oraria Presenza
                            </strong>
                            {absenceOnlyInline
                              ? ' · Modalità Assenza attiva 24h su 24'
                              : allDayInline
                                ? ' · Modalità Presenza attiva 24h su 24'
                                : ` · Presenza ${formatDurationCompact(presenceHoursInline)} · Assenza ${formatDurationCompact(absenceHoursInline)}`}
                          </span>
                        ) : (
                          "Fasce Orarie (aggiungi più fasce se l'impianto è stato acceso in momenti diversi, es. 09:00–12:00 e 15:00–20:00)"
                        )}
                      </label>
                      <div className="flex flex-wrap items-center gap-2">
                        {isInlinePresenceMode && (
                          <button
                            type="button"
                            onClick={() => {
                              if (absenceOnlyInline) {
                                setInlineTimeSlots(DEFAULT_PRESENCE_SLOTS.map((s) => ({ ...s })));
                              } else {
                                setInlineTimeSlots([{ startTime: 'ASSENZA', endTime: '24H' }]);
                              }
                            }}
                            className={`min-h-[38px] md:min-h-0 px-2.5 py-1.5 md:px-2 md:py-0.5 text-xs md:text-[10px] rounded-lg md:rounded border font-medium transition-colors ${
                              absenceOnlyInline
                                ? 'bg-slate-800 dark:bg-slate-200 border-slate-800 dark:border-slate-200 text-white dark:text-slate-950'
                                : 'bg-slate-100 dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                            }`}
                          >
                            {absenceOnlyInline ? '✓ Solo Assenza 24h' : 'Solo Assenza 24h'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            if (allDayInline) {
                              setInlineTimeSlots(
                                isInlinePresenceMode
                                  ? DEFAULT_PRESENCE_SLOTS.map((s) => ({ ...s }))
                                  : [{ startTime: '09:00', endTime: '20:00' }]
                              );
                            } else {
                              setInlineTimeSlots([{ startTime: '00:00', endTime: '24:00' }]);
                            }
                          }}
                          className={`min-h-[38px] md:min-h-0 px-2.5 py-1.5 md:px-2 md:py-0.5 text-xs md:text-[10px] rounded-lg md:rounded border font-medium transition-colors ${
                            allDayInline
                              ? 'bg-sky-500/15 dark:bg-sky-500/20 border-sky-500 dark:border-sky-400 text-sky-700 dark:text-sky-300'
                              : 'bg-slate-100 dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                          }`}
                        >
                          {allDayInline
                            ? isInlinePresenceMode
                              ? '✓ Presenza 24h'
                              : '✓ Tutto il giorno (24h)'
                            : isInlinePresenceMode
                              ? 'Presenza 24h'
                              : 'Tutto il giorno (24h)'}
                        </button>
                        {!allDayInline && !absenceOnlyInline && inlineTimeSlots.length < 6 && (
                          <button
                            type="button"
                            onClick={addInlineExtraSlot}
                            className="min-h-[38px] md:min-h-0 inline-flex items-center gap-1 px-2.5 py-1.5 md:px-2 md:py-0.5 text-xs md:text-[10px] rounded-lg md:rounded border bg-sky-500/10 dark:bg-sky-500/15 border-sky-500/35 dark:border-sky-400/40 text-sky-700 dark:text-sky-300 hover:bg-sky-500/20 dark:hover:bg-sky-500/25 font-medium"
                          >
                            <Plus className="w-3 h-3" />
                            Aggiungi fascia
                          </button>
                        )}
                      </div>
                    </div>

                    {absenceOnlyInline && isInlinePresenceMode ? (
                      <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800/70 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200">
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        <span>Modalità Assenza attiva 24h su 24 (nessuna fascia Presenza)</span>
                      </div>
                    ) : allDayInline ? (
                      <div className="flex items-center gap-2 bg-sky-500/10 border border-sky-500/30 rounded-lg px-3 py-1.5 text-xs font-medium text-sky-700 dark:text-sky-300">
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {isInlinePresenceMode
                            ? 'Modalità Presenza attiva 24h su 24'
                            : 'Acceso tutto il giorno (24h)'}
                        </span>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        {inlineTimeSlots.map((slot, idx) => (
                          <div
                            key={idx}
                            className="inline-flex items-center gap-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1"
                          >
                            <span className="text-[10px] font-mono text-slate-500">
                              #{idx + 1}
                            </span>
                            <input
                              type="time"
                              value={slot.startTime}
                              onChange={(e) =>
                                updateInlineSlot(idx, { startTime: e.target.value })
                              }
                              required
                              className="h-11 md:h-8 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg px-2 py-1 text-base md:text-xs font-mono text-slate-900 dark:text-slate-100 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-sky-500"
                            />
                            <span className="text-slate-500">→</span>
                            <input
                              type="time"
                              value={slot.endTime}
                              onChange={(e) =>
                                updateInlineSlot(idx, { endTime: e.target.value })
                              }
                              required
                              className="h-11 md:h-8 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg px-2 py-1 text-base md:text-xs font-mono text-slate-900 dark:text-slate-100 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-sky-500"
                            />
                            {inlineTimeSlots.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeInlineSlot(idx)}
                                aria-label={`Rimuovi fascia ${idx + 1}`}
                                className="min-w-[40px] min-h-[40px] md:min-w-0 md:min-h-0 inline-flex items-center justify-center p-0.5 rounded-lg md:rounded text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {isInlinePresenceMode ? (
                    <div className="space-y-3 pt-1">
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
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setShowInlineForm(false);
                            setEditingLogId(null);
                          }}
                          className="min-h-[44px] md:min-h-0 px-4 py-2 md:px-3 md:py-1.5 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 rounded-xl md:rounded-lg"
                        >
                          Annulla
                        </button>
                        <button
                          type="submit"
                          disabled={inlineSaving || inlineRooms.length === 0}
                          className="min-h-[44px] md:min-h-0 px-4 py-2 md:px-3.5 md:py-1.5 text-xs font-semibold text-white dark:text-slate-950 bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-400 dark:hover:bg-emerald-300 disabled:opacity-50 rounded-xl md:rounded-lg transition-colors"
                        >
                          {inlineSaving
                            ? 'Salvataggio...'
                            : editingLogId
                              ? 'Aggiorna programma'
                              : 'Salva programma'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 mr-1">
                          Stanze:
                        </span>
                        {HOME_ROOMS.map((room) => {
                          const active = inlineRooms.includes(room.id);
                          return (
                            <button
                              key={room.id}
                              type="button"
                              onClick={() => toggleInlineRoom(room.id)}
                              className={`min-h-[40px] md:min-h-0 px-3 py-1.5 md:px-2.5 md:py-1 text-xs rounded-lg md:rounded-md border transition-colors ${
                                active
                                  ? inlineMode === 'riscaldamento'
                                    ? 'bg-amber-500/15 dark:bg-amber-500/20 border-amber-500 dark:border-amber-400 text-amber-800 dark:text-amber-200 font-medium'
                                    : 'bg-sky-500/15 dark:bg-sky-500/20 border-sky-500 dark:border-sky-400 text-sky-700 dark:text-sky-200 font-medium'
                                  : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                              }`}
                            >
                              {room.label}
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          onClick={() =>
                            setInlineRooms(
                              inlineRooms.length === HOME_ROOMS.length
                                ? []
                                : HOME_ROOMS.map((r) => r.id)
                            )
                          }
                          className="min-h-[40px] md:min-h-0 px-2.5 py-1.5 md:px-2 md:py-1 text-[11px] text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 underline"
                        >
                          {inlineRooms.length === HOME_ROOMS.length
                            ? 'Nessuna'
                            : 'Tutte'}
                        </button>
                      </div>

                      <div className="flex items-center gap-2 w-full sm:w-auto">
                        <button
                          type="button"
                          onClick={() => {
                            setShowInlineForm(false);
                            setEditingLogId(null);
                          }}
                          className="flex-1 sm:flex-initial min-h-[44px] md:min-h-0 px-4 py-2 md:px-3 md:py-1.5 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 rounded-xl md:rounded-lg"
                        >
                          Annulla
                        </button>
                        <button
                          type="submit"
                          disabled={inlineSaving || inlineRooms.length === 0}
                          className="flex-1 sm:flex-initial min-h-[44px] md:min-h-0 px-4 py-2 md:px-3.5 md:py-1.5 text-xs font-semibold text-white dark:text-slate-950 bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-400 dark:hover:bg-emerald-300 disabled:opacity-50 rounded-xl md:rounded-lg transition-colors"
                        >
                          {inlineSaving
                            ? 'Salvataggio...'
                            : editingLogId
                              ? 'Aggiorna accensione'
                              : 'Salva accensione'}
                        </button>
                      </div>
                    </div>
                  )}
                </form>
              );

              return (
                <>
                  {(climateByDate.get(selectedDayIso) || []).length > 0 ? (
                    <div className="space-y-2">
                      {(climateByDate.get(selectedDayIso) || []).map((log) => {
                        const slots = getSessionTimeSlots(log);
                        const isPA = isPresenceScheduleSession(log);
                        const isAbsOnly = isAbsenceOnlySlots(slots);
                        const durationStr = formatDurationCompact(
                          getTotalSlotsDurationHours(slots)
                        );
                        const absDurationStr = formatDurationCompact(
                          getAbsenceDurationHours(slots)
                        );
                        const rowVmcMax = isVmcMaxForDate(
                          selectedDayIso,
                          vmcDaysMap,
                          [log]
                        );
                        return showInlineForm && editingLogId === log.id ? (
                          <div key={log.id}>{inlineFormElement}</div>
                        ) : (
                          <div
                            key={log.id}
                            className="flex flex-wrap items-center justify-between gap-2.5 bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs"
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              {log.mode === 'riscaldamento' ? (
                                <span className="inline-flex items-center gap-1 font-medium text-amber-700 dark:text-amber-400">
                                  <Flame className="w-3.5 h-3.5" />
                                  Riscaldamento
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 font-medium text-sky-600 dark:text-sky-400">
                                  <Snowflake className="w-3.5 h-3.5" />
                                  Raffrescamento
                                </span>
                              )}
                              {isPA && (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-500/12 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold">
                                  Presenza / Assenza
                                </span>
                              )}
                              {isAbsOnly ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-medium">
                                  <Clock className="w-3 h-3" />
                                  Solo Assenza · 24h
                                </span>
                              ) : isAllDaySlots(slots) ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/10 dark:bg-sky-500/15 border border-sky-500/25 dark:border-sky-500/30 text-sky-700 dark:text-sky-300 text-[11px] font-medium">
                                  <Clock className="w-3 h-3" />
                                  {isPA ? 'Presenza · 24h' : 'Tutto il giorno · 24h'}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 font-mono text-slate-800 dark:text-slate-200">
                                  <span>
                                    {isPA
                                      ? `Presenza ${formatSlotsSummary(slots)}`
                                      : formatSlotsSummary(slots)}
                                  </span>
                                  {durationStr && (
                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                                      {isPA
                                        ? `${durationStr} pres. / ${absDurationStr} ass.`
                                        : durationStr}
                                    </span>
                                  )}
                                </span>
                              )}
                              {!isPA && (
                                <>
                                  <span className="text-slate-400 dark:text-slate-600">·</span>
                                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                                    {formatTargetTemp(log.targetTemp)}
                                  </span>
                                </>
                              )}
                              {rowVmcMax && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-fuchsia-500/15 dark:bg-fuchsia-500/20 border border-fuchsia-500/40 dark:border-fuchsia-400/50 text-fuchsia-700 dark:text-fuchsia-200 text-[10px] font-semibold">
                                  <Wind className="w-3 h-3" />
                                  VMC Max
                                </span>
                              )}
                              <span className="text-slate-400 dark:text-slate-600">·</span>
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
                                <span className="text-slate-700 dark:text-slate-300">
                                  {log.rooms.map((r) => ROOM_LABELS[r] || r).join(', ')}
                                </span>
                              )}
                              {phaseByDate.get(selectedDayIso) && (
                                <>
                                  <span className="text-slate-400 dark:text-slate-600">·</span>
                                  <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                                    {phaseByDate.get(selectedDayIso) === 'prima_accensione'
                                      ? '1° giorno (Prima accensione)'
                                      : phaseByDate.get(selectedDayIso) === 'assestamento'
                                        ? '2° giorno (Assestamento)'
                                        : '3°+ giorno (A regime affidabile)'}
                                  </span>
                                </>
                              )}
                            </div>
                            {!readOnly && (
                            <div className="flex items-center gap-1.5 shrink-0">
                              {copiedSession && (
                                <button
                                  type="button"
                                  onClick={() => void pasteSessionToDay(selectedDayIso)}
                                  title="Incolla combinazione copiata sostituendo quella di oggi (Ctrl+V)"
                                  className="min-h-[40px] md:min-h-0 inline-flex items-center gap-1 px-2.5 py-1.5 md:px-2 md:py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15 rounded-lg md:rounded transition-colors"
                                >
                                  <ClipboardPaste className="w-3 h-3" />
                                  Incolla ({formatReadingDate(copiedSession.sourceDate)})
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => copySessionFromLog(log)}
                                title="Copia combinazione (Ctrl+C)"
                                className="min-h-[40px] md:min-h-0 inline-flex items-center gap-1 px-2.5 py-1.5 md:px-2 md:py-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-lg md:rounded transition-colors"
                              >
                                <Copy className="w-3 h-3" />
                                Copia
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditInlineForm(log)}
                                className="min-h-[40px] md:min-h-0 inline-flex items-center gap-1 px-2.5 py-1.5 md:px-2 md:py-1 text-xs font-medium text-sky-600 dark:text-sky-400 hover:text-sky-700 dark:hover:text-sky-300 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-lg md:rounded transition-colors"
                              >
                                <Pencil className="w-3 h-3" />
                                Modifica
                              </button>
                              <button
                                type="button"
                                onClick={() => setPendingDeleteLog(log)}
                                className="min-h-[40px] md:min-h-0 inline-flex items-center gap-1 px-2.5 py-1.5 md:px-2 md:py-1 text-xs font-medium text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-lg md:rounded transition-colors"
                              >
                                <Trash2 className="w-3 h-3" />
                                Elimina
                              </button>
                            </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    !showInlineForm && (
                      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-600 dark:text-slate-400">
                        <div className="space-y-0.5">
                          <span>
                            Nessuna accensione NeaSmart registrata per il{' '}
                            {formatReadingDate(selectedDayIso)} (impianto climatizzazione spento).
                          </span>
                          {isVmcMaxForDate(selectedDayIso, vmcDaysMap) && (
                            <div className="flex items-center gap-1.5 text-[11px] text-fuchsia-700 dark:text-fuchsia-300 font-medium">
                              <Wind className="w-3.5 h-3.5 shrink-0" />
                              Climatizzazione spenta ma Ventilazione Meccanica (VMC) impostata al massimo su questa giornata.
                            </div>
                          )}
                        </div>
                        {!readOnly && (
                        <div className="flex items-center gap-3">
                          {copiedSession && (
                            <button
                              type="button"
                              onClick={() => void pasteSessionToDay(selectedDayIso)}
                              title="Incolla combinazione copiata (Ctrl+V)"
                              className="min-h-[40px] md:min-h-0 inline-flex items-center gap-1 px-2.5 py-1.5 md:px-0 md:py-0 rounded-lg md:rounded-none text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 font-medium whitespace-nowrap"
                            >
                              <ClipboardPaste className="w-3.5 h-3.5" />
                              Incolla ({formatReadingDate(copiedSession.sourceDate)})
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openNewInlineForm(selectedDayIso)}
                            className="min-h-[40px] md:min-h-0 inline-flex items-center gap-1 px-2.5 py-1.5 md:px-0 md:py-0 rounded-lg md:rounded-none text-sky-600 dark:text-sky-400 hover:text-sky-700 dark:hover:text-sky-300 font-medium whitespace-nowrap"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Registra accensione NeaSmart
                          </button>
                        </div>
                        )}
                      </div>
                    )
                  )}

                  {clipboardNotice && (
                    <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3 py-1.5">
                      {clipboardNotice}
                    </div>
                  )}

                  {!readOnly && showInlineForm && !editingLogId && inlineFormElement}
                </>
              );
            })()}
          </div>
          </div>
        )}
        </div>
        )}
              </section>
            </div>
          );
        }

        if (energySecId === 'classifica' && isClassificaVisible) {
          return (
            <div key="classifica" ref={getEnergySectionRef('classifica')} className={`${ZOOM_CLASS_MAP[zoomStep]} ${reorderEnergyCls}`}>
              {/* Classifica Combinazioni Migliori (Media Realistica a regime) */}
              <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs dark:shadow-none">
                <div
                  {...getEnergyHeaderHoldProps('classifica', visibleEnergySections)}
                  onClick={() => {
                    if (energySuppressClickRef.current) return;
                    if (activeTab !== 'classifica') toggleSection('classifica');
                  }}
                  className={`px-4 sm:px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 transition-colors select-none ${
                    activeTab !== 'classifica' ? 'cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/30' : ''
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    {Boolean(energyDragState) && (
                      <GripVertical className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                    {activeTab !== 'classifica' && (
                      showClassificaContent ? (
                        <ChevronDown className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                      )
                    )}
                    <Trophy className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Classifica Combinazioni Migliori {selectedYear}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                <span className="md:hidden">Tocca una scheda per evidenziarne i giorni sul calendario.</span>
                <span className="hidden md:inline">Clicca, trascina col mouse o usa Ctrl/Cmd+clic su una o più righe per evidenziarne i giorni sulla Mappa Annuale (e viceversa).</span>
              </p>
            </div>
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-1 text-xs"
          >
            <button
              type="button"
              onClick={() => setRankingFilter('all')}
              className={`min-h-[38px] md:min-h-[30px] px-3 py-1 rounded-lg font-medium transition-colors whitespace-nowrap ${
                rankingFilter === 'all'
                  ? 'bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950 font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Tutte
            </button>
            <button
              type="button"
              onClick={() => setRankingFilter('riscaldamento')}
              className={`inline-flex items-center gap-1 min-h-[38px] md:min-h-[30px] px-3 py-1 rounded-lg font-medium transition-colors whitespace-nowrap ${
                rankingFilter === 'riscaldamento'
                  ? 'bg-orange-600 text-white dark:bg-orange-500/25 dark:text-orange-200 font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              Risc.
            </button>
            <button
              type="button"
              onClick={() => setRankingFilter('raffrescamento')}
              className={`inline-flex items-center gap-1 min-h-[38px] md:min-h-[30px] px-3 py-1 rounded-lg font-medium transition-colors whitespace-nowrap ${
                rankingFilter === 'raffrescamento'
                  ? 'bg-cyan-600 text-white dark:bg-cyan-500/25 dark:text-cyan-200 font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Snowflake className="w-3.5 h-3.5" />
              Raffr.
            </button>
          </div>
        </div>

        {showClassificaContent && (
        <>
        {/* Mobile Ranking Cards (< md) */}
        <div className="md:hidden divide-y divide-slate-200 dark:divide-slate-800">
          {offDaySummary.allCount > 0 && (
            <button
              type="button"
              onClick={() =>
                setHighlightedComboKeys((prev) =>
                  prev.includes('__OFF__') ? prev.filter((k) => k !== '__OFF__') : ['__OFF__']
                )
              }
              className={`w-full text-left p-4 space-y-1.5 transition-colors ${
                effectiveHighlightedComboKeys.includes('__OFF__')
                  ? 'bg-sky-50 dark:bg-sky-500/15'
                  : 'bg-slate-50/70 dark:bg-slate-950/50'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                  <Power className="w-4 h-4 text-slate-500 shrink-0" />
                  <span>OFF · Impianto Spento</span>
                </div>
                <div className="text-right font-mono tabular-nums shrink-0">
                  <span className="text-sm font-bold text-emerald-700 dark:text-emerald-300">
                    {offDaySummary.cleanAvgKwh !== null
                      ? `${offDaySummary.cleanAvgKwh.toFixed(2)} kWh/g`
                      : '—'}
                  </span>
                </div>
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400">
                Base casa (ACS + elettrodomestici) · {offDaySummary.cleanCount}g puliti
                {offDaySummary.vmcCount > 0 &&
                  ` · +${offDaySummary.vmcCount}g VMC Max (${offDaySummary.vmcAvgKwh!.toFixed(1)} kWh/g)`}
              </div>
            </button>
          )}

          {sortedCombinationRanking.length === 0 ? (
            <div className="py-8 px-4 text-center text-xs text-slate-500">
              Nessuna combinazione con consumi reali disponibili per il {selectedYear}.
            </div>
          ) : (
            sortedCombinationRanking.map((combo) => {
              const isBest = combo.rank === 1;
              const bestMetric =
                combinationRanking[0].realisticAvgKwh ?? combinationRanking[0].avgKwh;
              const currentMetric = combo.realisticAvgKwh ?? combo.avgKwh;
              const diffKwh = currentMetric - bestMetric;
              const isRowHighlighted = effectiveHighlightedComboKeys.includes(combo.key);
              const durationLabel = formatDurationCompact(getTotalSlotsDurationHours(combo.slots));
              const meta = comboMetaByKey.get(combo.key);

              return (
                <button
                  key={combo.key}
                  type="button"
                  onClick={() =>
                    setHighlightedComboKeys((prev) =>
                      prev.includes(combo.key) ? prev.filter((k) => k !== combo.key) : [combo.key]
                    )
                  }
                  className={`w-full text-left p-4 space-y-2 transition-colors ${
                    isRowHighlighted
                      ? 'bg-sky-50 dark:bg-sky-500/15'
                      : isBest
                        ? 'bg-emerald-50/40 dark:bg-emerald-500/5'
                        : ''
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
                        className={`text-xs font-semibold ${
                          isBest
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {isBest ? '#1 Migliore' : `#${combo.rank}`}
                      </span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                        ·
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-medium ${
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
                        {combo.mode === 'riscaldamento' ? 'Riscaldamento' : 'Raffrescamento'}
                      </span>
                    </div>

                    <div className="text-right font-mono tabular-nums shrink-0">
                      {combo.realisticAvgKwh !== null ? (
                        <div>
                          <span
                            className={`text-sm font-bold ${
                              isBest
                                ? 'text-emerald-700 dark:text-emerald-300'
                                : 'text-sky-600 dark:text-sky-400'
                            }`}
                          >
                            {combo.realisticAvgKwh.toFixed(2)} kWh/g
                          </span>
                          {!isBest && diffKwh > 0.05 && (
                            <div className="text-[10px] text-rose-600 dark:text-rose-400">
                              +{diffKwh.toFixed(1)} kWh vs #1
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs font-sans text-amber-700 dark:text-amber-300">
                          Solo avvio ({combo.avgKwh.toFixed(1)} kWh/g)
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                    <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      {combo.isPresenceSchedule
                        ? `Pres./Ass. (~${combo.targetTemp.toFixed(1)}°)`
                        : formatTargetTemp(combo.targetTemp)}
                    </span>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                      ·
                    </span>
                    <span className="font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                      {isAbsenceOnlySlots(combo.slots)
                        ? 'Solo Assenza (24h)'
                        : combo.isAllDay
                          ? combo.isPresenceSchedule
                            ? 'Presenza 24h'
                            : 'Tutto il giorno (24h)'
                          : `${combo.isPresenceSchedule ? 'Pres. ' : ''}${formatSlotsSummary(combo.slots)}${durationLabel ? ` (${durationLabel}${combo.isPresenceSchedule ? ` / ${formatDurationCompact(getAbsenceDurationHours(combo.slots))} ass.` : ''})` : ''}`}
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
                      <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {combo.monthsList.join(', ')} ({combo.daysCount}g
                        {combo.realisticDaysCount > 0 ? `, ${combo.realisticDaysCount} a regime` : ''})
                      </div>
                    </div>
                  ) : (
                    <div className="text-xs text-slate-600 dark:text-slate-400">
                      <span>{combo.rooms.map((r) => ROOM_LABELS[r] || r).join(', ')}</span>
                      <span aria-hidden="true" className="mx-1.5 text-slate-300 dark:text-slate-600">
                        ·
                      </span>
                      <span className="font-mono tabular-nums">
                        {combo.monthsList.join(', ')} ({combo.daysCount}g
                        {combo.realisticDaysCount > 0 ? `, ${combo.realisticDaysCount} a regime` : ''})
                      </span>
                    </div>
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Desktop Classifica Table (md+) */}
        <div className="hidden md:block overflow-x-auto">
          <table className={`w-full text-left border-collapse ${rowDragAnchorKey ? 'select-none' : ''}`}>
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <SortableTh
                  sortKey="rank"
                  currentSort={comboSort}
                  onSort={(k) => setComboSort((prev) => toggleSort(prev, k, 'asc'))}
                  className="py-2.5 px-4"
                >
                  #
                </SortableTh>
                <SortableTh
                  sortKey="mode"
                  currentSort={comboSort}
                  onSort={(k) => setComboSort((prev) => toggleSort(prev, k, 'asc'))}
                  className="py-2.5 px-4"
                >
                  Modalità
                </SortableTh>
                <SortableTh
                  sortKey="time"
                  currentSort={comboSort}
                  onSort={(k) => setComboSort((prev) => toggleSort(prev, k, 'asc'))}
                  className="py-2.5 px-4"
                >
                  Fascia Oraria
                </SortableTh>
                <SortableTh
                  sortKey="targetTemp"
                  currentSort={comboSort}
                  onSort={(k) => setComboSort((prev) => toggleSort(prev, k, 'asc'))}
                  align="right"
                  className="py-2.5 px-4 text-right"
                >
                  Temp.
                </SortableTh>
                <SortableTh
                  sortKey="rooms"
                  currentSort={comboSort}
                  onSort={(k) => setComboSort((prev) => toggleSort(prev, k, 'asc'))}
                  className="py-2.5 px-4"
                >
                  Stanze
                </SortableTh>
                <SortableTh
                  sortKey="period"
                  currentSort={comboSort}
                  onSort={(k) => setComboSort((prev) => toggleSort(prev, k, 'desc'))}
                  className="py-2.5 px-4"
                >
                  Periodo
                </SortableTh>
                <SortableTh
                  sortKey="realisticAvgKwh"
                  currentSort={comboSort}
                  onSort={(k) => setComboSort((prev) => toggleSort(prev, k, 'asc'))}
                  align="right"
                  className="py-2.5 px-4 text-right text-emerald-600 dark:text-emerald-400"
                >
                  Media Realistica
                </SortableTh>
                <SortableTh
                  sortKey="avgKwh"
                  currentSort={comboSort}
                  onSort={(k) => setComboSort((prev) => toggleSort(prev, k, 'asc'))}
                  align="right"
                  className="py-2.5 px-4 text-right text-slate-500 dark:text-slate-400"
                  title="Media non affidabile: include 1° giorno di accensione e assestamento (oppure anomalie VMC)"
                >
                  <span className="inline-flex flex-col items-end leading-tight">
                    <span>Media con accensione</span>
                    <span className="text-[9px] font-normal text-amber-700 dark:text-amber-400/80">
                      non affidabile · incl. avvio
                    </span>
                  </span>
                </SortableTh>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70 text-xs">
              {/* Riga speciale consumo da SPENTO (OFF) prima del 1° posto */}
              {offDaySummary.allCount > 0 && (
                <tr
                  data-combo-row="true"
                  onMouseDown={(e) => handleComboRowMouseDown('__OFF__', e)}
                  onMouseEnter={() => handleComboRowMouseEnter('__OFF__')}
                  onClick={handleComboRowClick}
                  className={`cursor-pointer transition-colors border-b-2 border-slate-200 dark:border-slate-800 select-none ${
                    effectiveHighlightedComboKeys.includes('__OFF__')
                      ? 'bg-sky-50 dark:bg-slate-800/90 ring-2 ring-inset ring-emerald-500/70 dark:ring-emerald-400/70'
                      : 'bg-slate-50 dark:bg-slate-950/60 hover:bg-slate-100 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-mono font-bold text-[11px]">
                      <Power className="w-3 h-3 text-slate-500 dark:text-slate-400" />
                      OFF · Spento
                    </span>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap text-slate-700 dark:text-slate-300 font-medium">
                    Impianto Spento
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 text-[11px]">
                      Base casa (ACS + elettrodomestici)
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-slate-400 dark:text-slate-500">—</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                    <div>Nessuna zona attiva</div>
                    {offDaySummary.vmcCount > 0 && (
                      <div
                        className="inline-flex items-center gap-1 text-[11px] text-fuchsia-700 dark:text-fuchsia-300 mt-0.5 cursor-help"
                        title="VMC = Ventilazione Meccanica Controllata (ricambio d'aria continuo con recupero di calore). Se lasciata alla velocità massima consuma molto di più anche a clima spento."
                      >
                        <Wind className="w-3 h-3 shrink-0" />
                        VMC al massimo ({offDaySummary.vmcCount}g):{' '}
                        <span className="font-mono font-semibold">
                          {offDaySummary.vmcAvgKwh!.toFixed(2)} kWh/g
                        </span>
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                    <span className="font-mono text-slate-800 dark:text-slate-300">
                      {offDaySummary.cleanCount}g
                    </span>{' '}
                    puliti
                    {offDaySummary.vmcCount > 0 && (
                      <span className="text-fuchsia-700 dark:text-fuchsia-300 ml-1">
                        (+{offDaySummary.vmcCount}g VMC max)
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                    {offDaySummary.cleanAvgKwh !== null ? (
                      <>
                        <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                          {offDaySummary.cleanAvgKwh.toFixed(2)} kWh/g
                        </span>
                        <span className="text-slate-500 ml-1.5">
                          (€ {offDaySummary.cleanAvgCostEur!.toFixed(2)})
                        </span>
                      </>
                    ) : (
                      <span className="text-slate-500">—</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap text-slate-600 dark:text-slate-400">
                    {offDaySummary.vmcCount > 0 && offDaySummary.allAvgKwh !== null ? (
                      <span title="Media includendo i giorni con VMC al massimo">
                        {offDaySummary.allAvgKwh.toFixed(2)} kWh/g
                        <span className="block text-[10px] font-sans text-fuchsia-700 dark:text-fuchsia-300/80">
                          incl. {offDaySummary.vmcCount}g VMC max
                        </span>
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-400 dark:text-slate-600 font-sans">Coincide</span>
                    )}
                  </td>
                </tr>
              )}

              {sortedCombinationRanking.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-6 px-4 text-center text-slate-500">
                    Nessuna combinazione con consumi reali disponibili per il {selectedYear}. Registra le accensioni NeaSmart sui giorni della mappa per confrontarle.
                  </td>
                </tr>
              ) : (
                sortedCombinationRanking.map((combo) => {
                  const isBest = combo.rank === 1;
                  const bestMetric =
                    combinationRanking[0].realisticAvgKwh ??
                    combinationRanking[0].avgKwh;
                  const currentMetric = combo.realisticAvgKwh ?? combo.avgKwh;
                  const diffKwh = currentMetric - bestMetric;
                  const isRowHighlighted = effectiveHighlightedComboKeys.includes(combo.key);
                  const durationLabel = formatDurationCompact(
                    getTotalSlotsDurationHours(combo.slots)
                  );
                  const averagesMatch =
                    combo.realisticAvgKwh !== null &&
                    Math.abs(combo.realisticAvgKwh - combo.avgKwh) < 0.005;

                  return (
                    <tr
                      key={combo.key}
                      data-combo-row="true"
                      onMouseDown={(e) => handleComboRowMouseDown(combo.key, e)}
                      onMouseEnter={() => handleComboRowMouseEnter(combo.key)}
                      onClick={handleComboRowClick}
                      className={`cursor-pointer transition-colors select-none ${
                        isRowHighlighted
                          ? 'bg-sky-500/10 dark:bg-sky-500/15 ring-2 ring-inset ring-emerald-500/75 dark:ring-emerald-400/75'
                          : isBest
                            ? 'bg-emerald-500/5 dark:bg-emerald-500/10 hover:bg-emerald-500/10 dark:hover:bg-emerald-500/15'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {comboMetaByKey.get(combo.key) && (
                            <span
                              className={`w-5 h-5 rounded-full text-[10px] font-extrabold flex items-center justify-center shrink-0 ${
                                comboMetaByKey.get(combo.key)!.badgeClass
                              }`}
                            >
                              {comboMetaByKey.get(combo.key)!.code}
                            </span>
                          )}
                          {isBest ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 dark:bg-emerald-500/20 border border-emerald-500/35 dark:border-emerald-400/40 text-emerald-700 dark:text-emerald-300 font-mono font-bold text-[11px]">
                              <Trophy className="w-3 h-3" />
                              #1 Migliore
                            </span>
                          ) : (
                            <span className="font-mono text-slate-500 dark:text-slate-400 font-semibold">
                              #{combo.rank}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {combo.mode === 'riscaldamento' ? (
                          <span className="inline-flex items-center gap-1 text-orange-700 dark:text-amber-400 font-medium">
                            <Flame className="w-3.5 h-3.5" />
                            Riscaldamento
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-cyan-700 dark:text-cyan-400 font-medium">
                            <Snowflake className="w-3.5 h-3.5" />
                            Raffrescamento
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {isAbsenceOnlySlots(combo.slots) ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-200/80 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-medium text-[11px]">
                            <Clock className="w-3 h-3 shrink-0" />
                            Solo Assenza · 24h
                          </span>
                        ) : combo.isAllDay ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-sky-500/10 dark:bg-sky-500/15 border border-sky-500/25 dark:border-sky-500/30 text-sky-700 dark:text-sky-300 font-medium text-[11px]">
                            <Clock className="w-3 h-3 shrink-0" />
                            {combo.isPresenceSchedule ? 'Presenza · 24h' : 'Tutto il giorno · 24h'}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-slate-100 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 font-mono text-[11px] tabular-nums">
                            <Clock className="w-3 h-3 text-slate-400 dark:text-slate-500 shrink-0" />
                            <span>
                              {combo.isPresenceSchedule
                                ? `Pres. ${formatSlotsSummary(combo.slots)}`
                                : formatSlotsSummary(combo.slots)}
                            </span>
                            {durationLabel && (
                              <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-[10px]">
                                {combo.isPresenceSchedule
                                  ? `${durationLabel} / ${formatDurationCompact(getAbsenceDurationHours(combo.slots))} ass.`
                                  : durationLabel}
                              </span>
                            )}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
                        {combo.isPresenceSchedule ? (
                          <div>
                            <div>~{combo.targetTemp.toFixed(1)} °C</div>
                            <div className="text-[10px] font-sans font-normal text-emerald-700 dark:text-emerald-300">
                              Pres./Ass. (media 24h)
                            </div>
                          </div>
                        ) : (
                          formatTargetTemp(combo.targetTemp)
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300">
                        {combo.isPresenceSchedule ? (
                          <RoomTempGroupsSummary
                            mode={combo.mode}
                            rooms={combo.rooms}
                            presenceRoomTemps={combo.presenceRoomTemps}
                            absenceRoomTemps={combo.absenceRoomTemps}
                            fallbackTemp={combo.targetTemp}
                            compact
                          />
                        ) : (
                          combo.rooms.map((r) => ROOM_LABELS[r] || r).join(', ')
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {combo.monthsList.join(', ')} ·{' '}
                        <span className="font-mono text-slate-800 dark:text-slate-300">
                          {combo.daysCount}g
                        </span>
                        {combo.realisticDaysCount > 0 && (
                          <span className="text-emerald-600 dark:text-emerald-400/80 ml-1">
                            ({combo.realisticDaysCount} a regime)
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        {combo.realisticAvgKwh !== null ? (
                          <>
                            <span
                              className={`font-semibold ${
                                isBest ? 'text-emerald-700 dark:text-emerald-300' : 'text-sky-600 dark:text-sky-400'
                              }`}
                            >
                              {combo.realisticAvgKwh.toFixed(2)} kWh/g
                            </span>
                            <span className="text-slate-500 ml-1.5">
                              (€ {combo.realisticAvgCostEur!.toFixed(2)})
                            </span>
                            {!isBest && diffKwh > 0.05 && (
                              <span className="ml-2 text-[11px] text-rose-600 dark:text-rose-400/90">
                                +{diffKwh.toFixed(1)} kWh
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="text-[11px] text-amber-700 dark:text-amber-300/80 font-sans">
                            Solo avvio/assest.
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap text-slate-500 dark:text-slate-400">
                        {averagesMatch ? (
                          <span className="text-[11px] text-slate-400 dark:text-slate-600 font-sans">
                            Coincide
                          </span>
                        ) : (
                          <span
                            title="Include i picchi di accensione/assestamento: dato non affidabile a lungo termine"
                            className="text-amber-700 dark:text-amber-300/75"
                          >
                            {combo.avgKwh.toFixed(2)} kWh/g
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        </>
        )}
              </section>
            </div>
          );
        }

        if (energySecId === 'accensioni' && isAccensioniVisible) {
          return (
            <section
              key="accensioni"
              ref={getEnergySectionRef('accensioni')}
              className={`bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs dark:shadow-none ${reorderEnergyCls}`}
            >
              <div
                {...getEnergyHeaderHoldProps('accensioni', visibleEnergySections)}
                onClick={() => {
                  if (energySuppressClickRef.current) return;
                  if (activeTab !== 'accensioni') toggleSection('accensioni');
                }}
                className={`px-4 sm:px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 transition-colors select-none ${
                  activeTab !== 'accensioni' ? 'cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/30' : ''
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {Boolean(energyDragState) && (
                    <GripVertical className="w-4 h-4 text-slate-400 shrink-0" />
                  )}
                  {activeTab !== 'accensioni' && (
                    showAccensioniContent ? (
                      <ChevronDown className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                    )
                  )}
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Accensioni NeaSmart {selectedYear}
                    </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Riepilogo giorni accesi, fascia oraria, temperatura, stanze e fase termica a confronto con i kWh reali.
              </p>
            </div>
          </div>
          {!readOnly && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onNavigate('domotica');
            }}
            className="min-h-[40px] md:min-h-[34px] px-3.5 py-1.5 text-xs font-semibold text-white dark:text-slate-950 bg-sky-600 hover:bg-sky-700 dark:bg-sky-400 dark:hover:bg-sky-300 rounded-xl transition-colors whitespace-nowrap"
          >
            + Nuova accensione
          </button>
          )}
        </div>

        {showAccensioniContent && (
        <>
        {/* Mobile Accensioni Cards (< md) */}
        <div className="md:hidden divide-y divide-slate-200 dark:divide-slate-800">
          {sortedYearClimateLogs.length === 0 ? (
            <div className="py-8 px-4 text-center text-xs text-slate-500">
              Nessuna accensione NeaSmart registrata nel {selectedYear}.
            </div>
          ) : (
            sortedYearClimateLogs.map((log) => {
              const dayReading = readingsByDate.get(log.date);
              const phase = phaseByDate.get(log.date);
              const slots = getSessionTimeSlots(log);
              const isPA = isPresenceScheduleSession(log);
              const rowVmcMax = isVmcMaxForDate(log.date, vmcDaysMap, [log]);
              return (
                <div
                  key={log.id}
                  onClick={() => setSelectedDayIso(log.date)}
                  className="p-4 space-y-2 cursor-pointer active:bg-slate-50 dark:active:bg-slate-800/40"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                        {formatReadingDate(log.date)}
                      </span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                        ·
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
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
                        <span className="font-semibold text-sky-600 dark:text-sky-400">
                          {dayReading.totalKwh.toFixed(2)} kWh
                          <span className="text-slate-500 font-normal">
                            {' '}· € {dayReading.estimatedCostEur.toFixed(2)}
                          </span>
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                    <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      {isPA ? `Pres./Ass. (~${log.targetTemp.toFixed(1)}°)` : formatTargetTemp(log.targetTemp)}
                    </span>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                      ·
                    </span>
                    <span className="font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                      {isAbsenceOnlySlots(slots)
                        ? 'Solo Assenza (24h)'
                        : isAllDaySlots(slots)
                          ? isPA
                            ? 'Presenza (24h)'
                            : 'Tutto il giorno (24h)'
                          : `${isPA ? 'Pres. ' : ''}${formatSlotsSummary(slots)}`}
                    </span>
                    {rowVmcMax && (
                      <>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                          ·
                        </span>
                        <span className="inline-flex items-center gap-0.5 text-fuchsia-700 dark:text-fuchsia-300 font-semibold">
                          <Wind className="w-3 h-3" />
                          VMC Max
                        </span>
                      </>
                    )}
                    {phase && (
                      <>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                          ·
                        </span>
                        <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                          {phase === 'prima_accensione'
                            ? 'Prima accensione'
                            : phase === 'assestamento'
                              ? 'Assestamento'
                              : 'A regime'}
                        </span>
                      </>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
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
                      <span className="truncate">
                        {log.rooms.map((r) => ROOM_LABELS[r] || r).join(', ')}
                      </span>
                    )}
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPendingDeleteLog(log);
                        }}
                        aria-label="Elimina accensione"
                        className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Accensioni Table (md+) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <SortableTh
                  sortKey="date"
                  currentSort={logSort}
                  onSort={(k) => setLogSort((prev) => toggleSort(prev, k, 'desc'))}
                  className="py-2.5 px-4"
                >
                  Data
                </SortableTh>
                <SortableTh
                  sortKey="mode"
                  currentSort={logSort}
                  onSort={(k) => setLogSort((prev) => toggleSort(prev, k, 'asc'))}
                  className="py-2.5 px-4"
                >
                  Modalità
                </SortableTh>
                <SortableTh
                  sortKey="time"
                  currentSort={logSort}
                  onSort={(k) => setLogSort((prev) => toggleSort(prev, k, 'asc'))}
                  className="py-2.5 px-4"
                >
                  Fascia Oraria
                </SortableTh>
                <SortableTh
                  sortKey="targetTemp"
                  currentSort={logSort}
                  onSort={(k) => setLogSort((prev) => toggleSort(prev, k, 'asc'))}
                  align="right"
                  className="py-2.5 px-4 text-right"
                >
                  Temp.
                </SortableTh>
                <SortableTh
                  sortKey="rooms"
                  currentSort={logSort}
                  onSort={(k) => setLogSort((prev) => toggleSort(prev, k, 'asc'))}
                  className="py-2.5 px-4"
                >
                  Stanze
                </SortableTh>
                <SortableTh
                  sortKey="phase"
                  currentSort={logSort}
                  onSort={(k) => setLogSort((prev) => toggleSort(prev, k, 'asc'))}
                  className="py-2.5 px-4"
                >
                  Fase
                </SortableTh>
                <SortableTh
                  sortKey="totalKwh"
                  currentSort={logSort}
                  onSort={(k) => setLogSort((prev) => toggleSort(prev, k, 'desc'))}
                  align="right"
                  className="py-2.5 px-4 text-right"
                >
                  Consumo Reale
                </SortableTh>
                <th className="py-2.5 px-4 text-right">Azioni</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70 text-xs">
              {sortedYearClimateLogs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-6 px-4 text-center text-slate-500">
                    Nessuna accensione NeaSmart registrata nel {selectedYear}.
                  </td>
                </tr>
              ) : (
                sortedYearClimateLogs.map((log) => {
                    const dayReading = readingsByDate.get(log.date);
                    const phase = phaseByDate.get(log.date);
                    const slots = getSessionTimeSlots(log);
                    const isPA = isPresenceScheduleSession(log);
                    const rowVmcMax = isVmcMaxForDate(log.date, vmcDaysMap, [log]);
                    return (
                      <tr
                        key={log.id}
                        onClick={() => setSelectedDayIso(log.date)}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                      >
                        <td className="py-2.5 px-4 font-mono text-slate-800 dark:text-slate-200 tabular-nums whitespace-nowrap">
                          {formatReadingDate(log.date)}
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          {log.mode === 'riscaldamento' ? (
                            <span className="inline-flex items-center gap-1 text-orange-700 dark:text-amber-400">
                              <Flame className="w-3.5 h-3.5" />
                              Riscaldamento
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400">
                              <Snowflake className="w-3.5 h-3.5" />
                              Raffrescamento
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {isAbsenceOnlySlots(slots) ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-medium">
                                Solo Assenza · 24h
                              </span>
                            ) : isAllDaySlots(slots) ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/10 dark:bg-sky-500/15 border border-sky-500/25 dark:border-sky-500/30 text-sky-700 dark:text-sky-300 text-[11px] font-medium">
                                {isPA ? 'Presenza · 24h' : 'Tutto il giorno · 24h'}
                              </span>
                            ) : (
                              <span className="font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                                {isPA ? `Pres. ${formatSlotsSummary(slots)}` : formatSlotsSummary(slots)}
                              </span>
                            )}
                            {rowVmcMax && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-fuchsia-500/15 dark:bg-fuchsia-500/20 border border-fuchsia-500/40 dark:border-fuchsia-400/50 text-fuchsia-700 dark:text-fuchsia-200 text-[10px] font-semibold">
                                <Wind className="w-2.5 h-2.5" />
                                VMC Max
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
                          {isPA ? (
                            <div>
                              <div>~{log.targetTemp.toFixed(1)} °C</div>
                              <div className="text-[10px] font-sans font-normal text-emerald-700 dark:text-emerald-300">
                                Pres./Ass.
                              </div>
                            </div>
                          ) : (
                            formatTargetTemp(log.targetTemp)
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300">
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
                            log.rooms.map((r) => ROOM_LABELS[r] || r).join(', ')
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                          {phase === 'prima_accensione'
                            ? 'Prima accensione'
                            : phase === 'assestamento'
                              ? 'Assestamento'
                              : phase === 'a_regime'
                                ? 'A regime'
                                : '—'}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                          {dayReading ? (
                            <span className="text-sky-600 dark:text-sky-400 font-semibold">
                              {dayReading.totalKwh.toFixed(2)} kWh
                              <span className="text-slate-500 font-normal">
                                {' '}
                                (€ {dayReading.estimatedCostEur.toFixed(2)})
                              </span>
                            </span>
                          ) : (
                            <span className="text-slate-500">—</span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          {!readOnly && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPendingDeleteLog(log);
                            }}
                            aria-label="Elimina accensione"
                            className="p-1 text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
              )}
            </tbody>
          </table>
        </div>
        </>
        )}
            </section>
          );
        }

        if (energySecId === 'dettaglio' && isDettaglioVisible) {
          return (
            <section
              key="dettaglio"
              ref={getEnergySectionRef('dettaglio')}
              className={`bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs dark:shadow-none ${reorderEnergyCls}`}
            >
              <div
                {...getEnergyHeaderHoldProps('dettaglio', visibleEnergySections)}
                onClick={() => {
                  if (energySuppressClickRef.current) return;
                  if (activeTab !== 'dettaglio') toggleSection('dettaglioMensile');
                }}
                className={`px-4 sm:px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 transition-colors select-none ${
                  activeTab !== 'dettaglio' ? 'cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/30' : ''
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {Boolean(energyDragState) && (
                    <GripVertical className="w-4 h-4 text-slate-400 shrink-0" />
                  )}
                  {activeTab !== 'dettaglio' && (
                    showDettaglioContent ? (
                      <ChevronDown className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                    )
                  )}
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Dettaglio Mensile — {MONTHS_IT[selectedMonth]} {selectedYear}
                  </h3>
                </div>
          <div className="text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300">
            <span className="text-sky-600 dark:text-sky-400 font-semibold">
              {monthStats.totalKwh.toFixed(2)} kWh
            </span>{' '}
            · € {monthStats.totalCost.toFixed(2)}
          </div>
        </div>

        {showDettaglioContent && (
        <>
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="-mx-4 px-4 sm:mx-0 sm:px-0 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="inline-flex items-center gap-1 min-w-max">
              {MONTHS_SHORT_IT.map((mLabel, idx) => (
                <button
                  key={mLabel}
                  type="button"
                  onClick={() => setSelectedMonth(idx)}
                  className={`min-h-[42px] md:min-h-[32px] px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    selectedMonth === idx
                      ? 'bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950 font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {mLabel}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-[11px]">
              <button
                type="button"
                onClick={() => setFixedYAxisMax(false)}
                className={`min-h-[40px] md:min-h-[28px] px-2.5 py-1 rounded-lg font-medium transition-colors whitespace-nowrap ${
                  !fixedYAxisMax
                    ? 'bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                Scala Y: Variabile
              </button>
              <button
                type="button"
                onClick={() => setFixedYAxisMax(true)}
                className={`min-h-[40px] md:min-h-[28px] px-2.5 py-1 rounded-lg font-medium transition-colors whitespace-nowrap ${
                  fixedYAxisMax
                    ? 'bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                Scala Y: 30 kWh
              </button>
            </div>
            {fixedYAxisMax && monthMaxDayKwh > 30 && (
              <span className="text-[11px] text-amber-700 dark:text-amber-300 font-mono tabular-nums">
                (picco reale {monthMaxDayKwh.toFixed(1)} kWh &gt; 30)
              </span>
            )}
            <button
              type="button"
              onClick={() => setShowFasciaInfo((v) => !v)}
              className={`inline-flex items-center gap-1.5 min-h-[40px] md:min-h-[30px] px-3 py-1 text-[11px] font-medium rounded-xl border transition-colors whitespace-nowrap ${
                showFasciaInfo
                  ? 'bg-sky-500/15 border-sky-500/40 text-sky-700 dark:text-sky-300'
                  : 'bg-slate-100 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Info className="w-3.5 h-3.5" />
              F1, F2, F3
            </button>
          </div>
        </div>

        <div className="p-5 border-b border-slate-200 dark:border-slate-800 space-y-3">
          {/* Legenda colori F1 / F2 / F3 allineata alla barra */}
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5 text-slate-800 dark:text-slate-200">
                <span className="w-3 h-3 rounded-xs bg-rose-500 shrink-0" />
                <strong className="text-rose-700 dark:text-rose-300">F1</strong>
                <span className="text-slate-500 dark:text-slate-400">Ore di punta (lun–ven 8–19)</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-800 dark:text-slate-200">
                <span className="w-3 h-3 rounded-xs bg-amber-500 dark:bg-amber-400 shrink-0" />
                <strong className="text-amber-700 dark:text-amber-300">F2</strong>
                <span className="text-slate-500 dark:text-slate-400">Intermedia (sera/sabato)</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-800 dark:text-slate-200">
                <span className="w-3 h-3 rounded-xs bg-sky-500 dark:bg-sky-400 shrink-0" />
                <strong className="text-sky-700 dark:text-sky-300">F3</strong>
                <span className="text-slate-500 dark:text-slate-400">Fuori punta (notte, dom e festivi)</span>
              </span>
            </div>
            <span className="text-[11px] text-slate-500">
              Asse Y in <span className="font-mono text-slate-700 dark:text-slate-300">kWh</span> · Barra dal basso: F1 → F2 → F3
            </span>
          </div>

          {showFasciaInfo && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 text-xs">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-rose-700 dark:text-rose-300">
                  <span className="w-2.5 h-2.5 rounded-xs bg-rose-500" />
                  Fascia F1 — Ore di punta
                </div>
                <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                  Lunedì–Venerdì dalle <span className="font-mono text-slate-800 dark:text-slate-200">08:00</span> alle{' '}
                  <span className="font-mono text-slate-800 dark:text-slate-200">19:00</span> (esclusi i festivi nazionali). Storicamente è la fascia più costosa nelle tariffe multiorarie.
                </p>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-amber-700 dark:text-amber-300">
                  <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 dark:bg-amber-400" />
                  Fascia F2 — Ore intermedie
                </div>
                <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                  Lunedì–Venerdì <span className="font-mono text-slate-800 dark:text-slate-200">07:00–08:00</span> e{' '}
                  <span className="font-mono text-slate-800 dark:text-slate-200">19:00–23:00</span>, più il Sabato dalle{' '}
                  <span className="font-mono text-slate-800 dark:text-slate-200">07:00</span> alle <span className="font-mono text-slate-800 dark:text-slate-200">23:00</span> (esclusi festivi).
                </p>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-sky-700 dark:text-sky-300">
                  <span className="w-2.5 h-2.5 rounded-xs bg-sky-500 dark:bg-sky-400" />
                  Fascia F3 — Ore fuori punta
                </div>
                <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                  Tutti i giorni dalle <span className="font-mono text-slate-800 dark:text-slate-200">23:00</span> alle{' '}
                  <span className="font-mono text-slate-800 dark:text-slate-200">07:00</span>, più tutte le <strong className="text-slate-900 dark:text-slate-200">Domeniche</strong> e i <strong className="text-slate-900 dark:text-slate-200">festivi nazionali</strong> (24h). Con Edison monoraria F0 paghi lo stesso prezzo in F1/F2/F3, ma il contatore le misura comunque separatamente.
                </p>
              </div>
            </div>
          )}

          <div className="h-56">
            {loading ? (
              <div className="h-full w-full bg-slate-200 dark:bg-slate-800/50 rounded-lg animate-pulse" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyChartData} margin={{ top: 10, right: 10, left: 4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                  <XAxis
                    dataKey="day"
                    tick={{ fontSize: 11, fill: 'var(--chart-tick)' }}
                    axisLine={{ stroke: 'var(--chart-grid)' }}
                    tickLine={false}
                  />
                  <YAxis
                    width={60}
                    tickFormatter={(v) => `${v} kWh`}
                    domain={fixedYAxisMax ? [0, 30] : [0, 'auto']}
                    allowDataOverflow={fixedYAxisMax}
                    tick={{ fontSize: 11, fill: 'var(--chart-tick)' }}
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
                    content={({ active, payload }) => {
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
                      return (
                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs shadow-xl space-y-1 min-w-[205px]">
                          <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-1">
                            <span className="font-semibold text-slate-900 dark:text-slate-100">
                              {formatReadingDate(row.iso)}
                            </span>
                            {dayLogs.length > 0 && (
                              <span
                                className={`text-[10px] font-medium ${
                                  dayLogs[0].mode === 'riscaldamento'
                                    ? 'text-orange-700 dark:text-amber-300'
                                    : 'text-cyan-700 dark:text-cyan-300'
                                }`}
                              >
                                {dayLogs[0].mode === 'riscaldamento' ? 'Riscald.' : 'Raffresc.'}
                              </span>
                            )}
                          </div>
                          {/* Ordine dall'alto verso il basso identico alla barra: F3 -> F2 -> F1 */}
                          <div className="flex items-center justify-between gap-4 font-mono tabular-nums">
                            <span className="inline-flex items-center gap-1.5 text-sky-700 dark:text-sky-300">
                              <span className="w-2 h-2 rounded-xs bg-sky-500 dark:bg-sky-400" />
                              F3 (Fuori punta)
                            </span>
                            <span className="text-slate-900 dark:text-slate-100">{row.F3.toFixed(2)} kWh</span>
                          </div>
                          <div className="flex items-center justify-between gap-4 font-mono tabular-nums">
                            <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-300">
                              <span className="w-2 h-2 rounded-xs bg-amber-500 dark:bg-amber-400" />
                              F2 (Intermedia)
                            </span>
                            <span className="text-slate-900 dark:text-slate-100">{row.F2.toFixed(2)} kWh</span>
                          </div>
                          <div className="flex items-center justify-between gap-4 font-mono tabular-nums">
                            <span className="inline-flex items-center gap-1.5 text-rose-700 dark:text-rose-300">
                              <span className="w-2 h-2 rounded-xs bg-rose-500" />
                              F1 (Punta)
                            </span>
                            <span className="text-slate-900 dark:text-slate-100">{row.F1.toFixed(2)} kWh</span>
                          </div>
                          <div className="flex items-center justify-between gap-4 font-mono tabular-nums pt-1 border-t border-slate-200 dark:border-slate-800 font-semibold">
                            <span className="text-slate-700 dark:text-slate-200">Totale giorno</span>
                            <span className="text-emerald-600 dark:text-emerald-400">
                              {tot.toFixed(2)} kWh
                              {row.costEur !== null ? ` (€ ${row.costEur.toFixed(2)})` : ''}
                            </span>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="F1" stackId="a" fill="#F43F5E" />
                  <Bar dataKey="F2" stackId="a" fill="#FBBF24" />
                  <Bar dataKey="F3" stackId="a" fill="#38BDF8" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Mobile Daily List (< md) */}
        <div className="md:hidden divide-y divide-slate-200 dark:divide-slate-800">
          {sortedMonthDays.map(({ iso, reading }) => {
            const dayLogs = climateByDate.get(iso) || [];
            const dayVmc = isVmcMaxForDate(iso, vmcDaysMap, dayLogs);
            const firstLog = dayLogs[0];
            const slots = firstLog ? getSessionTimeSlots(firstLog) : [];
            return (
              <button
                key={iso}
                type="button"
                onClick={() => setSelectedDayIso(iso)}
                className={`w-full text-left px-4 py-3 flex items-center justify-between gap-3 transition-colors ${
                  selectedDayIso === iso ? 'bg-sky-50 dark:bg-sky-500/15' : 'active:bg-slate-50 dark:active:bg-slate-800/40'
                }`}
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      {formatReadingDate(iso)}
                    </span>
                    {firstLog ? (
                      (() => {
                        const firstPA = isPresenceScheduleSession(firstLog);
                        const slotStr = isAbsenceOnlySlots(slots)
                          ? 'Assenza 24h'
                          : isAllDaySlots(slots)
                            ? firstPA
                              ? 'Presenza 24h'
                              : '24h'
                            : `${firstPA ? 'Pres. ' : ''}${formatSlotsCompact(slots)}`;
                        return (
                          <span
                            className={`inline-flex items-center gap-1 font-medium ${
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
                            {firstPA
                              ? `${slotStr} · Pres./Ass. (~${firstLog.targetTemp.toFixed(1)}°)`
                              : `${formatTargetTemp(firstLog.targetTemp, true)} · ${slotStr}`}
                          </span>
                        );
                      })()
                    ) : dayVmc ? (
                      <span className="inline-flex items-center gap-1 text-fuchsia-700 dark:text-fuchsia-300 font-medium">
                        <Wind className="w-3 h-3 shrink-0" />
                        VMC Max
                      </span>
                    ) : (
                      <span className="text-slate-400 dark:text-slate-500">Spento</span>
                    )}
                  </div>
                  {reading && (
                    <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      F1 {reading.f1Kwh.toFixed(1)} · F2 {reading.f2Kwh.toFixed(1)} · F3{' '}
                      {reading.f3Kwh.toFixed(1)} · Picco {reading.peakKw.toFixed(1)} kW
                    </div>
                  )}
                </div>

                <div className="text-right font-mono tabular-nums shrink-0">
                  {reading ? (
                    <>
                      <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {reading.totalKwh.toFixed(2)} kWh
                      </div>
                      <div className="text-[11px] text-emerald-600 dark:text-emerald-400">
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

        {/* Desktop Month Table (md+) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <SortableTh
                  sortKey="iso"
                  currentSort={monthDaySort}
                  onSort={(k) => setMonthDaySort((prev) => toggleSort(prev, k, 'desc'))}
                  className="py-2.5 px-4"
                >
                  Giorno
                </SortableTh>
                <SortableTh
                  sortKey="f1"
                  currentSort={monthDaySort}
                  onSort={(k) => setMonthDaySort((prev) => toggleSort(prev, k, 'desc'))}
                  align="right"
                  className="py-2.5 px-4 text-right"
                >
                  F1 (kWh)
                </SortableTh>
                <SortableTh
                  sortKey="f2"
                  currentSort={monthDaySort}
                  onSort={(k) => setMonthDaySort((prev) => toggleSort(prev, k, 'desc'))}
                  align="right"
                  className="py-2.5 px-4 text-right"
                >
                  F2 (kWh)
                </SortableTh>
                <SortableTh
                  sortKey="f3"
                  currentSort={monthDaySort}
                  onSort={(k) => setMonthDaySort((prev) => toggleSort(prev, k, 'desc'))}
                  align="right"
                  className="py-2.5 px-4 text-right"
                >
                  F3 (kWh)
                </SortableTh>
                <SortableTh
                  sortKey="total"
                  currentSort={monthDaySort}
                  onSort={(k) => setMonthDaySort((prev) => toggleSort(prev, k, 'desc'))}
                  align="right"
                  className="py-2.5 px-4 text-right"
                >
                  Totale (kWh)
                </SortableTh>
                <SortableTh
                  sortKey="peak"
                  currentSort={monthDaySort}
                  onSort={(k) => setMonthDaySort((prev) => toggleSort(prev, k, 'desc'))}
                  align="right"
                  className="py-2.5 px-4 text-right"
                >
                  Picco (kW)
                </SortableTh>
                <SortableTh
                  sortKey="cost"
                  currentSort={monthDaySort}
                  onSort={(k) => setMonthDaySort((prev) => toggleSort(prev, k, 'desc'))}
                  align="right"
                  className="py-2.5 px-4 text-right"
                >
                  Costo (€)
                </SortableTh>
                <SortableTh
                  sortKey="climate"
                  currentSort={monthDaySort}
                  onSort={(k) => setMonthDaySort((prev) => toggleSort(prev, k, 'asc'))}
                  className="py-2.5 px-4"
                >
                  Clima NeaSmart (Fascia · °C · Stanze)
                </SortableTh>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70 text-xs">
              {sortedMonthDays.map(({ iso, reading }) => {
                const dayLogs = climateByDate.get(iso) || [];
                const dayVmc = isVmcMaxForDate(iso, vmcDaysMap, dayLogs);
                return (
                  <tr
                    key={iso}
                    onClick={() => setSelectedDayIso(iso)}
                    className={`cursor-pointer transition-colors ${
                      selectedDayIso === iso
                        ? 'bg-sky-500/10'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <td className="py-2 px-4 font-mono text-slate-800 dark:text-slate-200 tabular-nums whitespace-nowrap">
                      {formatReadingDate(iso)}
                    </td>
                    <td className="py-2 px-4 text-right font-mono text-slate-600 dark:text-slate-400 tabular-nums">
                      {reading ? reading.f1Kwh.toFixed(2) : '—'}
                    </td>
                    <td className="py-2 px-4 text-right font-mono text-slate-600 dark:text-slate-400 tabular-nums">
                      {reading ? reading.f2Kwh.toFixed(2) : '—'}
                    </td>
                    <td className="py-2 px-4 text-right font-mono text-slate-600 dark:text-slate-400 tabular-nums">
                      {reading ? reading.f3Kwh.toFixed(2) : '—'}
                    </td>
                    <td className="py-2 px-4 text-right font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      {reading ? reading.totalKwh.toFixed(2) : '—'}
                    </td>
                    <td className="py-2 px-4 text-right font-mono text-slate-600 dark:text-slate-400 tabular-nums">
                      {reading ? reading.peakKw.toFixed(1) : '—'}
                    </td>
                    <td className="py-2 px-4 text-right font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {reading ? `€ ${reading.estimatedCostEur.toFixed(2)}` : '—'}
                    </td>
                    <td className="py-2 px-4 text-slate-700 dark:text-slate-300">
                      {dayLogs.length > 0 ? (
                        <div className="space-y-0.5">
                          {dayLogs.map((log) => {
                            const slots = getSessionTimeSlots(log);
                            const isPA = isPresenceScheduleSession(log);
                            return (
                              <div key={log.id} className="flex items-center gap-1.5 whitespace-nowrap">
                                {log.mode === 'riscaldamento' ? (
                                  <Flame className="w-3.5 h-3.5 text-orange-600 dark:text-amber-400 shrink-0" />
                                ) : (
                                  <Snowflake className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                                )}
                                <span className="font-mono text-slate-800 dark:text-slate-200">
                                  {isAbsenceOnlySlots(slots)
                                    ? 'Solo Assenza · 24h'
                                    : isAllDaySlots(slots)
                                      ? isPA
                                        ? 'Presenza · 24h'
                                        : '24h (Tutto il giorno)'
                                      : `${isPA ? 'Pres. ' : ''}${formatSlotsSummary(slots)}`}
                                </span>
                                <span className="text-slate-400 dark:text-slate-500">·</span>
                                <span className="font-mono font-medium text-slate-900 dark:text-slate-100">
                                  {isPA
                                    ? `~${log.targetTemp.toFixed(1)}°`
                                    : formatTargetTemp(log.targetTemp, true)}
                                </span>
                                {dayVmc && (
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-fuchsia-500/15 dark:bg-fuchsia-500/20 border border-fuchsia-500/40 dark:border-fuchsia-400/50 text-fuchsia-700 dark:text-fuchsia-200 text-[10px] font-semibold">
                                    <Wind className="w-2.5 h-2.5" />
                                    VMC Max
                                  </span>
                                )}
                                <span className="text-slate-400 dark:text-slate-500">·</span>
                                <span className="text-slate-500 dark:text-slate-400 truncate max-w-[260px]">
                                  {isPA
                                    ? formatRoomTempGroupsCompact(log, true)
                                    : log.rooms.map((r) => ROOM_LABELS[r] || r).join(', ')}
                                </span>
                                {phaseByDate.get(iso) && (
                                  <span className="text-[11px] text-emerald-600 dark:text-emerald-400">
                                    ·{' '}
                                    {phaseByDate.get(iso) === 'prima_accensione'
                                      ? 'Prima accensione'
                                      : phaseByDate.get(iso) === 'assestamento'
                                        ? 'Assestamento'
                                        : 'A regime'}
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ) : dayVmc ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-fuchsia-500/15 dark:bg-fuchsia-500/20 border border-fuchsia-500/40 dark:border-fuchsia-400/50 text-fuchsia-700 dark:text-fuchsia-200 text-[11px] font-semibold">
                          <Wind className="w-3 h-3" />
                          Clima OFF · VMC Max
                        </span>
                      ) : (
                        <span className="text-slate-400 dark:text-slate-600">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
          <span>
            {yearReadings.length} giorni reali salvati nel {selectedYear}
          </span>
          <span>POD IT001E11251419 · Potenza contrattuale 6 kW</span>
        </div>
        </>
        )}
            </section>
          );
        }

        return null;
      })}
      </div>

      <SectionDragOverlay
        dragState={energyDragState}
        visibleIds={visibleEnergySections}
        sectionMetaMap={energyDragMetaMap}
        initialIndex={energyDragInitialIndexRef.current}
        slotPitch={energyDragSlotPitch}
        getDragSlotRef={getEnergyDragSlotRef}
      />

      {pendingDeleteLog && (
        <SwipeableSheet
          mobileBreakpoint="sm"
          disabled={deletingLog}
          onDismiss={() => setPendingDeleteLog(null)}
          backdropClassName="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-sm sm:p-4 animate-sheet-backdrop-in"
          sheetClassName="w-full sm:max-w-md bg-white dark:bg-slate-900 border-t sm:border border-slate-200 dark:border-slate-700 rounded-t-3xl sm:rounded-2xl shadow-2xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5 space-y-4 animate-sheet-slide-up"
          ariaLabel="Attenzione: conferma eliminazione"
        >
            <div className="sm:hidden pb-1 flex justify-center">
              <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
            </div>

            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Attenzione: conferma eliminazione
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Vuoi davvero eliminare l&apos;accensione{' '}
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    {pendingDeleteLog.mode === 'riscaldamento'
                      ? 'Riscaldamento'
                      : 'Raffrescamento'}
                  </span>{' '}
                  del{' '}
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                    {formatReadingDate(pendingDeleteLog.date)}
                  </span>{' '}
                  ({formatSlotsSummary(getSessionTimeSlots(pendingDeleteLog))} ·{' '}
                  {isPresenceScheduleSession(pendingDeleteLog)
                    ? formatRoomTempGroupsCompact(pendingDeleteLog, true)
                    : formatTargetTemp(pendingDeleteLog.targetTemp)})?
                </p>
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                disabled={deletingLog}
                onClick={() => setPendingDeleteLog(null)}
                className="min-h-[44px] md:min-h-[38px] px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors"
              >
                Annulla
              </button>
              <button
                type="button"
                disabled={deletingLog}
                onClick={confirmDeleteClimateLog}
                className="min-h-[44px] md:min-h-[38px] px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 disabled:opacity-50 rounded-xl transition-colors"
              >
                {deletingLog ? 'Eliminazione...' : 'Elimina definitivamente'}
              </button>
            </div>
        </SwipeableSheet>
      )}
    </div>
  );
}
