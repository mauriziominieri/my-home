import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Flame,
  Minus,
  Pencil,
  Plus,
  Power,
  PowerOff,
  Repeat,
  Snowflake,
  Wind,
  X,
} from 'lucide-react';
import {
  ClimateAutopilotConfig,
  ClimateMode,
  ClimateSession,
  ClimateTimeSlot,
  HOME_ROOMS,
  RoomId,
} from '../types/home';
import {
  formatAutopilotSummary,
  getAutopilotSlots,
  getLocalTodayIso,
} from '../utils/climateAutopilot';
import { formatReadingDate } from '../utils/edistribuzioneCsv';
import {
  formatSlotsCompact,
  getDayEffectiveSlots,
  isAllDaySlots,
  normalizeTimeSlots,
} from '../utils/climateTime';
import { SwipeableSheet } from './SwipeableSheet';

const ROOM_LABELS: Record<RoomId, string> = {
  salone: 'Salone',
  roberta: 'Roberta',
  bagno1: 'Bagno 1',
  matrimoniale: 'Matrimoniale',
  bagno2: 'Bagno 2',
  maurizio: 'Maurizio',
};

export interface ClimateAutopilotInput {
  mode: ClimateMode;
  startTime: string;
  endTime: string;
  timeSlots: ClimateTimeSlot[];
  vmcMax: boolean;
  targetTemp: number;
  rooms: RoomId[];
  startDate: string;
  notes?: string;
}

interface ClimateAutopilotCardProps {
  autopilot: ClimateAutopilotConfig | null;
  todaySessions?: ClimateSession[];
  todayVmcMax?: boolean;
  readOnly?: boolean;
  onActivateAutopilot: (input: ClimateAutopilotInput) => Promise<void>;
  onTurnOffAutopilot: (removeTodayAutoSession: boolean) => Promise<void>;
}

