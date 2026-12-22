import React from 'react';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import {
  ClimateMode,
  ClimateRoomTempMap,
  ClimateTimeSlot,
  HOME_ROOMS,
  RoomId,
} from '../types/home';
import {
  clampClimateTemp,
  DEFAULT_PRESENCE_ROOMS,
  formatDurationCompact,
  formatRoomTempShort,
  getDefaultRoomTempProfiles,
  groupRoomTempProfiles,
  isAbsenceOnlySession,
  isAbsenceOnlySlots,
  isAllDaySession,
  isAllDaySlots,
} from '../utils/climateTime';
import { NeaSmartGuideNote } from './NeaSmartGuideNote';

const ROOM_LABELS: Record<RoomId, string> = {
  salone: 'Salone',
  roberta: 'Roberta',
  bagno1: 'Bagno 1',
  matrimoniale: 'Matrimoniale',
  bagno2: 'Bagno 2',
  maurizio: 'Maurizio',
};

interface MinuteRange {
  start: number;
  end: number;
}

function parseClockMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return Math.max(0, Math.min(1440, h * 60 + m));
}

function formatMinutesLabel(min: number): string {
  const clamped = Math.max(0, Math.min(1440, Math.round(min)));
  if (clamped === 1440) return '24:00';
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function getTimelineRanges(slots: ClimateTimeSlot[]): {
  presenceRanges: MinuteRange[];
  absenceRanges: MinuteRange[];
  presenceMinutes: number;
  absenceMinutes: number;
} {
  if (slots.length === 0 || isAbsenceOnlySlots(slots)) {
    return {
      presenceRanges: [],
      absenceRanges: [{ start: 0, end: 1440 }],
      presenceMinutes: 0,
      absenceMinutes: 1440,
    };
  }
  if (isAllDaySlots(slots)) {
    return {
      presenceRanges: [{ start: 0, end: 1440 }],
      absenceRanges: [],
      presenceMinutes: 1440,
      absenceMinutes: 0,
    };
  }

  const raw: MinuteRange[] = [];
  for (const s of slots) {
    if (isAbsenceOnlySession(s.startTime, s.endTime)) continue;
    if (isAllDaySession(s.startTime, s.endTime)) {
      return {
        presenceRanges: [{ start: 0, end: 1440 }],
        absenceRanges: [],
        presenceMinutes: 1440,
        absenceMinutes: 0,
      };
    }
    const start = parseClockMinutes(s.startTime);
    const end = parseClockMinutes(s.endTime);
    if (end > start) {
      raw.push({ start, end });
    } else if (end < start) {
      raw.push({ start, end: 1440 });
      if (end > 0) raw.push({ start: 0, end });
    }
  }

  raw.sort((a, b) => a.start - b.start || a.end - b.end);
  const merged: MinuteRange[] = [];
  for (const r of raw) {
    const last = merged[merged.length - 1];
    if (last && r.start <= last.end) {
      last.end = Math.max(last.end, r.end);
    } else {
      merged.push({ ...r });
    }
  }

  const absenceRanges: MinuteRange[] = [];
  let cursor = 0;
  for (const r of merged) {
    if (r.start > cursor) {
      absenceRanges.push({ start: cursor, end: r.start });
    }
    cursor = Math.max(cursor, r.end);
  }
  if (cursor < 1440) {
    absenceRanges.push({ start: cursor, end: 1440 });
  }

  const presenceMinutes = merged.reduce((sum, r) => sum + (r.end - r.start), 0);
  const absenceMinutes = Math.max(0, 1440 - presenceMinutes);

  return {
    presenceRanges: merged,
    absenceRanges,
    presenceMinutes,
    absenceMinutes,
  };
}

export function ClimateDayTimeline24h({
  mode,
  slots,
  presenceLabel = 'Presenza',
  absenceLabel = 'Assenza',
  showBreakdown = true,
}: {
  mode: ClimateMode;
  slots: ClimateTimeSlot[];
  presenceLabel?: string;
  absenceLabel?: string;
  showBreakdown?: boolean;
}) {
  const { presenceRanges, absenceRanges, presenceMinutes, absenceMinutes } =
    getTimelineRanges(slots);

  const presHoursStr =
    presenceMinutes === 0
      ? '0h'
      : formatDurationCompact(Math.round((presenceMinutes / 60) * 10) / 10) || '0h';
  const absHoursStr =
    absenceMinutes === 0
      ? '0h'
      : formatDurationCompact(Math.round((absenceMinutes / 60) * 10) / 10) || '0h';

  const activeBarClass =
    mode === 'raffrescamento'
      ? 'bg-sky-500 dark:bg-sky-400'
      : 'bg-amber-500 dark:bg-amber-400';
  const activeTextClass =
    mode === 'raffrescamento'
      ? 'text-sky-700 dark:text-sky-300'
      : 'text-amber-700 dark:text-amber-300';

  return (
    <div className="space-y-2">
      {/* 24h Visual Track */}
      <div className="space-y-1">
        <div
          className="relative h-3 w-full rounded-full bg-slate-200/90 dark:bg-spesa-subtle overflow-hidden"
          role="img"
          aria-label={`${presenceLabel} ${presHoursStr}, ${absenceLabel} ${absHoursStr}`}
        >
          {presenceRanges.map((r, i) => {
            const leftPct = (r.start / 1440) * 100;
            const widthPct = Math.max(0.8, ((r.end - r.start) / 1440) * 100);
            return (
              <div
                key={`${r.start}-${r.end}-${i}`}
                className={`absolute top-0 bottom-0 ${activeBarClass} transition-all duration-200`}
                style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
              />
            );
          })}
          {/* Subtle 6h tick guides */}
          <span className="pointer-events-none absolute top-0 bottom-0 left-1/4 w-px bg-white/45 dark:bg-black/25" />
          <span className="pointer-events-none absolute top-0 bottom-0 left-1/2 w-px bg-white/45 dark:bg-black/25" />
          <span className="pointer-events-none absolute top-0 bottom-0 left-3/4 w-px bg-white/45 dark:bg-black/25" />
        </div>
        <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-slate-400 dark:text-stone-500">
          <span>00</span>
          <span>06</span>
          <span>12</span>
          <span>18</span>
          <span>24</span>
        </div>
      </div>

      {/* Unboxed 2-Column Time Breakdown */}
      {showBreakdown && (
        <div className="grid grid-cols-2 gap-4 pt-0.5">
          <div className="space-y-0.5 min-w-0">
            <div className="flex items-center justify-between gap-2 text-[11.5px]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-stone-100">
                <span className={`w-2 h-2 rounded-[2px] shrink-0 ${activeBarClass}`} />
                {presenceLabel}
              </span>
              <span className={`font-mono font-bold tabular-nums ${activeTextClass}`}>
                {presHoursStr}
              </span>
            </div>
            <div className="text-[11.5px] font-mono tabular-nums text-slate-600 dark:text-stone-300 leading-snug">
              {presenceRanges.length === 0
                ? 'Nessuna fascia'
                : presenceRanges.length === 1 &&
                    presenceRanges[0].start === 0 &&
                    presenceRanges[0].end === 1440
                  ? 'Tutto il giorno'
                  : presenceRanges.map((r, i) => (
                      <div key={i}>
                        {formatMinutesLabel(r.start)} – {formatMinutesLabel(r.end)}
                      </div>
                    ))}
            </div>
          </div>

          <div className="space-y-0.5 min-w-0">
            <div className="flex items-center justify-between gap-2 text-[11.5px]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-stone-300">
                <span className="w-2 h-2 rounded-[2px] bg-slate-300 dark:bg-stone-500 shrink-0" />
                {absenceLabel}
              </span>
              <span className="font-mono font-semibold tabular-nums text-slate-500 dark:text-stone-400">
                {absHoursStr}
              </span>
            </div>
            <div className="text-[11.5px] font-mono tabular-nums text-slate-500 dark:text-stone-400 leading-snug">
              {absenceRanges.length === 0
                ? 'Mai'
                : absenceRanges.length === 1 &&
                    absenceRanges[0].start === 0 &&
                    absenceRanges[0].end === 1440
                  ? 'Tutto il giorno'
                  : absenceRanges.map((r, i) => (
                      <div key={i}>
                        {formatMinutesLabel(r.start)} – {formatMinutesLabel(r.end)}
                      </div>
                    ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function ClimateRoomTempsTable({
  mode,
  rooms,
  presenceRoomTemps,
  absenceRoomTemps,
  fallbackTemp = 19.5,
}: {
  mode: ClimateMode;
  rooms: RoomId[];
  presenceRoomTemps?: ClimateRoomTempMap;
  absenceRoomTemps?: ClimateRoomTempMap;
  fallbackTemp?: number;
}) {
  const activeSet = new Set(rooms);
  const activeRooms = HOME_ROOMS.filter((r) => activeSet.has(r.id));
  const inactiveRooms = HOME_ROOMS.filter((r) => !activeSet.has(r.id));
  if (activeRooms.length === 0) return null;

  const presAccent =
    mode === 'raffrescamento'
      ? 'text-sky-700 dark:text-sky-300'
      : 'text-amber-700 dark:text-amber-300';

  return (
    <div className="space-y-1">
      <div className="grid grid-cols-[1fr_68px_68px] items-center gap-2 pb-1.5 border-b border-slate-200/80 dark:border-spesa-border text-[10.5px] font-medium text-slate-400 dark:text-stone-500">
        <span>Stanza</span>
        <span className="text-right">Assenza</span>
        <span className={`text-right ${presAccent}`}>Presenza</span>
      </div>
      <div className="divide-y divide-slate-100 dark:divide-spesa-border/75">
        {activeRooms.map((room) => {
          const absTemp = clampClimateTemp(
            absenceRoomTemps?.[room.id] ?? presenceRoomTemps?.[room.id] ?? fallbackTemp,
            fallbackTemp
          );
          const presTemp = clampClimateTemp(
            presenceRoomTemps?.[room.id] ?? fallbackTemp,
            fallbackTemp
          );
          const isFixed = Math.abs(absTemp - presTemp) < 0.05;
          return (
            <div
              key={room.id}
              className="grid grid-cols-[1fr_68px_68px] items-center gap-2 py-2"
            >
              <span className="text-[13px] font-medium text-slate-900 dark:text-stone-100 truncate">
                {room.label}
              </span>
              <span
                className={`text-[13px] font-mono tabular-nums text-right ${
                  isFixed
                    ? 'text-slate-400 dark:text-stone-500'
                    : 'text-slate-600 dark:text-stone-300'
                }`}
              >
                {absTemp.toFixed(1)}°
              </span>
              <span
                className={`text-[13px] font-mono font-bold tabular-nums text-right ${presAccent}`}
              >
                {presTemp.toFixed(1)}°
              </span>
            </div>
          );
        })}
      </div>
      {inactiveRooms.length > 0 && (
        <div className="pt-1 text-[11px] text-slate-400 dark:text-stone-500">
          Escluse: {inactiveRooms.map((r) => r.label).join(', ')}
        </div>
      )}
    </div>
  );
}

interface ClimateRoomTempsEditorProps {
  mode: ClimateMode;
  rooms: RoomId[];
  presenceRoomTemps: ClimateRoomTempMap;
  absenceRoomTemps: ClimateRoomTempMap;
  onChangeRooms: (nextRooms: RoomId[]) => void;
  onChangePresenceTemps: (next: ClimateRoomTempMap) => void;
  onChangeAbsenceTemps: (next: ClimateRoomTempMap) => void;
  compact?: boolean;
}

export function ClimateRoomTempsEditor({
  mode,
  rooms,
  presenceRoomTemps,
  absenceRoomTemps,
  onChangeRooms,
  onChangePresenceTemps,
  onChangeAbsenceTemps,
  compact = false,
}: ClimateRoomTempsEditorProps) {
  const defaults = getDefaultRoomTempProfiles(mode);
  const allSelected = rooms.length === HOME_ROOMS.length;

  function toggleRoom(id: RoomId) {
    if (rooms.includes(id)) {
      onChangeRooms(rooms.filter((r) => r !== id));
    } else {
      const nextSet = new Set([...rooms, id]);
      onChangeRooms(HOME_ROOMS.map((r) => r.id).filter((rId) => nextSet.has(rId)));
      if (typeof presenceRoomTemps[id] !== 'number') {
        onChangePresenceTemps({
          ...presenceRoomTemps,
          [id]: defaults.presenceRoomTemps[id] ?? (mode === 'raffrescamento' ? 25.0 : 20.0),
        });
      }
      if (typeof absenceRoomTemps[id] !== 'number') {
        onChangeAbsenceTemps({
          ...absenceRoomTemps,
          [id]: defaults.absenceRoomTemps[id] ?? (mode === 'raffrescamento' ? 26.5 : 19.0),
        });
      }
    }
  }

  function stepRoomTemp(
    id: RoomId,
    kind: 'presence' | 'absence',
    delta: number
  ) {
    const map = kind === 'presence' ? presenceRoomTemps : absenceRoomTemps;
    const setter = kind === 'presence' ? onChangePresenceTemps : onChangeAbsenceTemps;
    const fallback =
      (kind === 'presence'
        ? defaults.presenceRoomTemps[id]
        : defaults.absenceRoomTemps[id]) ?? 20;
    const current = typeof map[id] === 'number' ? map[id]! : fallback;
    const next = clampClimateTemp(current + delta, fallback);
    setter({ ...map, [id]: next });
  }

  function applyHousePreset() {
    const presetProfiles = getDefaultRoomTempProfiles(mode);
    onChangeRooms([...DEFAULT_PRESENCE_ROOMS]);
    onChangePresenceTemps(presetProfiles.presenceRoomTemps);
    onChangeAbsenceTemps(presetProfiles.absenceRoomTemps);
  }

  const switchActiveClass =
    mode === 'raffrescamento' ? 'bg-sky-500 dark:bg-sky-400' : 'bg-amber-500 dark:bg-amber-400';
  const presLabelClass =
    mode === 'raffrescamento'
      ? 'text-sky-700 dark:text-sky-300'
      : 'text-amber-700 dark:text-amber-300';
  const presStepperBg =
    mode === 'raffrescamento'
      ? 'bg-sky-500/10 dark:bg-sky-500/15'
      : 'bg-amber-500/10 dark:bg-amber-500/15';

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs font-semibold text-slate-900 dark:text-stone-100 tabular-nums">
          Stanze ({rooms.length}/{HOME_ROOMS.length})
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={applyHousePreset}
            className="inline-flex items-center gap-1 min-h-[38px] text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-stone-400 dark:hover:text-stone-100 transition-colors whitespace-nowrap"
            title="Ripristina stanze e temperature standard"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
            <span>Preset</span>
          </button>
          <button
            type="button"
            onClick={() =>
              onChangeRooms(allSelected ? [...DEFAULT_PRESENCE_ROOMS] : HOME_ROOMS.map((r) => r.id))
            }
            className={`min-h-[38px] text-xs font-semibold transition-colors whitespace-nowrap ${presLabelClass}`}
          >
            {allSelected ? 'Solo 4' : 'Tutte'}
          </button>
        </div>
      </div>

      {/* Single calm grouped surface with hairline dividers */}
      <div
        className={`rounded-2xl bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border overflow-hidden divide-y divide-slate-100 dark:divide-spesa-border ${
          compact ? '' : 'sm:grid sm:grid-cols-2 sm:divide-y-0'
        }`}
      >
        {HOME_ROOMS.map((room, idx) => {
          const active = rooms.includes(room.id);
          const absTemp = clampClimateTemp(
            absenceRoomTemps[room.id] ?? defaults.absenceRoomTemps[room.id] ?? 19.0,
            19.0
          );
          const presTemp = clampClimateTemp(
            presenceRoomTemps[room.id] ?? defaults.presenceRoomTemps[room.id] ?? 20.5,
            20.5
          );
          const isSame = Math.abs(absTemp - presTemp) < 0.05;

          const desktopGridBorder = compact
            ? ''
            : `${idx >= 2 ? 'sm:border-t sm:border-slate-100 dark:sm:border-spesa-border' : ''} ${
                idx % 2 === 1 ? 'sm:border-l sm:border-slate-100 dark:sm:border-spesa-border' : ''
              }`;

          return (
            <div key={room.id} className={desktopGridBorder}>
              <button
                type="button"
                role="switch"
                aria-checked={active}
                onClick={() => toggleRoom(room.id)}
                className="w-full min-h-[48px] px-3.5 py-2 flex items-center justify-between gap-3 text-left transition-colors active:bg-slate-50 dark:active:bg-spesa-subtle/60"
              >
                <div className="flex items-baseline gap-2 min-w-0">
                  <span
                    className={`text-[13.5px] truncate transition-colors ${
                      active
                        ? 'font-semibold text-slate-900 dark:text-stone-100'
                        : 'font-medium text-slate-400 dark:text-stone-500'
                    }`}
                  >
                    {room.label}
                  </span>
                  {active && (
                    <span className="text-[11px] font-mono tabular-nums text-slate-400 dark:text-stone-500 whitespace-nowrap">
                      {isSame
                        ? `${formatRoomTempShort(presTemp)} fissa`
                        : `${formatRoomTempShort(absTemp)} → ${formatRoomTempShort(presTemp)}`}
                    </span>
                  )}
                </div>

                <span
                  aria-hidden="true"
                  className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ${
                    active ? switchActiveClass : 'bg-slate-200 dark:bg-spesa-control'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform duration-200 ${
                      active ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </span>
              </button>

              {active && (
                <div className="px-3.5 pb-3 pt-0.5 grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <div className="text-[10.5px] font-medium text-slate-500 dark:text-stone-400">
                      Assenza
                    </div>
                    <div className="h-11 rounded-xl bg-slate-100/90 dark:bg-spesa-subtle flex items-center justify-between overflow-hidden">
                      <button
                        type="button"
                        onClick={() => stepRoomTemp(room.id, 'absence', -0.5)}
                        aria-label={`Riduci temperatura Assenza ${room.label}`}
                        className="w-11 h-11 flex items-center justify-center text-slate-600 dark:text-stone-300 active:bg-slate-200 dark:active:bg-spesa-control transition-colors shrink-0"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="text-[13px] font-mono font-semibold tabular-nums text-slate-900 dark:text-stone-100">
                        {absTemp.toFixed(1)}°
                      </span>
                      <button
                        type="button"
                        onClick={() => stepRoomTemp(room.id, 'absence', 0.5)}
                        aria-label={`Aumenta temperatura Assenza ${room.label}`}
                        className="w-11 h-11 flex items-center justify-center text-slate-600 dark:text-stone-300 active:bg-slate-200 dark:active:bg-spesa-control transition-colors shrink-0"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className={`text-[10.5px] font-semibold ${presLabelClass}`}>
                      Presenza
                    </div>
                    <div
                      className={`h-11 rounded-xl ${presStepperBg} flex items-center justify-between overflow-hidden`}
                    >
                      <button
                        type="button"
                        onClick={() => stepRoomTemp(room.id, 'presence', -0.5)}
                        aria-label={`Riduci temperatura Presenza ${room.label}`}
                        className={`w-11 h-11 flex items-center justify-center ${presLabelClass} active:opacity-70 transition-opacity shrink-0`}
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="text-[13px] font-mono font-bold tabular-nums text-slate-900 dark:text-stone-100">
                        {presTemp.toFixed(1)}°
                      </span>
                      <button
                        type="button"
                        onClick={() => stepRoomTemp(room.id, 'presence', 0.5)}
                        aria-label={`Aumenta temperatura Presenza ${room.label}`}
                        className={`w-11 h-11 flex items-center justify-center ${presLabelClass} active:opacity-70 transition-opacity shrink-0`}
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <NeaSmartGuideNote compact />
    </div>
  );
}

export function RoomTempGroupsSummary({
  mode,
  rooms,
  presenceRoomTemps,
  absenceRoomTemps,
  fallbackTemp = 19.5,
  compact = false,
}: {
  mode: ClimateMode;
  rooms: RoomId[];
  presenceRoomTemps?: ClimateRoomTempMap;
  absenceRoomTemps?: ClimateRoomTempMap;
  fallbackTemp?: number;
  compact?: boolean;
}) {
  const groups = groupRoomTempProfiles(
    rooms,
    presenceRoomTemps,
    absenceRoomTemps,
    fallbackTemp
  );
  if (groups.length === 0) return null;

  const presAccent =
    mode === 'raffrescamento'
      ? 'text-sky-700 dark:text-sky-300'
      : 'text-amber-700 dark:text-amber-300';

  return (
    <div
      className={`text-[11.5px] leading-relaxed tabular-nums text-slate-600 dark:text-stone-300 ${
        compact ? 'space-y-0.5' : 'flex flex-wrap items-center gap-x-2.5 gap-y-0.5'
      }`}
    >
      {groups.map((g, i) => {
        const names = g.rooms.map((r) => ROOM_LABELS[r] || r).join(', ');
        return (
          <div key={i} className="inline-flex flex-wrap items-baseline gap-x-1.5">
            {!compact && i > 0 && (
              <span aria-hidden="true" className="text-slate-300 dark:text-stone-600 mr-1">
                ·
              </span>
            )}
            <span className="font-semibold text-slate-800 dark:text-stone-100">{names}</span>
            {g.isFixed ? (
              <span className={`font-mono font-semibold ${presAccent}`}>
                {formatRoomTempShort(g.presenceTemp)} fissa
              </span>
            ) : (
              <span className="font-mono">
                <span className="text-slate-500 dark:text-stone-400">
                  {formatRoomTempShort(g.absenceTemp)}
                </span>
                <span className="mx-1 text-slate-300 dark:text-stone-600">→</span>
                <span className={`font-semibold ${presAccent}`}>
                  {formatRoomTempShort(g.presenceTemp)}
                </span>
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
