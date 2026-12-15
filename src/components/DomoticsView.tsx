import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Clock,
  Droplets,
  Flame,
  Minus,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Snowflake,
  Thermometer,
  Trash2,
  Wind,
  X,
} from 'lucide-react';
import {
  AristonMode,
  AristonProfile,
  ClimateAutopilotConfig,
  ClimateMode,
  ClimateRoomTempMap,
  ClimateSession,
  ClimateTimeSlot,
  EnergyReading,
  HOME_ROOMS,
  HomeSystemConfig,
  NeaSmartFanSpeed,
  RoomId,
} from '../types/home';
import {
  ClimateAutopilotCard,
  ClimateAutopilotInput,
} from './ClimateAutopilotCard';
import { ClimateRoomTempsEditor, RoomTempGroupsSummary } from './ClimateRoomTempsEditor';
import { NeaSmartGuideNote } from './NeaSmartGuideNote';
import { SwipeableSheet } from './SwipeableSheet';
import { getLocalTodayIso } from '../utils/climateAutopilot';
import { formatReadingDate } from '../utils/edistribuzioneCsv';
import {
  computePresenceScheduleSummaryTemp,
  DEFAULT_PRESENCE_ROOMS,
  DEFAULT_PRESENCE_SLOTS,
  formatDurationCompact,
  formatRoomTempGroupsCompact,
  formatSlotsCompact,
  formatSlotsSummary,
  formatTimeSlotString,
  getAbsenceDurationHours,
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
import { getAppSettings, subscribeAppSettings, updateAppSettings } from '../utils/appSettings';
import {
  DomoticsMobileSortKey,
  DomoticsMobileView,
} from './DomoticsMobileView';

interface DomoticsViewProps {
  config: HomeSystemConfig;
  readings: EnergyReading[];
  climateLogs: ClimateSession[];
  vmcDaysMap?: Map<string, boolean>;
  climateAutopilot?: ClimateAutopilotConfig | null;
  readOnly?: boolean;
  onSignIn?: () => void;
  onUpdateConfig: (patch: Partial<HomeSystemConfig>) => Promise<void>;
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
}

type DomoticsTabId = 'log' | 'ariston' | 'neasmart' | 'tutte';
type SessionFilterId = 'tutte' | 'riscaldamento' | 'raffrescamento' | 'vmc';

const ARISTON_MODES: { value: AristonMode; label: string }[] = [
  { value: 'riscaldamento', label: 'Riscaldamento' },
  { value: 'raffrescamento', label: 'Raffrescamento' },
  { value: 'acs_solo', label: 'Solo ACS' },
  { value: 'spento', label: 'Spento' },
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

function getInitialDomoticsTab(): DomoticsTabId {
  if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
    return 'tutte';
  }
  return 'log';
}

interface TouchSliderStepperProps {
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

function TouchSliderStepper({
  label,
  value,
  unit,
  min,
  max,
  step = 1,
  accentTone = 'brand',
  disabled = false,
  onCommit,
}: TouchSliderStepperProps) {
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  function clamp(v: number) {
    return Math.min(max, Math.max(min, v));
  }

  function stepBy(delta: number) {
    if (disabled) return;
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
      onCommit(next);
    }
  }

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
          {label}
        </span>
        <span className="text-sm font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
          {draft} {unit}
        </span>
      </div>

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          disabled={disabled || draft <= min}
          onClick={() => stepBy(-step)}
          aria-label={`Riduci ${label}`}
          className="min-h-[44px] min-w-[44px] md:min-h-[36px] md:min-w-[36px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-950 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-40 transition-colors active:scale-95 shrink-0"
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
            className={`w-full h-2 rounded-lg cursor-pointer ${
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
          className="min-h-[44px] min-w-[44px] md:min-h-[36px] md:min-w-[36px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-950 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-40 transition-colors active:scale-95 shrink-0"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

export function DomoticsView({
  config,
  readings,
  climateLogs,
  vmcDaysMap,
  climateAutopilot = null,
  readOnly = false,
  onSignIn,
  onUpdateConfig,
  onActivateAutopilot,
  onTurnOffAutopilot,
  onAddClimateLog,
  onUpdateClimateLog,
  onDeleteClimateLog,
}: DomoticsViewProps) {
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => setIsMobileViewport(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const [activeTab, setActiveTab] = useState<DomoticsTabId>(getInitialDomoticsTab);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const [sessionFilter, setSessionFilter] = useState<SessionFilterId>('tutte');
  const [searchQuery, setSearchQuery] = useState('');

  const todayIso = getLocalTodayIso();
  const todaySessions = useMemo(
    () => climateLogs.filter((l) => l.date === todayIso),
    [climateLogs, todayIso]
  );
  const todayVmcMax = useMemo(
    () => isVmcMaxForDate(todayIso, vmcDaysMap, todaySessions),
    [todayIso, vmcDaysMap, todaySessions]
  );

  // Unified Create / Edit Session Bottom Sheet modal
  const [sessionModalOpen, setSessionModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [date, setDate] = useState(todayIso);
  const [mode, setMode] = useState<ClimateMode>('riscaldamento');
  const [timeSlots, setTimeSlots] = useState<ClimateTimeSlot[]>([
    { startTime: '09:00', endTime: '20:00' },
  ]);
  const [vmcMax, setVmcMax] = useState(false);
  const [targetTemp, setTargetTemp] = useState('21.0');
  const [selectedRooms, setSelectedRooms] = useState<RoomId[]>([
    'salone',
    'roberta',
    'matrimoniale',
    'maurizio',
  ]);
  const [presenceRoomTemps, setPresenceRoomTemps] = useState<ClimateRoomTempMap>(
    () => getDefaultRoomTempProfiles('riscaldamento').presenceRoomTemps
  );
  const [absenceRoomTemps, setAbsenceRoomTemps] = useState<ClimateRoomTempMap>(
    () => getDefaultRoomTempProfiles('riscaldamento').absenceRoomTemps
  );
  const [notes, setNotes] = useState('');
  const [submittingLog, setSubmittingLog] = useState(false);

  const isModalPresenceMode = isPresenceScheduleDate(date);

  const [pendingDeleteLog, setPendingDeleteLog] = useState<ClimateSession | null>(null);
  const [deletingLog, setDeletingLog] = useState(false);

  const readingsByDate = useMemo(() => {
    const map = new Map<string, EnergyReading>();
    for (const r of readings) {
      map.set(r.date, r);
    }
    return map;
  }, [readings]);

  type DomoticsSortKey = 'date' | 'mode' | 'time' | 'targetTemp' | 'rooms' | 'totalKwh';
  const [domoticsSort, setDomoticsSort] = useState<SortState<DomoticsSortKey>>(() => {
    const appS = getAppSettings();
    return { key: appS.domoticsSortKey, dir: appS.domoticsSortDir };
  });
  const domoticsSortRef = React.useRef(domoticsSort);
  domoticsSortRef.current = domoticsSort;

  useEffect(() => {
    return subscribeAppSettings((nextSettings) => {
      if (
        nextSettings.domoticsSortKey !== domoticsSortRef.current.key ||
        nextSettings.domoticsSortDir !== domoticsSortRef.current.dir
      ) {
        setDomoticsSort({
          key: nextSettings.domoticsSortKey,
          dir: nextSettings.domoticsSortDir,
        });
      }
    });
  }, []);

  useEffect(() => {
    const appS = getAppSettings();
    if (
      appS.domoticsSortKey !== domoticsSort.key ||
      appS.domoticsSortDir !== domoticsSort.dir
    ) {
      updateAppSettings({
        domoticsSortKey: domoticsSort.key,
        domoticsSortDir: domoticsSort.dir,
      });
    }
  }, [domoticsSort]);

  const filteredAndSortedLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = climateLogs.filter((log) => {
      const rowVmc = isVmcMaxForDate(log.date, vmcDaysMap, [log]);
      if (sessionFilter === 'riscaldamento' && log.mode !== 'riscaldamento') return false;
      if (sessionFilter === 'raffrescamento' && log.mode !== 'raffrescamento') return false;
      if (sessionFilter === 'vmc' && !rowVmc) return false;
      if (q) {
        const roomStr = log.rooms.map((r) => ROOM_LABELS[r] || r).join(' ').toLowerCase();
        const dateStr = formatReadingDate(log.date).toLowerCase();
        const notesStr = (log.notes || '').toLowerCase();
        if (!roomStr.includes(q) && !dateStr.includes(q) && !notesStr.includes(q)) {
          return false;
        }
      }
      return true;
    });

    return [...list].sort((a, b) => {
      const aSlots = getSessionTimeSlots(a);
      const bSlots = getSessionTimeSlots(b);
      switch (domoticsSort.key) {
        case 'date':
          return compareSortValues(a.date, b.date, domoticsSort.dir);
        case 'mode':
          return compareSortValues(a.mode, b.mode, domoticsSort.dir);
        case 'time':
          return compareSortValues(
            isAllDaySlots(aSlots) ? '00:00-24:00' : formatSlotsCompact(aSlots),
            isAllDaySlots(bSlots) ? '00:00-24:00' : formatSlotsCompact(bSlots),
            domoticsSort.dir
          );
        case 'targetTemp':
          return compareSortValues(
            a.targetTemp > 0 ? a.targetTemp : null,
            b.targetTemp > 0 ? b.targetTemp : null,
            domoticsSort.dir
          );
        case 'rooms':
          return compareSortValues(
            a.rooms.map((r) => ROOM_LABELS[r] || r).join(', '),
            b.rooms.map((r) => ROOM_LABELS[r] || r).join(', '),
            domoticsSort.dir
          );
        case 'totalKwh':
          return compareSortValues(
            readingsByDate.get(a.date)?.totalKwh ?? null,
            readingsByDate.get(b.date)?.totalKwh ?? null,
            domoticsSort.dir
          );
      }
    });
  }, [climateLogs, domoticsSort, readingsByDate, searchQuery, sessionFilter, vmcDaysMap]);

  const aristonModeLabel =
    ARISTON_MODES.find((m) => m.value === config.aristonMode)?.label || config.aristonMode;
  const fanSpeedLabel =
    FAN_SPEEDS.find((f) => f.value === config.neasmartFanSpeed)?.label ||
    config.neasmartFanSpeed;

  async function applyChange(patch: Partial<HomeSystemConfig>) {
    setSaving(true);
    try {
      await onUpdateConfig(patch);
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 1800);
    } finally {
      setSaving(false);
    }
  }

  function openNewSessionModal() {
    setEditingId(null);
    setDate(todayIso);
    const defaultMode: ClimateMode =
      climateAutopilot?.mode ||
      (config.aristonMode === 'raffrescamento' ? 'raffrescamento' : 'riscaldamento');
    const presenceSchedule = isPresenceScheduleDate(todayIso);
    setMode(defaultMode);
    setTimeSlots(
      presenceSchedule
        ? DEFAULT_PRESENCE_SLOTS.map((s) => ({ ...s }))
        : [{ startTime: '09:00', endTime: '20:00' }]
    );
    setVmcMax(false);
    setTargetTemp(defaultMode === 'raffrescamento' ? '25.0' : '21.0');
    setSelectedRooms([...DEFAULT_PRESENCE_ROOMS]);
    const defaults = getDefaultRoomTempProfiles(defaultMode);
    setPresenceRoomTemps(defaults.presenceRoomTemps);
    setAbsenceRoomTemps(defaults.absenceRoomTemps);
    setNotes('');
    setSessionModalOpen(true);
  }

  function openEditSessionModal(log: ClimateSession) {
    setEditingId(log.id);
    setDate(log.date);
    setMode(log.mode);
    setTimeSlots(getSessionTimeSlots(log));
    setVmcMax(isVmcMaxForDate(log.date, vmcDaysMap, [log]));
    setTargetTemp((log.targetTemp > 0 ? log.targetTemp : 21).toFixed(1));
    setSelectedRooms([...log.rooms]);
    const defaults = getDefaultRoomTempProfiles(log.mode);
    const maps = getSessionRoomTempMaps(log);
    setPresenceRoomTemps({ ...defaults.presenceRoomTemps, ...maps.presenceRoomTemps });
    setAbsenceRoomTemps({ ...defaults.absenceRoomTemps, ...maps.absenceRoomTemps });
    setNotes(log.notes || '');
    setSessionModalOpen(true);
  }

  function handleSelectModalMode(nextMode: ClimateMode) {
    setMode(nextMode);
    if (!editingId) {
      setTargetTemp(nextMode === 'raffrescamento' ? '25.0' : '21.0');
      const defaults = getDefaultRoomTempProfiles(nextMode);
      setPresenceRoomTemps(defaults.presenceRoomTemps);
      setAbsenceRoomTemps(defaults.absenceRoomTemps);
    }
  }

  function handleModalDateChange(nextDate: string) {
    const prevPresence = isPresenceScheduleDate(date);
    const nextPresence = isPresenceScheduleDate(nextDate);
    setDate(nextDate);
    if (!prevPresence && nextPresence) {
      if (!editingId) {
        setTimeSlots(DEFAULT_PRESENCE_SLOTS.map((s) => ({ ...s })));
        const defaults = getDefaultRoomTempProfiles(mode);
        setPresenceRoomTemps(defaults.presenceRoomTemps);
        setAbsenceRoomTemps(defaults.absenceRoomTemps);
      }
    } else if (prevPresence && !nextPresence) {
      if (isAbsenceOnlySlots(timeSlots)) {
        setTimeSlots([{ startTime: '09:00', endTime: '20:00' }]);
      }
    }
  }

  function stepModalTemp(delta: number) {
    const current = Number.parseFloat(targetTemp.replace(',', '.'));
    const safe = Number.isFinite(current) ? current : 21;
    const next = Math.min(30, Math.max(14, Math.round((safe + delta) * 2) / 2));
    setTargetTemp(next.toFixed(1));
  }

  function toggleRoom(roomId: RoomId) {
    setSelectedRooms((prev) =>
      prev.includes(roomId)
        ? prev.filter((r) => r !== roomId)
        : [...prev, roomId]
    );
  }

  function updateSlot(idx: number, patch: Partial<ClimateTimeSlot>) {
    setTimeSlots((prev) =>
      prev.map((slot, i) => (i === idx ? { ...slot, ...patch } : slot))
    );
  }

  function addExtraSlot() {
    setTimeSlots((prev) => {
      if (prev.length >= 6) return prev;
      const last = prev[prev.length - 1];
      const nextStart = last?.endTime && last.endTime < '22:00' ? '15:00' : '18:00';
      return [...prev, { startTime: nextStart, endTime: '20:00' }];
    });
  }

  function removeSlot(idx: number) {
    setTimeSlots((prev) =>
      prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)
    );
  }

  async function handleSubmitSession(e: React.FormEvent) {
    e.preventDefault();
    if (submittingLog || selectedRooms.length === 0 || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
    const cleanedSlots = normalizeTimeSlots(timeSlots);
    if (cleanedSlots.length === 0) return;

    const first = cleanedSlots[0];
    const last = cleanedSlots[cleanedSlots.length - 1];

    let payload: Omit<ClimateSession, 'id' | 'ownerId'>;
    if (isModalPresenceMode) {
      const defaults = getDefaultRoomTempProfiles(mode, selectedRooms);
      const sanitizedPres = sanitizeRoomTempMap(
        presenceRoomTemps,
        selectedRooms,
        defaults.presenceRoomTemps
      );
      const sanitizedAbs = sanitizeRoomTempMap(
        absenceRoomTemps,
        selectedRooms,
        defaults.absenceRoomTemps
      );
      payload = {
        date,
        mode,
        startTime: first.startTime,
        endTime: last.endTime,
        timeSlots:
          cleanedSlots.length > 1
            ? cleanedSlots.map(formatTimeSlotString)
            : undefined,
        vmcMax,
        targetTemp: computePresenceScheduleSummaryTemp(
          selectedRooms,
          sanitizedPres,
          sanitizedAbs,
          cleanedSlots
        ),
        rooms: selectedRooms,
        scheduleKind: 'presenza_assenza',
        presenceRoomTemps: sanitizedPres,
        absenceRoomTemps: sanitizedAbs,
        notes: notes.trim().slice(0, 240) || undefined,
      };
    } else {
      const tempNum = Number.parseFloat(targetTemp.replace(',', '.'));
      if (!Number.isFinite(tempNum) || tempNum < 14 || tempNum > 30) return;
      payload = {
        date,
        mode,
        startTime: first.startTime,
        endTime: last.endTime,
        timeSlots:
          cleanedSlots.length > 1
            ? cleanedSlots.map(formatTimeSlotString)
            : undefined,
        vmcMax,
        targetTemp: Math.round(tempNum * 10) / 10,
        rooms: selectedRooms,
        notes: notes.trim().slice(0, 240) || undefined,
      };
    }

    setSubmittingLog(true);
    try {
      if (editingId) {
        await onUpdateClimateLog(editingId, payload);
      } else {
        await onAddClimateLog(payload);
      }
      setSessionModalOpen(false);
      setEditingId(null);
      setNotes('');
    } finally {
      setSubmittingLog(false);
    }
  }

  async function confirmDeleteRow() {
    if (!pendingDeleteLog) return;
    setDeletingLog(true);
    try {
      const id = pendingDeleteLog.id;
      await onDeleteClimateLog(id);
      setPendingDeleteLog(null);
    } finally {
      setDeletingLog(false);
    }
  }

  const showLogSection = activeTab === 'log' || activeTab === 'tutte';
  const showAristonSection = activeTab === 'ariston' || activeTab === 'tutte';
  const showNeaSmartSection = activeTab === 'neasmart' || activeTab === 'tutte';

  const latestLogReading = climateLogs[0] ? readingsByDate.get(climateLogs[0].date) : undefined;
  const aristonAndNeaAdjacent = showAristonSection && showNeaSmartSection;

  const mobileSortKey: DomoticsMobileSortKey =
    domoticsSort.key === 'totalKwh' || domoticsSort.key === 'targetTemp'
      ? domoticsSort.key
      : 'date';

  return (
    <div className="space-y-5">
      {isMobileViewport ? (
        <DomoticsMobileView
          config={config}
          climateLogs={climateLogs}
          todaySessions={todaySessions}
          todayVmcMax={todayVmcMax}
          vmcDaysMap={vmcDaysMap}
          readingsByDate={readingsByDate}
          climateAutopilot={climateAutopilot}
          readOnly={readOnly}
          saving={saving}
          savedNotice={savedNotice}
          sessionFilter={sessionFilter}
          setSessionFilter={setSessionFilter}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          sortKey={mobileSortKey}
          sortDir={domoticsSort.dir}
          onChangeSort={(key, dir) => setDomoticsSort({ key, dir })}
          onToggleSortDir={() =>
            setDomoticsSort((prev) => ({
              ...prev,
              dir: prev.dir === 'asc' ? 'desc' : 'asc',
            }))
          }
          filteredAndSortedLogs={filteredAndSortedLogs}
          onSignIn={onSignIn}
          onUpdateConfig={applyChange}
          onActivateAutopilot={onActivateAutopilot}
          onTurnOffAutopilot={onTurnOffAutopilot}
          onOpenNewSession={openNewSessionModal}
          onOpenEditSession={openEditSessionModal}
          onRequestDeleteSession={(log) => setPendingDeleteLog(log)}
        />
      ) : (
        <>
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-[22px] sm:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Clima &amp; Domotica
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            NeaSmart 6 stanze, Pompa di Calore Ariston e consumi e-distribuzione.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {savedNotice && (
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
              <Check className="w-3.5 h-3.5" />
              <span>Impostazioni salvate</span>
            </div>
          )}
          {!readOnly && (
            <button
              type="button"
              onClick={openNewSessionModal}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[44px] md:min-h-[38px] px-4 py-2 text-xs font-semibold text-white dark:text-slate-950 bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-400 dark:hover:bg-emerald-300 rounded-xl transition-colors active:scale-[0.98] whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" />
              Nuova accensione
            </button>
          )}
        </div>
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

      {/* Quick Glance Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => setActiveTab('log')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-2xl p-3.5 space-y-1 transition-colors"
        >
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Autopilot oggi
          </div>
          <div className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 tabular-nums truncate">
            {climateAutopilot?.active
              ? isPresenceScheduleSession(climateAutopilot)
                ? `Acceso · Pres./Ass. (~${climateAutopilot.targetTemp.toFixed(1)}°)`
                : `Acceso · ${climateAutopilot.targetTemp.toFixed(1)} °C`
              : 'Spento'}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums truncate">
            {todaySessions.length > 0
              ? `${todaySessions.length} sessione oggi`
              : 'Nessuna sessione oggi'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('ariston')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-2xl p-3.5 space-y-1 transition-colors"
        >
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Pompa Ariston
          </div>
          <div className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
            {aristonModeLabel}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums truncate">
            Mandata {config.floorFlowTemp}°C · ACS {config.dhwTargetTemp}°C
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('neasmart')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-2xl p-3.5 space-y-1 transition-colors"
        >
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Deumidificatore
          </div>
          <div className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 tabular-nums truncate">
            {config.neasmartPower ? `Attivo · ${config.neasmartTargetHumidity}% UR` : 'In standby'}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            Ventola {fanSpeedLabel}
            {config.dewPointProtection ? ' · Rugiada OK' : ''}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('log')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-2xl p-3.5 space-y-1 transition-colors"
        >
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Storico accensioni
          </div>
          <div className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {climateLogs.length} {climateLogs.length === 1 ? 'sessione' : 'sessioni'}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums truncate">
            {latestLogReading
              ? `Ultima: ${latestLogReading.totalKwh.toFixed(1)} kWh`
              : 'Correlato a e-distribuzione'}
          </div>
        </button>
      </div>

      {/* Swipeable Single-Row Section Tabs */}
      <div className="-mx-4 px-4 sm:mx-0 sm:px-0 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl min-w-max">
          {(
            [
              { id: 'log', label: `Autopilot & Log (${climateLogs.length})` },
              { id: 'ariston', label: 'Pompa Ariston' },
              { id: 'neasmart', label: 'Deumidificatore' },
              { id: 'tutte', label: 'Tutte' },
            ] as { id: DomoticsTabId; label: string }[]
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {showLogSection && onActivateAutopilot && onTurnOffAutopilot && (
          <section className="lg:col-span-2 relative">
            <ClimateAutopilotCard
              autopilot={climateAutopilot}
              todaySessions={todaySessions}
              todayVmcMax={todayVmcMax}
              readOnly={readOnly}
              onActivateAutopilot={onActivateAutopilot}
              onTurnOffAutopilot={onTurnOffAutopilot}
            />
          </section>
        )}

        {showLogSection && (
          <section className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 space-y-4 shadow-xs dark:shadow-none">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Registro Accensioni NeaSmart (6 Stanze)
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  Sessioni giornaliere correlate ai consumi reali e-distribuzione.
                </p>
              </div>
              {!readOnly && (
                <button
                  type="button"
                  onClick={openNewSessionModal}
                  className="hidden sm:inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 py-2 text-xs font-semibold text-white dark:text-slate-950 bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-400 dark:hover:bg-emerald-300 rounded-xl transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Aggiungi accensione
                </button>
              )}
            </div>

            {/* Filter & Search Bar */}
            {climateLogs.length > 0 && (
              <div className="flex flex-col md:flex-row md:items-center gap-3">
                <div className="relative flex-1 min-w-0">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cerca stanza, data (es. 18/11) o nota..."
                    className="w-full h-11 md:h-9 pl-10 pr-8 text-base md:text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:border-sky-500"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Svuota ricerca"
                      className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] md:min-h-[32px] md:min-w-[32px] flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="-mx-4 px-4 sm:mx-0 sm:px-0 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl min-w-max">
                      {(
                        [
                          { id: 'tutte', label: 'Tutte' },
                          { id: 'riscaldamento', label: 'Risc.' },
                          { id: 'raffrescamento', label: 'Raffr.' },
                          { id: 'vmc', label: 'VMC Max' },
                        ] as { id: SessionFilterId; label: string }[]
                      ).map((flt) => (
                        <button
                          key={flt.id}
                          type="button"
                          onClick={() => setSessionFilter(flt.id)}
                          className={`min-h-[40px] md:min-h-[30px] px-3 py-1 text-xs rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                            sessionFilter === flt.id
                              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-semibold shadow-xs dark:shadow-none'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 font-medium'
                          }`}
                        >
                          {flt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Mobile Sort Selector */}
                  <select
                    aria-label="Ordina sessioni"
                    value={`${domoticsSort.key}:${domoticsSort.dir}`}
                    onChange={(e) => {
                      const [key, dir] = e.target.value.split(':') as [
                        DomoticsSortKey,
                        'asc' | 'desc',
                      ];
                      setDomoticsSort({ key, dir });
                    }}
                    className="md:hidden h-11 px-3 text-base font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:border-sky-500 shrink-0"
                  >
                    <option value="date:desc">Data ↓</option>
                    <option value="date:asc">Data ↑</option>
                    <option value="totalKwh:desc">Consumo ↓</option>
                    <option value="targetTemp:desc">Temp. ↓</option>
                  </select>
                </div>
              </div>
            )}

            {/* Mobile Cards List (< md) */}
            <div className="md:hidden space-y-2.5">
              {filteredAndSortedLogs.length === 0 ? (
                <div className="py-8 px-4 text-center text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-2xl">
                  {climateLogs.length === 0
                    ? 'Nessuna accensione NeaSmart registrata. Tocca "Nuova accensione" per iniziare e confrontarla con i tuoi kWh reali.'
                    : 'Nessuna sessione corrisponde ai filtri selezionati.'}
                </div>
              ) : (
                filteredAndSortedLogs.map((log) => {
                  const dayReading = readingsByDate.get(log.date);
                  const slots = getSessionTimeSlots(log);
                  const durationStr = formatDurationCompact(
                    getTotalSlotsDurationHours(slots)
                  );
                  const rowVmcMax = isVmcMaxForDate(log.date, vmcDaysMap, [log]);
                  const isHeat = log.mode === 'riscaldamento';
                  const isPA = isPresenceScheduleSession(log);
                  const isAbsOnly = isAbsenceOnlySlots(slots);
                  const absDurationStr = formatDurationCompact(getAbsenceDurationHours(slots));

                  return (
                    <article
                      key={log.id}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/70 p-4 space-y-2.5"
                    >
                      {/* Row 1: Mode + Date | Real Consumption */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          {isHeat ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                              <Flame className="w-4 h-4 shrink-0" />
                              Riscaldamento
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 dark:text-sky-300">
                              <Snowflake className="w-4 h-4 shrink-0" />
                              Raffrescamento
                            </span>
                          )}
                          {isPA && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/12 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold">
                              Presenza / Assenza
                            </span>
                          )}
                          <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                            ·
                          </span>
                          <span className="text-xs font-mono font-medium text-slate-700 dark:text-slate-200 tabular-nums">
                            {formatReadingDate(log.date)}
                          </span>
                        </div>

                        <div className="text-right font-mono tabular-nums shrink-0">
                          {dayReading ? (
                            <div className="text-xs font-semibold text-sky-700 dark:text-sky-300">
                              {dayReading.totalKwh.toFixed(2)} kWh
                              <span className="text-slate-500 dark:text-slate-400 font-normal">
                                {' '}
                                · € {dayReading.estimatedCostEur.toFixed(2)}
                              </span>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400 dark:text-slate-500">
                              — kWh
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Row 2: Target Temp + Time Slots + VMC */}
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-xs">
                        <span className="text-base font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                          {isPA
                            ? `~${log.targetTemp.toFixed(1)} °C`
                            : log.targetTemp > 0
                              ? `${log.targetTemp.toFixed(1)} °C`
                              : '? °C'}
                        </span>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                          ·
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                          <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          {isAbsOnly
                            ? 'Solo Assenza · 24h'
                            : isAllDaySlots(slots)
                              ? isPA
                                ? 'Presenza · 24h'
                                : 'Tutto il giorno (24h)'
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

                      {/* Row 3: Rooms + Notes */}
                      <div className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed space-y-1">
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
                          <span className="text-slate-800 dark:text-slate-200 font-medium">
                            {log.rooms.map((r) => ROOM_LABELS[r] || r).join(', ')}
                          </span>
                        )}
                        {log.notes && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {log.notes}
                          </div>
                        )}
                      </div>

                      {/* Row 4: Thumb Actions */}
                      {!readOnly && (
                        <div className="grid grid-cols-2 gap-2 pt-1.5 border-t border-slate-200/80 dark:border-slate-800/80">
                          <button
                            type="button"
                            onClick={() => openEditSessionModal(log)}
                            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl transition-colors active:scale-[0.98]"
                          >
                            <Pencil className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                            Modifica
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteLog(log)}
                            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-rose-300 rounded-xl transition-colors active:scale-[0.98]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Elimina
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })
              )}
            </div>

            {/* Desktop Table (md+) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    <SortableTh
                      sortKey="date"
                      currentSort={domoticsSort}
                      onSort={(k) => setDomoticsSort((prev) => toggleSort(prev, k, 'desc'))}
                      className="py-2.5 px-3"
                    >
                      Data
                    </SortableTh>
                    <SortableTh
                      sortKey="mode"
                      currentSort={domoticsSort}
                      onSort={(k) => setDomoticsSort((prev) => toggleSort(prev, k, 'asc'))}
                      className="py-2.5 px-3"
                    >
                      Modalità
                    </SortableTh>
                    <SortableTh
                      sortKey="time"
                      currentSort={domoticsSort}
                      onSort={(k) => setDomoticsSort((prev) => toggleSort(prev, k, 'asc'))}
                      className="py-2.5 px-3"
                    >
                      Fascia Oraria
                    </SortableTh>
                    <SortableTh
                      sortKey="targetTemp"
                      currentSort={domoticsSort}
                      onSort={(k) => setDomoticsSort((prev) => toggleSort(prev, k, 'asc'))}
                      align="right"
                      className="py-2.5 px-3 text-right"
                    >
                      Temp.
                    </SortableTh>
                    <SortableTh
                      sortKey="rooms"
                      currentSort={domoticsSort}
                      onSort={(k) => setDomoticsSort((prev) => toggleSort(prev, k, 'asc'))}
                      className="py-2.5 px-3"
                    >
                      Stanze
                    </SortableTh>
                    <SortableTh
                      sortKey="totalKwh"
                      currentSort={domoticsSort}
                      onSort={(k) => setDomoticsSort((prev) => toggleSort(prev, k, 'desc'))}
                      align="right"
                      className="py-2.5 px-3 text-right"
                    >
                      Consumo Reale
                    </SortableTh>
                    {!readOnly && <th className="py-2.5 px-3 text-right">Azioni</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70 text-xs">
                  {filteredAndSortedLogs.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 px-3 text-center text-slate-500">
                        {climateLogs.length === 0
                          ? 'Nessuna accensione NeaSmart registrata. Clicca su "Nuova accensione" per confrontarla subito con i tuoi kWh reali.'
                          : 'Nessuna sessione corrisponde ai filtri selezionati.'}
                      </td>
                    </tr>
                  ) : (
                    filteredAndSortedLogs.map((log) => {
                      const dayReading = readingsByDate.get(log.date);
                      const slots = getSessionTimeSlots(log);
                      const durationStr = formatDurationCompact(
                        getTotalSlotsDurationHours(slots)
                      );
                      const rowVmcMax = isVmcMaxForDate(log.date, vmcDaysMap, [log]);
                      const isPA = isPresenceScheduleSession(log);
                      const isAbsOnly = isAbsenceOnlySlots(slots);
                      const absDurationStr = formatDurationCompact(getAbsenceDurationHours(slots));
                      return (
                        <tr
                          key={log.id}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/40"
                        >
                          <td className="py-2.5 px-3 font-mono text-slate-800 dark:text-slate-200 tabular-nums whitespace-nowrap">
                            {formatReadingDate(log.date)}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            {log.mode === 'riscaldamento' ? (
                              <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-300 font-medium">
                                <Flame className="w-3.5 h-3.5" />
                                Riscaldamento
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 text-sky-700 dark:text-sky-300 font-medium">
                                <Snowflake className="w-3.5 h-3.5" />
                                Raffrescamento
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5 tabular-nums">
                              <Clock className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
                              {isAbsOnly ? (
                                <span className="text-slate-700 dark:text-slate-200 font-medium">
                                  Solo Assenza · 24h
                                </span>
                              ) : isAllDaySlots(slots) ? (
                                <span className="text-sky-700 dark:text-sky-300 font-medium">
                                  {isPA ? 'Presenza · 24h' : 'Tutto il giorno · 24h'}
                                </span>
                              ) : (
                                <span className="font-mono">
                                  {isPA ? `Pres. ${formatSlotsSummary(slots)}` : formatSlotsSummary(slots)}
                                  {durationStr && (
                                    <span className="text-slate-500 dark:text-slate-400 font-sans ml-1">
                                      · {isPA ? `${durationStr} pres. / ${absDurationStr} ass.` : durationStr}
                                    </span>
                                  )}
                                </span>
                              )}
                              {rowVmcMax && (
                                <>
                                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                                    ·
                                  </span>
                                  <span className="inline-flex items-center gap-1 text-fuchsia-700 dark:text-fuchsia-300 font-semibold">
                                    <Wind className="w-3 h-3" />
                                    VMC Max
                                  </span>
                                </>
                              )}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
                            {isPA ? (
                              <span title="Media ponderata 24h sulle stanze attive">
                                ~{log.targetTemp.toFixed(1)} °C
                                <span className="block text-[10px] font-sans font-medium text-emerald-700 dark:text-emerald-300">
                                  Pres./Ass.
                                </span>
                              </span>
                            ) : log.targetTemp > 0 ? (
                              `${log.targetTemp.toFixed(1)} °C`
                            ) : (
                              '? °C'
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">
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
                              <div>{log.rooms.map((r) => ROOM_LABELS[r] || r).join(', ')}</div>
                            )}
                            {log.notes && (
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-xs mt-0.5">
                                {log.notes}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                            {dayReading ? (
                              <span className="text-sky-600 dark:text-sky-400 font-semibold">
                                {dayReading.totalKwh.toFixed(2)} kWh
                                <span className="text-slate-500 font-normal">
                                  {' '}
                                  (€ {dayReading.estimatedCostEur.toFixed(2)})
                                </span>
                              </span>
                            ) : (
                              <span className="text-slate-400 dark:text-slate-500">—</span>
                            )}
                          </td>
                          {!readOnly && (
                            <td className="py-2.5 px-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => openEditSessionModal(log)}
                                  aria-label="Modifica sessione"
                                  title="Modifica"
                                  className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPendingDeleteLog(log)}
                                  aria-label="Elimina sessione"
                                  title="Elimina"
                                  className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <NeaSmartGuideNote />
          </section>
        )}

        {showAristonSection && (
          <section
            className={`${
              aristonAndNeaAdjacent ? 'lg:col-span-1' : 'lg:col-span-2'
            } bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 space-y-5 shadow-xs dark:shadow-none ${
              readOnly ? 'pointer-events-none opacity-85' : ''
            }`}
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Pompa di Calore Ariston
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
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
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Modalità operativa
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl">
                  {ARISTON_MODES.map((m) => (
                    <button
                      key={m.value}
                      type="button"
                      disabled={saving}
                      onClick={() => {
                        const nextFlow =
                          m.value === 'raffrescamento'
                            ? Math.min(config.floorFlowTemp, 19)
                            : m.value === 'riscaldamento'
                              ? Math.max(config.floorFlowTemp, 32)
                              : config.floorFlowTemp;
                        applyChange({ aristonMode: m.value, floorFlowTemp: nextFlow });
                      }}
                      className={`min-h-[44px] md:min-h-[36px] px-3 py-2 text-xs rounded-lg transition-colors whitespace-nowrap active:scale-[0.98] ${
                        config.aristonMode === m.value
                          ? 'bg-brand-600 text-white dark:bg-brand-400 dark:text-slate-950 font-semibold'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 font-medium'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Profilo energetico
                </label>
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl">
                  {ARISTON_PROFILES.map((p) => (
                    <button
                      key={p.value}
                      type="button"
                      disabled={saving}
                      onClick={() => applyChange({ aristonProfile: p.value })}
                      className={`min-h-[44px] md:min-h-[36px] px-3 py-2 text-xs rounded-lg transition-colors active:scale-[0.98] ${
                        config.aristonProfile === p.value
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-semibold shadow-xs dark:shadow-none'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 font-medium'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <TouchSliderStepper
                label="Temperatura mandata pavimento"
                value={config.floorFlowTemp}
                unit="°C"
                min={14}
                max={45}
                step={1}
                disabled={saving}
                onCommit={(val) => applyChange({ floorFlowTemp: val })}
              />

              <TouchSliderStepper
                label="Acqua Calda Sanitaria (ACS)"
                value={config.dhwTargetTemp}
                unit="°C"
                min={40}
                max={60}
                step={1}
                disabled={saving}
                onCommit={(val) => applyChange({ dhwTargetTemp: val })}
              />
          </section>
        )}

        {showNeaSmartSection && (
          <section
            className={`${
              aristonAndNeaAdjacent ? 'lg:col-span-1' : 'lg:col-span-2'
            } bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 space-y-5 shadow-xs dark:shadow-none ${
              readOnly ? 'pointer-events-none opacity-85' : ''
            }`}
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Deumidificatore NeaSmart
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  Controllo igrometrico e sicurezza raffrescamento radiante
                </p>
              </div>
                  <Droplets className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" />
                </div>

              {/* Power switch row */}
              <button
                type="button"
                role="switch"
                aria-checked={config.neasmartPower}
                disabled={saving}
                onClick={() => applyChange({ neasmartPower: !config.neasmartPower })}
                className="w-full min-h-[58px] px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 hover:bg-slate-100/70 dark:hover:bg-slate-800/60 flex items-center justify-between gap-4 text-left transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    Stato unità NeaSmart
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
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

              <TouchSliderStepper
                label="Umidità relativa target (UR)"
                value={config.neasmartTargetHumidity}
                unit="%"
                min={40}
                max={65}
                step={1}
                accentTone="sky"
                disabled={saving}
                onCommit={(val) => applyChange({ neasmartTargetHumidity: val })}
              />

              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Velocità ventilazione
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl">
                  {FAN_SPEEDS.map((f) => (
                    <button
                      key={f.value}
                      type="button"
                      disabled={saving}
                      onClick={() => applyChange({ neasmartFanSpeed: f.value })}
                      className={`min-h-[44px] md:min-h-[36px] px-3 py-2 text-xs rounded-lg transition-colors active:scale-[0.98] ${
                        config.neasmartFanSpeed === f.value
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-semibold shadow-xs dark:shadow-none'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 font-medium'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Dew point switch row */}
              <button
                type="button"
                role="switch"
                aria-checked={config.dewPointProtection}
                disabled={saving}
                onClick={() =>
                  applyChange({ dewPointProtection: !config.dewPointProtection })
                }
                className="w-full min-h-[64px] px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 hover:bg-slate-100/70 dark:hover:bg-slate-800/60 flex items-center justify-between gap-4 text-left transition-colors"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      Protezione Punto di Rugiada
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                      Mantiene attiva la deumidificazione durante il raffrescamento a pavimento.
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

              <div className="pt-1 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <Thermometer className="w-4 h-4 shrink-0" />
                <span>Dati sincronizzati in tempo reale su Firestore.</span>
              </div>
          </section>
        )}

        {activeTab === 'neasmart' && (
          <div className="lg:col-span-2">
            <NeaSmartGuideNote defaultOpen />
          </div>
        )}
      </div>
        </>
      )}

      {/* Bottom Sheet / Modal for Create or Edit Climate Session */}
      {sessionModalOpen && !readOnly && (
        <SwipeableSheet
          asForm
          portal
          mobileBreakpoint="sm"
          disabled={submittingLog}
          onSubmit={handleSubmitSession}
          onDismiss={() => setSessionModalOpen(false)}
          backdropClassName="fixed inset-0 z-[85] flex items-end sm:items-center justify-center bg-stone-950/60 dark:bg-black/75 backdrop-blur-sm sm:p-4 animate-sheet-backdrop-in"
          sheetClassName="w-full sm:max-w-2xl max-h-[min(92vh,100%)] flex flex-col bg-white dark:bg-spesa-card border-t sm:border border-slate-200 dark:border-spesa-border-strong rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden animate-sheet-slide-up"
          ariaLabel={editingId ? 'Modifica accensione NeaSmart' : 'Nuova accensione NeaSmart'}
        >
            {/* Mobile grab handle */}
            <div className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0">
              <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-spesa-strong" />
            </div>

            {/* Sticky Header */}
            <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 sm:py-4 border-b border-slate-200 dark:border-spesa-border shrink-0">
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {editingId ? 'Modifica accensione NeaSmart' : 'Nuova accensione NeaSmart'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Data, fasce orarie, temperatura e stanze attive
                </p>
              </div>
              <button
                type="button"
                disabled={submittingLog}
                onClick={() => setSessionModalOpen(false)}
                aria-label="Chiudi finestra"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-5">
              {isModalPresenceMode && (
                <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 px-3.5 py-2.5 text-xs text-emerald-900 dark:text-emerald-100 space-y-0.5">
                  <div className="font-semibold">
                    Logica Presenza / Assenza attiva (dal 14/12/2026)
                  </div>
                  <div className="text-[11px] opacity-90">
                    Nella fascia oraria impostata vige la modalità Presenza; nelle altre ore della giornata vige la modalità Assenza continua.
                  </div>
                </div>
              )}

              {/* Mode selector */}
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Modalità
                </label>
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl">
                  <button
                    type="button"
                    onClick={() => handleSelectModalMode('riscaldamento')}
                    className={`inline-flex items-center justify-center gap-2 min-h-[44px] md:min-h-[38px] px-3 py-2 text-xs rounded-lg transition-colors ${
                      mode === 'riscaldamento'
                        ? 'bg-amber-500 text-slate-950 dark:bg-amber-400 dark:text-slate-950 font-semibold shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 font-medium'
                    }`}
                  >
                    <Flame className="w-4 h-4 shrink-0" />
                    Riscaldamento
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectModalMode('raffrescamento')}
                    className={`inline-flex items-center justify-center gap-2 min-h-[44px] md:min-h-[38px] px-3 py-2 text-xs rounded-lg transition-colors ${
                      mode === 'raffrescamento'
                        ? 'bg-sky-600 text-white dark:bg-sky-400 dark:text-slate-950 font-semibold shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 font-medium'
                    }`}
                  >
                    <Snowflake className="w-4 h-4 shrink-0" />
                    Raffrescamento
                  </button>
                </div>
              </div>

              {/* Date & Legacy Temperature Stepper */}
              <div className={`grid grid-cols-1 ${isModalPresenceMode ? '' : 'sm:grid-cols-2'} gap-4`}>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Data
                  </label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => handleModalDateChange(e.target.value)}
                    className="w-full h-11 md:h-9 px-3 text-base md:text-xs font-mono text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-sky-500"
                  />
                </div>

                {!isModalPresenceMode && (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Temperatura (°C)
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => stepModalTemp(-0.5)}
                        aria-label="Riduci temperatura di 0.5 gradi"
                        className="min-h-[44px] min-w-[44px] md:min-h-[36px] md:min-w-[36px] flex items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-950 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors active:scale-95 shrink-0"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <input
                        type="number"
                        step="0.5"
                        min="14"
                        max="30"
                        required
                        value={targetTemp}
                        onChange={(e) => setTargetTemp(e.target.value)}
                        className="flex-1 min-w-0 h-11 md:h-9 px-3 text-center text-base md:text-sm font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-sky-500"
                      />
                      <button
                        type="button"
                        onClick={() => stepModalTemp(0.5)}
                        aria-label="Aumenta temperatura di 0.5 gradi"
                        className="min-h-[44px] min-w-[44px] md:min-h-[36px] md:min-w-[36px] flex items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-950 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors active:scale-95 shrink-0"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* VMC Max switch */}
              <button
                type="button"
                role="switch"
                aria-checked={vmcMax}
                onClick={() => setVmcMax((v) => !v)}
                className={`w-full min-h-[54px] px-4 py-2.5 rounded-xl border flex items-center justify-between gap-3 text-left transition-colors ${
                  vmcMax
                    ? 'bg-fuchsia-50 dark:bg-fuchsia-500/15 border-fuchsia-300 dark:border-fuchsia-400/50 text-fuchsia-900 dark:text-fuchsia-100'
                    : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Wind
                    className={`w-4 h-4 shrink-0 ${
                      vmcMax ? 'text-fuchsia-600 dark:text-fuchsia-300' : 'text-slate-400'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold">Ventilazione Meccanica (VMC)</div>
                    <div className="text-[11px] opacity-80">
                      {vmcMax ? 'VMC al massimo attiva' : 'VMC normale'}
                    </div>
                  </div>
                </div>
                <span
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                    vmcMax ? 'bg-fuchsia-600 dark:bg-fuchsia-500' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      vmcMax ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </span>
              </button>

              {/* Time Slots */}
              {(() => {
                const allDayModal = isAllDaySlots(timeSlots);
                const absenceOnlyModal = isAbsenceOnlySlots(timeSlots);
                const presenceHoursModal = getTotalSlotsDurationHours(timeSlots);
                const absenceHoursModal = getAbsenceDurationHours(timeSlots);
                return (
                  <div className="space-y-2.5 bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        {isModalPresenceMode ? (
                          <>
                            <strong className="text-slate-900 dark:text-slate-100">
                              Fascia Oraria Presenza
                            </strong>
                            {absenceOnlyModal
                              ? ' · Assenza 24h'
                              : allDayModal
                                ? ' · Presenza 24h'
                                : ` · Pres. ${formatDurationCompact(presenceHoursModal)} / Ass. ${formatDurationCompact(absenceHoursModal)}`}
                          </>
                        ) : (
                          'Fasce orarie'
                        )}
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        {isModalPresenceMode && (
                          <button
                            type="button"
                            onClick={() => {
                              if (absenceOnlyModal) {
                                setTimeSlots(DEFAULT_PRESENCE_SLOTS.map((s) => ({ ...s })));
                              } else {
                                setTimeSlots([{ startTime: 'ASSENZA', endTime: '24H' }]);
                              }
                            }}
                            className={`min-h-[40px] md:min-h-[32px] px-3 py-1.5 text-xs rounded-xl border font-medium transition-colors ${
                              absenceOnlyModal
                                ? 'bg-slate-800 dark:bg-slate-200 border-slate-800 dark:border-slate-200 text-white dark:text-slate-950'
                                : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {absenceOnlyModal ? '✓ Solo Assenza 24h' : 'Solo Assenza 24h'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            if (allDayModal) {
                              setTimeSlots(
                                isModalPresenceMode
                                  ? DEFAULT_PRESENCE_SLOTS.map((s) => ({ ...s }))
                                  : [{ startTime: '09:00', endTime: '20:00' }]
                              );
                            } else {
                              setTimeSlots([{ startTime: '00:00', endTime: '24:00' }]);
                            }
                          }}
                          className={`min-h-[40px] md:min-h-[32px] px-3 py-1.5 text-xs rounded-xl border font-medium transition-colors ${
                            allDayModal
                              ? 'bg-sky-100 dark:bg-sky-500/20 border-sky-400 text-sky-700 dark:text-sky-300'
                              : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {allDayModal
                            ? isModalPresenceMode
                              ? '✓ Presenza 24h'
                              : '✓ 24h Attivo'
                            : isModalPresenceMode
                              ? 'Presenza 24h'
                              : 'Tutto il giorno (24h)'}
                        </button>
                        {!allDayModal && !absenceOnlyModal && timeSlots.length < 6 && (
                          <button
                            type="button"
                            onClick={addExtraSlot}
                            className="inline-flex items-center gap-1 min-h-[40px] md:min-h-[32px] px-3 py-1.5 text-xs rounded-xl border bg-sky-50 dark:bg-sky-500/15 border-sky-300 dark:border-sky-400/40 text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-500/25 font-medium"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Aggiungi fascia
                          </button>
                        )}
                      </div>
                    </div>

                    {absenceOnlyModal && isModalPresenceMode ? (
                      <div className="px-3 py-3 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800/70 border border-slate-300 dark:border-slate-700 rounded-xl text-center">
                        Modalità Assenza attiva 24h su 24 (nessuna fascia Presenza)
                      </div>
                    ) : allDayModal ? (
                      <div className="px-3 py-3 text-xs font-medium text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-500/10 border border-sky-200 dark:border-sky-500/30 rounded-xl text-center">
                        {isModalPresenceMode
                          ? 'Modalità Presenza attiva 24h su 24'
                          : 'Tutto il giorno (24h)'}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {timeSlots.map((slot, idx) => (
                          <div
                            key={idx}
                            className="flex items-center gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2"
                          >
                            <span className="text-[11px] font-mono text-slate-400 shrink-0">
                              #{idx + 1}
                            </span>
                            <input
                              type="time"
                              required
                              value={slot.startTime}
                              onChange={(e) => updateSlot(idx, { startTime: e.target.value })}
                              className="flex-1 min-w-0 h-10 md:h-8 px-2 text-base md:text-xs font-mono text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-sky-500"
                            />
                            <span className="text-slate-400 text-xs">→</span>
                            <input
                              type="time"
                              required
                              value={slot.endTime}
                              onChange={(e) => updateSlot(idx, { endTime: e.target.value })}
                              className="flex-1 min-w-0 h-10 md:h-8 px-2 text-base md:text-xs font-mono text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-sky-500"
                            />
                            {timeSlots.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeSlot(idx)}
                                aria-label={`Rimuovi fascia ${idx + 1}`}
                                className="min-h-[40px] min-w-[40px] md:min-h-[32px] md:min-w-[32px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-500 dark:hover:text-rose-400"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* 6 Rooms & Temperatures */}
              {isModalPresenceMode ? (
                <ClimateRoomTempsEditor
                  mode={mode}
                  rooms={selectedRooms}
                  presenceRoomTemps={presenceRoomTemps}
                  absenceRoomTemps={absenceRoomTemps}
                  onChangeRooms={setSelectedRooms}
                  onChangePresenceTemps={setPresenceRoomTemps}
                  onChangeAbsenceTemps={setAbsenceRoomTemps}
                />
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Stanze attive ({selectedRooms.length} / 6)
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedRooms(
                          selectedRooms.length === HOME_ROOMS.length
                            ? []
                            : HOME_ROOMS.map((r) => r.id)
                        )
                      }
                      className="min-h-[40px] md:min-h-[36px] px-2 text-xs font-medium text-sky-600 dark:text-sky-400 hover:text-sky-700 dark:hover:text-sky-300"
                    >
                      {selectedRooms.length === HOME_ROOMS.length
                        ? 'Deseleziona tutte'
                        : 'Seleziona tutte'}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {HOME_ROOMS.map((room) => {
                      const active = selectedRooms.includes(room.id);
                      return (
                        <button
                          key={room.id}
                          type="button"
                          onClick={() => toggleRoom(room.id)}
                          className={`min-h-[44px] md:min-h-[38px] px-3 py-2 text-xs font-medium rounded-xl border flex items-center justify-between gap-2 transition-colors active:scale-[0.98] ${
                            active
                              ? mode === 'riscaldamento'
                                ? 'bg-amber-50 dark:bg-amber-500/20 border-amber-400 text-amber-900 dark:text-amber-200 font-semibold'
                                : 'bg-sky-50 dark:bg-sky-500/20 border-sky-300 dark:border-sky-500/50 text-sky-800 dark:text-sky-200 font-semibold'
                              : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                          }`}
                        >
                          <span className="truncate">{room.label}</span>
                          {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Notes */}
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Note opzionali
                </label>
                <input
                  type="text"
                  maxLength={240}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Es. prima accensione invernale, deumidificatore attivo..."
                  className="w-full h-11 md:h-9 px-3 text-base md:text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl focus:outline-none focus:border-sky-500"
                />
              </div>
            </div>

            {/* Sticky Footer */}
            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 px-4 sm:px-6 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:pb-3.5 border-t border-slate-200 dark:border-spesa-border bg-slate-50/80 dark:bg-spesa-canvas/60 shrink-0">
              <button
                type="button"
                disabled={submittingLog}
                onClick={() => setSessionModalOpen(false)}
                className="min-h-[44px] md:min-h-[38px] px-4 py-2 text-xs font-medium text-slate-700 dark:text-stone-300 bg-white dark:bg-spesa-subtle border border-slate-200 dark:border-spesa-border-strong hover:bg-slate-100 dark:hover:bg-spesa-control rounded-xl transition-colors"
              >
                Annulla
              </button>
              <button
                type="submit"
                disabled={submittingLog || selectedRooms.length === 0}
                className="inline-flex items-center justify-center gap-2 min-h-[46px] md:min-h-[38px] px-5 py-2 text-xs font-semibold text-white dark:text-slate-950 bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-400 dark:hover:bg-emerald-300 rounded-xl transition-colors disabled:opacity-50"
              >
                <Check className="w-4 h-4 shrink-0" />
                {submittingLog
                  ? 'Salvataggio...'
                  : editingId
                    ? 'Salva modifiche'
                    : 'Salva accensione'}
              </button>
            </div>
        </SwipeableSheet>
      )}

      {/* Responsive Delete Confirmation Sheet */}
      {pendingDeleteLog && (
        <SwipeableSheet
          portal
          mobileBreakpoint="sm"
          disabled={deletingLog}
          onDismiss={() => setPendingDeleteLog(null)}
          backdropClassName="fixed inset-0 z-[85] flex items-end sm:items-center justify-center bg-stone-950/60 dark:bg-black/75 backdrop-blur-sm sm:p-4 animate-sheet-backdrop-in"
          sheetClassName="w-full sm:max-w-md bg-white dark:bg-spesa-card border-t sm:border border-slate-200 dark:border-spesa-border-strong rounded-t-3xl sm:rounded-2xl shadow-2xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5 space-y-4 animate-sheet-slide-up"
          ariaLabel="Conferma eliminazione accensione"
        >
            <div className="sm:hidden pb-1 flex justify-center">
              <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-spesa-strong" />
            </div>

            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-rose-100 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Conferma eliminazione
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Vuoi eliminare l&apos;accensione{' '}
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    {pendingDeleteLog.mode === 'riscaldamento'
                      ? 'Riscaldamento'
                      : 'Raffrescamento'}
                  </span>{' '}
                  del{' '}
                  <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatReadingDate(pendingDeleteLog.date)}
                  </span>{' '}
                  ({isPresenceScheduleSession(pendingDeleteLog)
                    ? `${isAbsenceOnlySlots(getSessionTimeSlots(pendingDeleteLog)) ? 'Solo Assenza 24h' : formatSlotsSummary(getSessionTimeSlots(pendingDeleteLog))} · ${formatRoomTempGroupsCompact(pendingDeleteLog, true)}`
                    : `${formatSlotsSummary(getSessionTimeSlots(pendingDeleteLog))} · ${pendingDeleteLog.targetTemp.toFixed(1)} °C`}
                  )?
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
                onClick={confirmDeleteRow}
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