export function ClimateAutopilotCard({
  autopilot,
  todaySessions = [],
  todayVmcMax = false,
  readOnly = false,
  onActivateAutopilot,
  onTurnOffAutopilot,
}: ClimateAutopilotCardProps) {
  const todayIso = getLocalTodayIso();
  const isActive = Boolean(autopilot?.active);

  const effectiveTodayConfig = useMemo<ClimateAutopilotConfig | null>(() => {
    if (!autopilot) return null;
    if (!isActive || todaySessions.length === 0) return autopilot;
    const primary = todaySessions[0];
    const slots = getDayEffectiveSlots(todaySessions);
    const mergedRooms = Array.from(new Set(todaySessions.flatMap((s) => s.rooms)));
    const firstSlot = slots[0] || { startTime: primary.startTime, endTime: primary.endTime };
    const lastSlot = slots[slots.length - 1] || firstSlot;
    return {
      ...autopilot,
      mode: primary.mode,
      startTime: firstSlot.startTime,
      endTime: lastSlot.endTime,
      timeSlots: slots,
      vmcMax: Boolean(todayVmcMax || todaySessions.some((s) => s.vmcMax)),
      targetTemp: primary.targetTemp,
      rooms: mergedRooms.length > 0 ? mergedRooms : autopilot.rooms,
    };
  }, [autopilot, isActive, todaySessions, todayVmcMax]);

  const hasTodayMismatch = useMemo(() => {
    if (!isActive || !autopilot || !effectiveTodayConfig || todaySessions.length === 0) {
      return false;
    }
    const autoSlots = formatSlotsCompact(getAutopilotSlots(autopilot));
    const todaySlots = formatSlotsCompact(getAutopilotSlots(effectiveTodayConfig));
    const autoRooms = [...autopilot.rooms].sort().join(',');
    const todayRooms = [...effectiveTodayConfig.rooms].sort().join(',');
    return (
      autopilot.mode !== effectiveTodayConfig.mode ||
      autoSlots !== todaySlots ||
      Math.abs(autopilot.targetTemp - effectiveTodayConfig.targetTemp) >= 0.05 ||
      autoRooms !== todayRooms ||
      Boolean(autopilot.vmcMax) !== Boolean(effectiveTodayConfig.vmcMax)
    );
  }, [isActive, autopilot, effectiveTodayConfig, todaySessions.length]);

  const displayCfg = effectiveTodayConfig ?? autopilot;

  const [showEditor, setShowEditor] = useState(false);
  const [mode, setMode] = useState<ClimateMode>(displayCfg?.mode || 'riscaldamento');
  const [startDate, setStartDate] = useState<string>(todayIso);
  const [timeSlots, setTimeSlots] = useState<ClimateTimeSlot[]>(
    displayCfg ? getAutopilotSlots(displayCfg) : [{ startTime: '09:00', endTime: '20:00' }]
  );
  const [vmcMax, setVmcMax] = useState<boolean>(Boolean(displayCfg?.vmcMax));
  const [targetTemp, setTargetTemp] = useState<string>(
    displayCfg ? displayCfg.targetTemp.toFixed(1) : '20.0'
  );
  const [rooms, setRooms] = useState<RoomId[]>(
    displayCfg?.rooms?.length
      ? displayCfg.rooms
      : ['salone', 'roberta', 'matrimoniale', 'maurizio']
  );
  const [notes, setNotes] = useState<string>(displayCfg?.notes || '');
  const [saving, setSaving] = useState(false);
  const [turningOff, setTurningOff] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!showEditor && displayCfg) {
      setMode(displayCfg.mode);
      setTimeSlots(getAutopilotSlots(displayCfg));
      setVmcMax(Boolean(displayCfg.vmcMax));
      setTargetTemp(displayCfg.targetTemp.toFixed(1));
      setRooms(displayCfg.rooms);
      setNotes(displayCfg.notes || '');
    }
  }, [displayCfg, showEditor]);

  function openEditorForActivateOrEdit() {
    const base = displayCfg;
    const defaultMode: ClimateMode =
      base?.mode ||
      (new Date().getMonth() + 1 >= 5 && new Date().getMonth() + 1 <= 9
        ? 'raffrescamento'
        : 'riscaldamento');
    setMode(defaultMode);
    setStartDate(todayIso);
    setTimeSlots(
      base ? getAutopilotSlots(base) : [{ startTime: '09:00', endTime: '20:00' }]
    );
    setVmcMax(Boolean(base?.vmcMax));
    setTargetTemp(
      base ? base.targetTemp.toFixed(1) : defaultMode === 'raffrescamento' ? '25.0' : '20.0'
    );
    setRooms(
      base?.rooms?.length ? base.rooms : ['salone', 'roberta', 'matrimoniale', 'maurizio']
    );
    setNotes(base?.notes || '');
    setShowEditor(true);
    setFeedback(null);
  }

  function stepTemp(delta: number) {
    const current = Number.parseFloat(targetTemp.replace(',', '.'));
    const safe = Number.isFinite(current) ? current : 20;
    const next = Math.min(30, Math.max(14, Math.round((safe + delta) * 2) / 2));
    setTargetTemp(next.toFixed(1));
  }

  function toggleRoom(id: RoomId) {
    setRooms((prev) =>
      prev.includes(id) ? prev.filter((r) => r !== id) : [...prev, id]
    );
  }

  function updateSlot(index: number, patch: Partial<ClimateTimeSlot>) {
    setTimeSlots((prev) =>
      prev.map((slot, i) => (i === index ? { ...slot, ...patch } : slot))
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

  function removeSlot(index: number) {
    setTimeSlots((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== index)));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (rooms.length === 0 || !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return;
    const cleanedSlots = normalizeTimeSlots(timeSlots);
    if (cleanedSlots.length === 0) return;
    const tempNum = Number.parseFloat(targetTemp.replace(',', '.'));
    if (!Number.isFinite(tempNum) || tempNum < 14 || tempNum > 30) return;

    const first = cleanedSlots[0];
    const last = cleanedSlots[cleanedSlots.length - 1];

    setSaving(true);
    setFeedback(null);
    try {
      await onActivateAutopilot({
        mode,
        startTime: first.startTime,
        endTime: last.endTime,
        timeSlots: cleanedSlots,
        vmcMax,
        targetTemp: Math.round(tempNum * 10) / 10,
        rooms,
        startDate,
        notes: notes.trim() || undefined,
      });
      setShowEditor(false);
      setFeedback(
        `Impianto acceso dal ${formatReadingDate(startDate)}: questa combinazione verrà copiata automaticamente ogni giorno finché non spegni o modifichi.`
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleSyncTodayToAutopilot() {
    if (!effectiveTodayConfig) return;
    const slots = getAutopilotSlots(effectiveTodayConfig);
    setSaving(true);
    setFeedback(null);
    try {
      await onActivateAutopilot({
        mode: effectiveTodayConfig.mode,
        startTime: slots[0].startTime,
        endTime: slots[slots.length - 1].endTime,
        timeSlots: slots,
        vmcMax: Boolean(effectiveTodayConfig.vmcMax),
        targetTemp: effectiveTodayConfig.targetTemp,
        rooms: effectiveTodayConfig.rooms,
        startDate: todayIso,
        notes: effectiveTodayConfig.notes,
      });
      setFeedback('Combinazione di oggi sincronizzata anche per tutti i giorni successivi.');
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickReenable() {
    if (!autopilot) return;
    const slots = getAutopilotSlots(autopilot);
    setSaving(true);
    setFeedback(null);
    try {
      await onActivateAutopilot({
        mode: autopilot.mode,
        startTime: slots[0].startTime,
        endTime: slots[slots.length - 1].endTime,
        timeSlots: slots,
        vmcMax: Boolean(autopilot.vmcMax),
        targetTemp: autopilot.targetTemp,
        rooms: autopilot.rooms,
        startDate: todayIso,
        notes: autopilot.notes,
      });
      setFeedback(
        `Impianto riacceso da oggi (${formatReadingDate(todayIso)}) con la stessa combinazione.`
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleTurnOff(removeToday: boolean) {
    setTurningOff(true);
    setFeedback(null);
    try {
      await onTurnOffAutopilot(removeToday);
      setShowEditor(false);
      setFeedback(
        removeToday
          ? 'Impianto spento e voce automatica di oggi rimossa. Nessuna copia nei prossimi giorni.'
          : 'Impianto spento: lo storico salvato resta intatto e da domani non verrà più copiata nessuna accensione.'
      );
    } finally {
      setTurningOff(false);
    }
  }

  const allDayActive = isAllDaySlots(timeSlots);

  return (
    <>
      <section
        className={`rounded-2xl border p-4 sm:p-5 space-y-4 transition-colors ${
          isActive
            ? displayCfg?.mode === 'raffrescamento'
              ? 'bg-sky-50/70 dark:bg-sky-500/10 border-sky-200 dark:border-sky-500/35'
              : 'bg-amber-50/70 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/35'
            : 'bg-white dark:bg-spesa-card/95 border-slate-200 dark:border-spesa-border-strong/85 shadow-[0_4px_12px_-3px_rgba(15,23,42,0.09),0_1px_3px_0_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.92)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.52),0_1px_3px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.09)]'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
              {isActive && displayCfg ? (
                <span
                  className={`inline-flex items-center gap-1.5 font-semibold ${
                    displayCfg.mode === 'raffrescamento'
                      ? 'text-sky-700 dark:text-sky-300'
                      : 'text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {displayCfg.mode === 'raffrescamento' ? (
                    <Snowflake className="w-4 h-4 shrink-0" />
                  ) : (
                    <Flame className="w-4 h-4 shrink-0" />
                  )}
                  Impianto acceso
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300">
                  <PowerOff className="w-4 h-4 text-slate-400 shrink-0" />
                  Impianto spento
                </span>
              )}

              <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                ·
              </span>

              <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-400">
                <Repeat className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                {isActive ? 'Copia automatica giornaliera attiva' : 'Ripetizione automatica giornaliera'}
              </span>
            </div>

            {isActive && displayCfg ? (
              <div className="space-y-1.5">
                <div className="text-base sm:text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                  <span className="tabular-nums">{formatAutopilotSummary(displayCfg)}</span>
                  {displayCfg.vmcMax && (
                    <>
                      <span aria-hidden="true" className="mx-1.5 text-slate-300 dark:text-slate-600 font-normal">
                        ·
                      </span>
                      <span className="inline-flex items-center gap-1 text-fuchsia-700 dark:text-fuchsia-300 font-semibold">
                        <Wind className="w-3.5 h-3.5 shrink-0" />
                        VMC Max
                      </span>
                    </>
                  )}
                </div>

                <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  <span>
                    Stanze:{' '}
                    <strong className="font-medium text-slate-900 dark:text-slate-100">
                      {displayCfg.rooms.map((r) => ROOM_LABELS[r] || r).join(', ')}
                    </strong>
                  </span>
                  <span aria-hidden="true" className="mx-1.5 text-slate-300 dark:text-slate-600">
                    ·
                  </span>
                  <span>
                    Attivo dal{' '}
                    <span className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                      {formatReadingDate(displayCfg.startDate)}
                    </span>
                  </span>
                  <span aria-hidden="true" className="mx-1.5 text-slate-300 dark:text-slate-600">
                    ·
                  </span>
                  <span>
                    Applicato fino al{' '}
                    <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-300 font-medium">
                      {formatReadingDate(displayCfg.lastAppliedDate)}
                    </span>
                  </span>
                </div>

                {hasTodayMismatch && !readOnly && (
                  <div className="pt-1.5 flex flex-col sm:flex-row sm:items-center gap-2">
                    <span className="text-xs text-amber-800 dark:text-amber-200">
                      Oggi ({formatReadingDate(todayIso)}) modificato rispetto alla copia automatica ({autopilot?.targetTemp.toFixed(1)} °C).
                    </span>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSyncTodayToAutopilot()}
                      className="w-full sm:w-auto inline-flex items-center justify-center min-h-[44px] sm:min-h-[32px] px-3 py-1.5 text-xs font-semibold bg-emerald-100 hover:bg-emerald-200 dark:bg-emerald-500/20 dark:hover:bg-emerald-500/30 border border-emerald-300 dark:border-emerald-400/40 text-emerald-800 dark:text-emerald-200 rounded-xl transition-colors active:scale-[0.98]"
                    >
                      Copia quella di oggi anche da domani
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed max-w-2xl">
                Imposta qui una combinazione giornaliera (fasce orarie singole o multiple, temperatura, VMC Max e stanze): viene salvata oggi e copiata automaticamente ogni giorno finché non la spegni.
              </p>
            )}
          </div>

          {!readOnly && (
            <div className="flex flex-col sm:flex-row sm:flex-wrap lg:justify-end gap-2 shrink-0">
              {isActive ? (
                <>
                  <button
                    type="button"
                    disabled={saving || turningOff}
                    onClick={openEditorForActivateOrEdit}
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] md:min-h-[38px] px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-xl transition-colors active:scale-[0.98] sm:whitespace-nowrap text-center"
                  >
                    <Pencil className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                    <span>Modifica combinazione</span>
                  </button>
                  <div className="grid grid-cols-2 sm:flex gap-2">
                    <button
                      type="button"
                      disabled={saving || turningOff}
                      onClick={() => void handleTurnOff(false)}
                      title="Ferma la copia automatica da domani lasciando salvata la giornata di oggi"
                      className="min-w-0 inline-flex items-center justify-center gap-1.5 min-h-[44px] md:min-h-[38px] px-2.5 sm:px-3 py-2 text-xs font-semibold text-amber-800 dark:text-amber-200 bg-amber-100/80 hover:bg-amber-200/80 dark:bg-amber-500/15 dark:hover:bg-amber-500/25 border border-amber-300 dark:border-amber-500/35 rounded-xl transition-colors active:scale-[0.98] sm:whitespace-nowrap text-center"
                    >
                      <PowerOff className="w-3.5 h-3.5 shrink-0" />
                      <span>Spegni da domani</span>
                    </button>
                    <button
                      type="button"
                      disabled={saving || turningOff}
                      onClick={() => void handleTurnOff(true)}
                      title="Spegni l'impianto subito e rimuovi la sessione automatica di oggi"
                      className="min-w-0 inline-flex items-center justify-center gap-1.5 min-h-[44px] md:min-h-[38px] px-2.5 sm:px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-200 bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/15 dark:hover:bg-rose-500/25 border border-rose-200 dark:border-rose-500/35 rounded-xl transition-colors active:scale-[0.98] sm:whitespace-nowrap text-center"
                    >
                      <PowerOff className="w-3.5 h-3.5 shrink-0" />
                      <span>Spegni ora</span>
                    </button>
                  </div>
                </>
              ) : (
                <>
                  {autopilot && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleQuickReenable()}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[44px] md:min-h-[38px] px-3.5 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-200 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-500/15 dark:hover:bg-emerald-500/25 border border-emerald-200 dark:border-emerald-500/35 rounded-xl transition-colors active:scale-[0.98]"
                    >
                      <Power className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">
                        Riaccendi ({formatSlotsCompact(getAutopilotSlots(autopilot))},{' '}
                        {autopilot.targetTemp.toFixed(0)}°C)
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={saving}
                    onClick={openEditorForActivateOrEdit}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] md:min-h-[38px] px-4 py-2 text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 dark:text-slate-950 dark:bg-brand-400 dark:hover:bg-brand-300 rounded-xl transition-colors active:scale-[0.98] whitespace-nowrap"
                  >
                    <Power className="w-3.5 h-3.5 shrink-0" />
                    Accendi con combinazione
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {feedback && (
          <div className="bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/35 rounded-xl px-3.5 py-2.5 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{feedback}</span>
          </div>
        )}
      </section>

      {/* Bottom Sheet / Modal Editor for Autopilot */}
      {showEditor && !readOnly && (
        <SwipeableSheet
          asForm
          portal
          mobileBreakpoint="sm"
          disabled={saving}
          onSubmit={handleSubmit}
          onDismiss={() => setShowEditor(false)}
          backdropClassName="fixed inset-0 z-[85] flex items-end sm:items-center justify-center bg-stone-950/60 dark:bg-black/75 backdrop-blur-sm sm:p-4 animate-sheet-backdrop-in"
          sheetClassName="w-full sm:max-w-2xl max-h-[min(92vh,100%)] flex flex-col bg-white dark:bg-spesa-card border-t sm:border border-slate-200 dark:border-spesa-border-strong rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden animate-sheet-slide-up"
          ariaLabel={isActive ? 'Modifica combinazione Autopilot' : 'Accendi Autopilot Clima'}
        >
            {/* Mobile drag handle */}
            <div className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0">
              <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-spesa-strong" />
            </div>

            {/* Sticky Header */}
            <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 sm:py-4 border-b border-slate-200 dark:border-spesa-border shrink-0">
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {isActive ? 'Modifica combinazione Autopilot' : 'Accendi Autopilot Clima'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Copia automatica giornaliera dalla data selezionata
                </p>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => setShowEditor(false)}
                aria-label="Chiudi finestra"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Form Body */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-5">
              {/* Mode selector */}
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Modalità
                </label>
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('riscaldamento');
                      if (Number.parseFloat(targetTemp) > 23) setTargetTemp('20.0');
                    }}
                    className={`inline-flex items-center justify-center gap-2 min-h-[44px] md:min-h-[38px] px-3 py-2 text-xs rounded-lg transition-colors ${
                      mode === 'riscaldamento'
                        ? 'bg-amber-500 text-slate-950 dark:bg-amber-400 dark:text-slate-950 font-semibold shadow-xs'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 font-medium'
                    }`}
                  >
                    <Flame className="w-4 h-4 shrink-0" />
                    Riscaldamento
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('raffrescamento');
                      if (Number.parseFloat(targetTemp) < 23) setTargetTemp('25.0');
                    }}
                    className={`inline-flex items-center justify-center gap-2 min-h-[44px] md:min-h-[38px] px-3 py-2 text-xs rounded-lg transition-colors ${
                      mode === 'raffrescamento'
                        ? 'bg-sky-600 text-white dark:bg-sky-400 dark:text-slate-950 font-semibold shadow-xs'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 font-medium'
                    }`}
                  >
                    <Snowflake className="w-4 h-4 shrink-0" />
                    Raffrescamento
                  </button>
                </div>
              </div>

              {/* Start Date + Temperature Stepper + VMC */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Dal giorno (data inizio)
                  </label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    max={todayIso}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full h-11 md:h-9 px-3 text-base md:text-xs font-mono text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-sky-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Temperatura target (°C)
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => stepTemp(-0.5)}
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
                      onClick={() => stepTemp(0.5)}
                      aria-label="Aumenta temperatura di 0.5 gradi"
                      className="min-h-[44px] min-w-[44px] md:min-h-[36px] md:min-w-[36px] flex items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-950 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors active:scale-95 shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* VMC Max switch row */}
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
                      {vmcMax ? 'Impostata al massimo' : 'Velocità normale'}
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

              {/* Time slots */}
              <div className="space-y-2.5 bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Fasce orarie giornaliere
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (allDayActive) {
                          setTimeSlots([{ startTime: '09:00', endTime: '20:00' }]);
                        } else {
                          setTimeSlots([{ startTime: '00:00', endTime: '24:00' }]);
                        }
                      }}
                      className={`min-h-[42px] md:min-h-[32px] px-3 py-1.5 text-xs rounded-xl border font-medium transition-colors ${
                        allDayActive
                          ? 'bg-sky-100 dark:bg-sky-500/20 border-sky-400 text-sky-700 dark:text-sky-300'
                          : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {allDayActive ? '✓ Tutto il giorno (24h)' : 'Tutto il giorno (24h)'}
                    </button>
                    {!allDayActive && timeSlots.length < 6 && (
                      <button
                        type="button"
                        onClick={addExtraSlot}
                        className="inline-flex items-center gap-1 min-h-[42px] md:min-h-[32px] px-3 py-1.5 text-xs rounded-xl border bg-sky-50 dark:bg-sky-500/15 border-sky-300 dark:border-sky-400/40 text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-500/25 font-medium"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Aggiungi fascia
                      </button>
                    )}
                  </div>
                </div>

                {allDayActive ? (
                  <div className="px-3 py-3 text-xs text-center text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-500/10 border border-sky-200 dark:border-sky-500/30 rounded-xl font-medium">
                    Impianto acceso tutto il giorno (24h)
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
                          className="flex-1 min-w-0 h-11 md:h-8 px-2 text-base md:text-xs font-mono text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-sky-500"
                        />
                        <span className="text-slate-400 dark:text-slate-500 text-xs">→</span>
                        <input
                          type="time"
                          required
                          value={slot.endTime}
                          onChange={(e) => updateSlot(idx, { endTime: e.target.value })}
                          className="flex-1 min-w-0 h-11 md:h-8 px-2 text-base md:text-xs font-mono text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-sky-500"
                        />
                        {timeSlots.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeSlot(idx)}
                            aria-label={`Rimuovi fascia ${idx + 1}`}
                            className="min-h-[44px] min-w-[44px] md:min-h-[36px] md:min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-500 dark:text-slate-500 dark:hover:text-rose-400"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Rooms */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Stanze attive ({rooms.length} / 6)
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setRooms(
                        rooms.length === HOME_ROOMS.length ? [] : HOME_ROOMS.map((r) => r.id)
                      )
                    }
                    className="min-h-[40px] px-2.5 text-xs font-medium text-sky-600 hover:text-sky-700 dark:text-sky-400 dark:hover:text-sky-300"
                  >
                    {rooms.length === HOME_ROOMS.length ? 'Deseleziona tutte' : 'Seleziona tutte'}
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {HOME_ROOMS.map((r) => {
                    const selected = rooms.includes(r.id);
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => toggleRoom(r.id)}
                        className={`min-h-[44px] md:min-h-[38px] px-3 py-2 rounded-xl border text-xs font-medium flex items-center justify-between gap-2 transition-colors active:scale-[0.98] ${
                          selected
                            ? mode === 'raffrescamento'
                              ? 'bg-sky-50 dark:bg-sky-500/20 border-sky-400 text-sky-800 dark:text-sky-200 font-semibold'
                              : 'bg-amber-50 dark:bg-amber-500/20 border-amber-400 text-amber-900 dark:text-amber-200 font-semibold'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                      >
                        <span className="truncate">{r.label}</span>
                        {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Notes */}
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Note opzionali
                </label>
                <input
                  type="text"
                  maxLength={200}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Es. modalità invernale fissa, piano giorno..."
                  className="w-full h-11 md:h-9 px-3 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-sky-500"
                />
              </div>
            </div>

            {/* Sticky Bottom Footer */}
            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 px-4 sm:px-6 pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:pb-3.5 border-t border-slate-200 dark:border-spesa-border bg-slate-50/80 dark:bg-spesa-canvas/60 shrink-0">
              <button
                type="button"
                disabled={saving}
                onClick={() => setShowEditor(false)}
                className="min-h-[44px] md:min-h-[38px] px-4 py-2 text-xs font-medium text-slate-700 dark:text-stone-300 bg-white dark:bg-spesa-subtle border border-slate-200 dark:border-spesa-border-strong hover:bg-slate-100 dark:hover:bg-spesa-control rounded-xl transition-colors"
              >
                Annulla
              </button>
              <button
                type="submit"
                disabled={saving || rooms.length === 0}
                className="inline-flex items-center justify-center gap-2 min-h-[46px] md:min-h-[38px] px-5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 dark:text-slate-950 dark:bg-emerald-400 dark:hover:bg-emerald-300 rounded-xl transition-colors disabled:opacity-50"
              >
                <Power className="w-4 h-4 shrink-0" />
                {saving
                  ? 'Salvataggio...'
                  : isActive
                    ? 'Aggiorna combinazione attiva'
                    : 'Accendi e copia ogni giorno'}
              </button>
            </div>
        </SwipeableSheet>
      )}
    </>
  );
}
