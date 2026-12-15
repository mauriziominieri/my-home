import React from 'react';
import { Check, Minus, Plus, RotateCcw } from 'lucide-react';
import {
  ClimateMode,
  ClimateRoomTempMap,
  HOME_ROOMS,
  RoomId,
} from '../types/home';
import {
  clampClimateTemp,
  DEFAULT_PRESENCE_ROOMS,
  formatRoomTempShort,
  getDefaultRoomTempProfiles,
  groupRoomTempProfiles,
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

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
          Stanze &amp; Temperature Assenza / Presenza ({rooms.length} / {HOME_ROOMS.length})
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={applyHousePreset}
            className="inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 text-[11px] font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            title="Ripristina stanze e temperature standard (Salone/Roberta 19.5°→20.5°, Matrimoniale/Maurizio 19°)"
          >
            <RotateCcw className="w-3 h-3 shrink-0" />
            <span>Preset standard</span>
          </button>
          <button
            type="button"
            onClick={() =>
              onChangeRooms(allSelected ? [...DEFAULT_PRESENCE_ROOMS] : HOME_ROOMS.map((r) => r.id))
            }
            className="min-h-[34px] px-2 text-[11px] font-medium text-sky-600 hover:text-sky-700 dark:text-sky-400 dark:hover:text-sky-300"
          >
            {allSelected ? 'Solo 4 principali' : 'Seleziona tutte'}
          </button>
        </div>
      </div>

      <div className={`grid grid-cols-1 ${compact ? '' : 'sm:grid-cols-2'} gap-2`}>
        {HOME_ROOMS.map((room) => {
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

          return (
            <div
              key={room.id}
              className={`rounded-xl border transition-colors p-2.5 space-y-2 ${
                active
                  ? mode === 'raffrescamento'
                    ? 'bg-sky-50/75 dark:bg-sky-500/12 border-sky-300 dark:border-sky-500/40'
                    : 'bg-amber-50/75 dark:bg-amber-500/12 border-amber-300 dark:border-amber-500/40'
                  : 'bg-slate-50/60 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 opacity-65'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => toggleRoom(room.id)}
                  className="flex items-center gap-2 min-h-[32px] text-left min-w-0 flex-1"
                >
                  <span
                    className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                      active
                        ? mode === 'raffrescamento'
                          ? 'bg-sky-600 border-sky-600 text-white'
                          : 'bg-amber-500 border-amber-500 text-slate-950'
                        : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {active && <Check className="w-3.5 h-3.5" />}
                  </span>
                  <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {room.label}
                  </span>
                </button>

                {active && (
                  <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-white/80 dark:bg-slate-900/75 border border-slate-200/70 dark:border-slate-700/70 text-slate-600 dark:text-slate-300 shrink-0 tabular-nums">
                    {isSame
                      ? `${formatRoomTempShort(presTemp)} fissa`
                      : `${formatRoomTempShort(absTemp)} → ${formatRoomTempShort(presTemp)}`}
                  </span>
                )}
              </div>

              {active && (
                <div className="grid grid-cols-2 gap-1.5">
                  {/* Modalità Assenza */}
                  <div className="rounded-lg bg-white/90 dark:bg-slate-900/85 border border-slate-200/80 dark:border-slate-800 p-1.5 space-y-1">
                    <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 text-center">
                      Assenza
                    </div>
                    <div className="flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => stepRoomTemp(room.id, 'absence', -0.5)}
                        aria-label={`Riduci temperatura Assenza ${room.label}`}
                        className="min-h-[34px] min-w-[32px] flex items-center justify-center rounded-md bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 active:scale-95"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="text-xs font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                        {absTemp.toFixed(1)}°
                      </span>
                      <button
                        type="button"
                        onClick={() => stepRoomTemp(room.id, 'absence', 0.5)}
                        aria-label={`Aumenta temperatura Assenza ${room.label}`}
                        className="min-h-[34px] min-w-[32px] flex items-center justify-center rounded-md bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 active:scale-95"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Modalità Presenza */}
                  <div
                    className={`rounded-lg border p-1.5 space-y-1 ${
                      mode === 'raffrescamento'
                        ? 'bg-sky-50/90 dark:bg-sky-950/50 border-sky-200 dark:border-sky-700/50'
                        : 'bg-amber-50/90 dark:bg-amber-950/40 border-amber-200 dark:border-amber-700/50'
                    }`}
                  >
                    <div
                      className={`text-[10px] font-semibold uppercase tracking-wide text-center ${
                        mode === 'raffrescamento'
                          ? 'text-sky-700 dark:text-sky-300'
                          : 'text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      Presenza
                    </div>
                    <div className="flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => stepRoomTemp(room.id, 'presence', -0.5)}
                        aria-label={`Riduci temperatura Presenza ${room.label}`}
                        className="min-h-[34px] min-w-[32px] flex items-center justify-center rounded-md bg-white/90 hover:bg-white dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 active:scale-95"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="text-xs font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                        {presTemp.toFixed(1)}°
                      </span>
                      <button
                        type="button"
                        onClick={() => stepRoomTemp(room.id, 'presence', 0.5)}
                        aria-label={`Aumenta temperatura Presenza ${room.label}`}
                        className="min-h-[34px] min-w-[32px] flex items-center justify-center rounded-md bg-white/90 hover:bg-white dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 active:scale-95"
                      >
                        <Plus className="w-3.5 h-3.5" />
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

  return (
    <div className={`flex flex-wrap gap-1.5 ${compact ? '' : 'pt-0.5'}`}>
      {groups.map((g, i) => {
        const names = g.rooms.map((r) => ROOM_LABELS[r] || r).join(', ');
        return (
          <span
            key={i}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] tabular-nums ${
              mode === 'raffrescamento'
                ? 'bg-sky-50/80 dark:bg-sky-500/10 border-sky-200/80 dark:border-sky-500/25 text-sky-900 dark:text-sky-200'
                : 'bg-amber-50/80 dark:bg-amber-500/10 border-amber-200/80 dark:border-amber-500/25 text-amber-950 dark:text-amber-100'
            }`}
          >
            <span className="font-semibold">{names}:</span>
            {g.isFixed ? (
              <span className="font-mono">{formatRoomTempShort(g.presenceTemp)} (sempre)</span>
            ) : (
              <span className="font-mono">
                Ass. {formatRoomTempShort(g.absenceTemp)} · Pres. {formatRoomTempShort(g.presenceTemp)}
              </span>
            )}
          </span>
        );
      })}
    </div>
  );
}
