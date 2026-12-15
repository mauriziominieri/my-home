import {
  ClimateMode,
  ClimateRoomTempMap,
  ClimateScheduleKind,
  ClimateSession,
  ClimateTimeSlot,
  HOME_ROOMS,
  HomeSystemConfig,
  RoomId,
} from '../types/home';

export const PRESENCE_SCHEDULE_START_DATE = '2026-12-14';

export const DEFAULT_PRESENCE_ROOMS: RoomId[] = [
  'salone',
  'roberta',
  'matrimoniale',
  'maurizio',
];

export const DEFAULT_PRESENCE_SLOTS: ClimateTimeSlot[] = [
  { startTime: '10:00', endTime: '16:00' },
];

const ROOM_LABELS: Record<RoomId, string> = {
  salone: 'Salone',
  roberta: 'Roberta',
  bagno1: 'Bagno 1',
  matrimoniale: 'Matrimoniale',
  bagno2: 'Bagno 2',
  maurizio: 'Maurizio',
};

const ROOM_SHORT_LABELS: Record<RoomId, string> = {
  salone: 'Salone',
  roberta: 'Roberta',
  bagno1: 'Bagno 1',
  matrimoniale: 'Matrim.',
  bagno2: 'Bagno 2',
  maurizio: 'Maurizio',
};

export function isPresenceScheduleDate(dateIso?: string): boolean {
  return Boolean(dateIso && dateIso >= PRESENCE_SCHEDULE_START_DATE);
}

export function isAbsenceOnlySession(startTime: string, endTime: string): boolean {
  const s = startTime.trim().toUpperCase();
  const e = endTime.trim().toUpperCase();
  return s === 'ASSENZA' && (e === '24H' || e === 'ASSENZA' || e === '');
}

export function isAllDaySession(startTime: string, endTime: string): boolean {
  const s = startTime.trim();
  const e = endTime.trim();
  return s === '00:00' && (e === '00:00' || e === '24:00');
}

export function parseTimeSlotString(raw: string): ClimateTimeSlot | null {
  const trimmed = raw.trim().toUpperCase();
  if (trimmed === 'ASSENZA-24H' || trimmed === 'ASSENZA') {
    return { startTime: 'ASSENZA', endTime: '24H' };
  }
  const match = raw.trim().match(/^(\d{2}:\d{2})\s*[-–→]\s*(\d{2}:\d{2})$/);
  if (!match) return null;
  return { startTime: match[1], endTime: match[2] };
}

export function formatTimeSlotString(slot: ClimateTimeSlot): string {
  if (isAbsenceOnlySession(slot.startTime, slot.endTime)) {
    return 'ASSENZA-24H';
  }
  return `${slot.startTime}-${slot.endTime}`;
}

export function normalizeTimeSlots(slots: ClimateTimeSlot[]): ClimateTimeSlot[] {
  if (slots.some((s) => isAbsenceOnlySession(s.startTime, s.endTime))) {
    return [{ startTime: 'ASSENZA', endTime: '24H' }];
  }
  const seen = new Set<string>();
  const cleaned: ClimateTimeSlot[] = [];
  for (const s of slots) {
    if (!/^\d{2}:\d{2}$/.test(s.startTime) || !/^\d{2}:\d{2}$/.test(s.endTime)) continue;
    const key = formatTimeSlotString(s);
    if (!seen.has(key)) {
      seen.add(key);
      cleaned.push({ startTime: s.startTime, endTime: s.endTime });
    }
  }
  return cleaned.slice(0, 6);
}

export function getSessionTimeSlots(log: {
  startTime: string;
  endTime: string;
  timeSlots?: string[];
}): ClimateTimeSlot[] {
  if (isAbsenceOnlySession(log.startTime || '', log.endTime || '')) {
    return [{ startTime: 'ASSENZA', endTime: '24H' }];
  }
  if (Array.isArray(log.timeSlots) && log.timeSlots.length > 0) {
    const parsed = log.timeSlots
      .map(parseTimeSlotString)
      .filter((s): s is ClimateTimeSlot => Boolean(s));
    if (parsed.length > 0) return parsed;
  }
  return [{ startTime: log.startTime || '09:00', endTime: log.endTime || '20:00' }];
}

export function isAbsenceOnlySlots(slots: ClimateTimeSlot[]): boolean {
  return slots.length === 1 && isAbsenceOnlySession(slots[0].startTime, slots[0].endTime);
}

export function isAllDaySlots(slots: ClimateTimeSlot[]): boolean {
  return slots.length === 1 && isAllDaySession(slots[0].startTime, slots[0].endTime);
}

export function getDayEffectiveSlots(logs: ClimateSession[]): ClimateTimeSlot[] {
  if (logs.length === 0) return [];
  const all = logs.flatMap((l) => getSessionTimeSlots(l));
  const nonAbsence = all.filter((s) => !isAbsenceOnlySession(s.startTime, s.endTime));
  if (nonAbsence.length === 0 && all.length > 0) {
    return [{ startTime: 'ASSENZA', endTime: '24H' }];
  }
  const normalized = normalizeTimeSlots(nonAbsence.length > 0 ? nonAbsence : all);
  if (normalized.some((s) => isAllDaySession(s.startTime, s.endTime))) {
    return [{ startTime: '00:00', endTime: '24:00' }];
  }
  return normalized.sort((a, b) => a.startTime.localeCompare(b.startTime));
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

export function getSessionDurationHours(startTime: string, endTime: string): number | null {
  if (isAbsenceOnlySession(startTime, endTime)) return 0;
  if (isAllDaySession(startTime, endTime)) return 24;
  const startMin = toMinutes(startTime);
  const endMin = toMinutes(endTime);
  const diff = endMin >= startMin ? endMin - startMin : 24 * 60 - startMin + endMin;
  return diff > 0 ? Math.round((diff / 60) * 10) / 10 : null;
}

export function getTotalSlotsDurationHours(slots: ClimateTimeSlot[]): number | null {
  if (slots.length === 0) return null;
  if (isAbsenceOnlySlots(slots)) return 0;
  if (isAllDaySlots(slots)) return 24;
  let total = 0;
  for (const s of slots) {
    const h = getSessionDurationHours(s.startTime, s.endTime);
    if (h !== null) total += h;
  }
  return total > 0 ? Math.round(total * 10) / 10 : null;
}

export function getAbsenceDurationHours(slots: ClimateTimeSlot[]): number {
  if (isAbsenceOnlySlots(slots)) return 24;
  if (isAllDaySlots(slots)) return 0;
  const pres = getTotalSlotsDurationHours(slots) ?? 0;
  return Math.max(0, Math.round((24 - pres) * 10) / 10);
}

export function formatDurationCompact(hours: number | null): string {
  if (hours === null) return '';
  if (Number.isInteger(hours)) return `${hours}h`;
  return `${hours.toFixed(1).replace('.', ',')}h`;
}

export function formatSlotsSummary(slots: ClimateTimeSlot[]): string {
  if (slots.length === 0) return '';
  if (isAbsenceOnlySlots(slots)) return 'Solo Assenza · 24h';
  if (isAllDaySlots(slots)) return 'Tutto il giorno · 24h';
  return slots.map((s) => `${s.startTime} → ${s.endTime}`).join(' + ');
}

export function formatSlotsCompact(slots: ClimateTimeSlot[]): string {
  if (slots.length === 0) return '';
  if (isAbsenceOnlySlots(slots)) return 'Assenza 24h';
  if (isAllDaySlots(slots)) return '24h';
  return slots.map((s) => `${s.startTime}–${s.endTime}`).join(', ');
}

export function hasRoomTempMap(map?: ClimateRoomTempMap): boolean {
  if (!map || typeof map !== 'object') return false;
  return HOME_ROOMS.some((r) => {
    const v = map[r.id];
    return typeof v === 'number' && Number.isFinite(v) && v >= 14 && v <= 30;
  });
}

export function isPresenceScheduleSession(log: {
  date?: string;
  scheduleKind?: ClimateScheduleKind;
  presenceRoomTemps?: ClimateRoomTempMap;
  absenceRoomTemps?: ClimateRoomTempMap;
}): boolean {
  if (log.scheduleKind === 'presenza_assenza') return true;
  if (hasRoomTempMap(log.presenceRoomTemps) || hasRoomTempMap(log.absenceRoomTemps)) {
    return true;
  }
  return false;
}

export function clampClimateTemp(val: number, fallback = 20): number {
  if (!Number.isFinite(val)) return fallback;
  const clamped = Math.min(30, Math.max(14, val));
  return Math.round(clamped * 2) / 2;
}

export function getDefaultRoomTempProfiles(
  mode: ClimateMode,
  activeRooms?: RoomId[]
): {
  presenceRoomTemps: ClimateRoomTempMap;
  absenceRoomTemps: ClimateRoomTempMap;
} {
  const heatingDefaults: Record<RoomId, { presence: number; absence: number }> = {
    salone: { presence: 20.5, absence: 19.5 },
    roberta: { presence: 20.5, absence: 19.5 },
    bagno1: { presence: 20.5, absence: 19.5 },
    matrimoniale: { presence: 19.0, absence: 19.0 },
    bagno2: { presence: 20.5, absence: 19.5 },
    maurizio: { presence: 19.0, absence: 19.0 },
  };
  const coolingDefaults: Record<RoomId, { presence: number; absence: number }> = {
    salone: { presence: 25.0, absence: 26.5 },
    roberta: { presence: 25.0, absence: 26.5 },
    bagno1: { presence: 25.5, absence: 27.0 },
    matrimoniale: { presence: 25.5, absence: 27.0 },
    bagno2: { presence: 25.5, absence: 27.0 },
    maurizio: { presence: 25.5, absence: 27.0 },
  };
  const table = mode === 'raffrescamento' ? coolingDefaults : heatingDefaults;
  const targetRooms = activeRooms && activeRooms.length > 0 ? activeRooms : HOME_ROOMS.map((r) => r.id);
  const presenceRoomTemps: ClimateRoomTempMap = {};
  const absenceRoomTemps: ClimateRoomTempMap = {};
  for (const id of targetRooms) {
    presenceRoomTemps[id] = table[id].presence;
    absenceRoomTemps[id] = table[id].absence;
  }
  return { presenceRoomTemps, absenceRoomTemps };
}

export function sanitizeRoomTempMap(
  rawMap: ClimateRoomTempMap | undefined,
  rooms: RoomId[],
  fallbackByRoom?: ClimateRoomTempMap,
  fallbackNumber = 20
): ClimateRoomTempMap {
  const out: ClimateRoomTempMap = {};
  for (const r of rooms) {
    const raw = rawMap?.[r];
    const fb = fallbackByRoom?.[r];
    const chosen =
      typeof raw === 'number' && Number.isFinite(raw) && raw >= 14 && raw <= 30
        ? raw
        : typeof fb === 'number' && Number.isFinite(fb) && fb >= 14 && fb <= 30
          ? fb
          : fallbackNumber;
    out[r] = clampClimateTemp(chosen, fallbackNumber);
  }
  return out;
}

export function getSessionRoomTempMaps(log: {
  mode: ClimateMode;
  rooms: RoomId[];
  targetTemp: number;
  presenceRoomTemps?: ClimateRoomTempMap;
  absenceRoomTemps?: ClimateRoomTempMap;
}): {
  presenceRoomTemps: ClimateRoomTempMap;
  absenceRoomTemps: ClimateRoomTempMap;
} {
  const defaults = getDefaultRoomTempProfiles(log.mode, log.rooms);
  const fallbackNum =
    log.targetTemp >= 14 && log.targetTemp <= 30
      ? log.targetTemp
      : log.mode === 'raffrescamento'
        ? 25.0
        : 19.5;
  return {
    presenceRoomTemps: sanitizeRoomTempMap(
      log.presenceRoomTemps,
      log.rooms,
      defaults.presenceRoomTemps,
      fallbackNum
    ),
    absenceRoomTemps: sanitizeRoomTempMap(
      log.absenceRoomTemps,
      log.rooms,
      defaults.absenceRoomTemps,
      fallbackNum
    ),
  };
}

export function computePresenceScheduleSummaryTemp(
  rooms: RoomId[],
  presenceRoomTemps: ClimateRoomTempMap,
  absenceRoomTemps: ClimateRoomTempMap,
  slots?: ClimateTimeSlot[],
  fallback = 19.5
): number {
  if (rooms.length === 0) return fallback;
  let presSum = 0;
  let absSum = 0;
  for (const r of rooms) {
    const p = presenceRoomTemps[r];
    const a = absenceRoomTemps[r];
    presSum += typeof p === 'number' && Number.isFinite(p) ? p : fallback;
    absSum += typeof a === 'number' && Number.isFinite(a) ? a : fallback;
  }
  const presAvg = presSum / rooms.length;
  const absAvg = absSum / rooms.length;
  const presHours = slots ? getTotalSlotsDurationHours(slots) ?? 0 : 6;
  const clampedPres = Math.min(24, Math.max(0, presHours));
  const absHours = 24 - clampedPres;
  const weighted = (presAvg * clampedPres + absAvg * absHours) / 24;
  return Math.round(weighted * 10) / 10;
}

export function formatRoomTempShort(temp: number): string {
  return Number.isInteger(temp) ? `${temp}°` : `${temp.toFixed(1)}°`;
}

export interface RoomTempProfileGroup {
  rooms: RoomId[];
  presenceTemp: number;
  absenceTemp: number;
  isFixed: boolean;
}

export function groupRoomTempProfiles(
  rooms: RoomId[],
  presenceRoomTemps?: ClimateRoomTempMap,
  absenceRoomTemps?: ClimateRoomTempMap,
  fallbackTemp = 19.5
): RoomTempProfileGroup[] {
  const activeSet = new Set(rooms);
  const orderedRooms = HOME_ROOMS.map((r) => r.id).filter((id) => activeSet.has(id));
  const groups = new Map<string, RoomTempProfileGroup>();
  for (const roomId of orderedRooms) {
    const rawPres = presenceRoomTemps?.[roomId];
    const rawAbs = absenceRoomTemps?.[roomId];
    const presenceTemp = clampClimateTemp(
      typeof rawPres === 'number' ? rawPres : fallbackTemp,
      fallbackTemp
    );
    const absenceTemp = clampClimateTemp(
      typeof rawAbs === 'number' ? rawAbs : presenceTemp,
      presenceTemp
    );
    const key = `${presenceTemp.toFixed(1)}/${absenceTemp.toFixed(1)}`;
    const existing = groups.get(key);
    if (existing) {
      existing.rooms.push(roomId);
    } else {
      groups.set(key, {
        rooms: [roomId],
        presenceTemp,
        absenceTemp,
        isFixed: Math.abs(presenceTemp - absenceTemp) < 0.05,
      });
    }
  }
  return Array.from(groups.values());
}

export function formatRoomTempGroupsCompact(
  log: {
    mode: ClimateMode;
    rooms: RoomId[];
    targetTemp: number;
    presenceRoomTemps?: ClimateRoomTempMap;
    absenceRoomTemps?: ClimateRoomTempMap;
  },
  shortLabels = false
): string {
  const { presenceRoomTemps, absenceRoomTemps } = getSessionRoomTempMaps(log);
  const groups = groupRoomTempProfiles(
    log.rooms,
    presenceRoomTemps,
    absenceRoomTemps,
    log.targetTemp
  );
  const labelMap = shortLabels ? ROOM_SHORT_LABELS : ROOM_LABELS;
  return groups
    .map((g) => {
      const names = g.rooms.map((r) => labelMap[r] || r).join(', ');
      if (g.isFixed) {
        return `${names} ${formatRoomTempShort(g.presenceTemp)}`;
      }
      return `${names} ${formatRoomTempShort(g.presenceTemp)}/${formatRoomTempShort(g.absenceTemp)}`;
    })
    .join(' · ');
}

export function formatRoomTempGroupsDetailed(log: {
  mode: ClimateMode;
  rooms: RoomId[];
  targetTemp: number;
  presenceRoomTemps?: ClimateRoomTempMap;
  absenceRoomTemps?: ClimateRoomTempMap;
}): string {
  const { presenceRoomTemps, absenceRoomTemps } = getSessionRoomTempMaps(log);
  const groups = groupRoomTempProfiles(
    log.rooms,
    presenceRoomTemps,
    absenceRoomTemps,
    log.targetTemp
  );
  return groups
    .map((g) => {
      const names = g.rooms.map((r) => ROOM_LABELS[r] || r).join(', ');
      if (g.isFixed) {
        return `${names}: ${formatRoomTempShort(g.presenceTemp)} fissa`;
      }
      return `${names}: Pres. ${formatRoomTempShort(g.presenceTemp)} / Ass. ${formatRoomTempShort(g.absenceTemp)}`;
    })
    .join(' · ');
}

export function roomTempMapsSignature(
  rooms: RoomId[],
  presenceRoomTemps?: ClimateRoomTempMap,
  absenceRoomTemps?: ClimateRoomTempMap,
  fallbackTemp = 19.5
): string {
  const activeSet = new Set(rooms);
  const ordered = HOME_ROOMS.map((r) => r.id).filter((id) => activeSet.has(id));
  return ordered
    .map((id) => {
      const p = clampClimateTemp(
        typeof presenceRoomTemps?.[id] === 'number' ? presenceRoomTemps[id]! : fallbackTemp,
        fallbackTemp
      );
      const a = clampClimateTemp(
        typeof absenceRoomTemps?.[id] === 'number' ? absenceRoomTemps[id]! : p,
        p
      );
      return `${id}:${p.toFixed(1)}/${a.toFixed(1)}`;
    })
    .join(',');
}

export function getComboKey(log: ClimateSession): string {
  const sortedRooms = [...log.rooms].sort();
  const slots = getSessionTimeSlots(log);
  const slotKey = isAbsenceOnlySlots(slots)
    ? 'ASSENZA_24H'
    : isAllDaySlots(slots)
      ? 'ALL_DAY'
      : slots.map((s) => `${s.startTime}-${s.endTime}`).join('+');
  if (isPresenceScheduleSession(log)) {
    const { presenceRoomTemps, absenceRoomTemps } = getSessionRoomTempMaps(log);
    const sig = roomTempMapsSignature(
      sortedRooms,
      presenceRoomTemps,
      absenceRoomTemps,
      log.targetTemp
    );
    return `${log.mode}|PA|${slotKey}|${sig}`;
  }
  return `${log.mode}|${slotKey}|${log.targetTemp.toFixed(1)}|${sortedRooms.join(',')}`;
}

export function getDayComboKey(logs: ClimateSession[]): string {
  if (logs.length === 0) return '__OFF__';
  if (logs.length === 1) return getComboKey(logs[0]);
  const primary = logs[0];
  const sortedRooms = Array.from(new Set(logs.flatMap((l) => l.rooms))).sort();
  const slots = getDayEffectiveSlots(logs);
  const slotKey = isAbsenceOnlySlots(slots)
    ? 'ASSENZA_24H'
    : isAllDaySlots(slots)
      ? 'ALL_DAY'
      : slots.map((s) => `${s.startTime}-${s.endTime}`).join('+');
  if (logs.some((l) => isPresenceScheduleSession(l))) {
    const presenceLog = logs.find((l) => isPresenceScheduleSession(l)) || primary;
    const { presenceRoomTemps, absenceRoomTemps } = getSessionRoomTempMaps({
      ...presenceLog,
      rooms: sortedRooms,
    });
    const sig = roomTempMapsSignature(
      sortedRooms,
      presenceRoomTemps,
      absenceRoomTemps,
      presenceLog.targetTemp
    );
    return `${primary.mode}|PA|${slotKey}|${sig}`;
  }
  return `${primary.mode}|${slotKey}|${primary.targetTemp.toFixed(1)}|${sortedRooms.join(',')}`;
}

export function isVmcAnomalyDate(isoDate: string): boolean {
  const mmdd = isoDate.slice(5, 10);
  return mmdd >= '08-20' && mmdd <= '08-30';
}

export function isVmcMaxForDate(
  isoDate: string,
  vmcDaysMap?: Map<string, boolean>,
  dayLogs?: ClimateSession[]
): boolean {
  if (vmcDaysMap && vmcDaysMap.has(isoDate)) {
    return Boolean(vmcDaysMap.get(isoDate));
  }
  if (dayLogs && dayLogs.some((l) => Boolean(l.vmcMax))) {
    return true;
  }
  return isVmcAnomalyDate(isoDate);
}

export function getRomeDateAndTime(date: Date = new Date()): {
  isoDate: string;
  hhmm: string;
} {
  const dateFmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Rome',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const timeFmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Rome',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return {
    isoDate: dateFmt.format(date),
    hhmm: timeFmt.format(date),
  };
}

export interface LiveClimateStatus {
  isOn: boolean;
  isoDate: string;
  hhmm: string;
  activeSession: ClimateSession | null;
  todaySessions: ClimateSession[];
  modeLabel: string;
  detailLabel: string;
  presencePhase?: 'presenza' | 'assenza';
}

function isTimeInSlot(nowMin: number, slot: ClimateTimeSlot): boolean {
  if (isAbsenceOnlySession(slot.startTime, slot.endTime)) return false;
  if (isAllDaySession(slot.startTime, slot.endTime)) return true;
  const startMin = toMinutes(slot.startTime);
  const endMin = toMinutes(slot.endTime);
  if (endMin >= startMin) {
    return nowMin >= startMin && nowMin < endMin;
  }
  return nowMin >= startMin || nowMin < endMin;
}

export function computeLiveClimateStatus(
  climateLogs: ClimateSession[],
  homeConfig?: HomeSystemConfig,
  nowDate: Date = new Date()
): LiveClimateStatus {
  const { isoDate, hhmm } = getRomeDateAndTime(nowDate);
  const nowMin = toMinutes(hhmm);
  const todaySessions = climateLogs.filter((l) => l.date === isoDate);

  const presenceSession = todaySessions.find((s) => isPresenceScheduleSession(s));
  if (presenceSession) {
    const slots = getDayEffectiveSlots(todaySessions);
    const inPresence =
      !isAbsenceOnlySlots(slots) && slots.some((slot) => isTimeInSlot(nowMin, slot));
    const { presenceRoomTemps, absenceRoomTemps } = getSessionRoomTempMaps(presenceSession);
    const groups = groupRoomTempProfiles(
      presenceSession.rooms,
      presenceRoomTemps,
      absenceRoomTemps,
      presenceSession.targetTemp
    );
    const phaseTempsSummary = groups
      .map((g) => {
        const names = g.rooms.map((r) => ROOM_SHORT_LABELS[r] || r).join(', ');
        const temp = inPresence ? g.presenceTemp : g.absenceTemp;
        return `${names} ${formatRoomTempShort(temp)}`;
      })
      .join(' · ');
    const baseMode =
      presenceSession.mode === 'riscaldamento' ? 'Riscaldamento' : 'Raffrescamento';
    const fascia = formatSlotsCompact(slots);

    if (inPresence) {
      return {
        isOn: true,
        isoDate,
        hhmm,
        activeSession: presenceSession,
        todaySessions,
        modeLabel: `${baseMode} · Presenza`,
        detailLabel: `Modalità Presenza (${fascia}) · ${phaseTempsSummary}`,
        presencePhase: 'presenza',
      };
    }

    const absenceHours = formatDurationCompact(getAbsenceDurationHours(slots));
    return {
      isOn: true,
      isoDate,
      hhmm,
      activeSession: presenceSession,
      todaySessions,
      modeLabel: `${baseMode} · Assenza`,
      detailLabel: isAbsenceOnlySlots(slots)
        ? `Modalità Assenza (24h) · ${phaseTempsSummary}`
        : `Modalità Assenza (fuori fascia ${fascia}, ${absenceHours}) · ${phaseTempsSummary}`,
      presencePhase: 'assenza',
    };
  }

  const activeSession =
    todaySessions.find((s) =>
      getSessionTimeSlots(s).some((slot) => isTimeInSlot(nowMin, slot))
    ) ?? null;

  if (activeSession) {
    const modeLabel =
      activeSession.mode === 'riscaldamento' ? 'Riscaldamento ON' : 'Raffrescamento ON';
    const slots = getDayEffectiveSlots(todaySessions);
    const fascia = formatSlotsCompact(slots);
    const temp =
      activeSession.targetTemp > 0 ? `${activeSession.targetTemp.toFixed(1)} °C` : '? °C';
    return {
      isOn: true,
      isoDate,
      hhmm,
      activeSession,
      todaySessions,
      modeLabel,
      detailLabel: `Attivo oggi (${fascia} · ${temp})`,
    };
  }

  if (todaySessions.length > 0) {
    const slots = getDayEffectiveSlots(todaySessions);
    const fascia = formatSlotsCompact(slots);
    return {
      isOn: false,
      isoDate,
      hhmm,
      activeSession: null,
      todaySessions,
      modeLabel: 'Impianto Spento ORA',
      detailLabel: `Fuori fascia oraria alle ${hhmm} (oggi registrato: ${fascia})`,
    };
  }

  if (homeConfig && (homeConfig.aristonMode === 'riscaldamento' || homeConfig.aristonMode === 'raffrescamento')) {
    return {
      isOn: false,
      isoDate,
      hhmm,
      activeSession: null,
      todaySessions,
      modeLabel: 'Nessuna accensione registrata oggi',
      detailLabel: `Nessuna sessione NeaSmart per oggi (profilo Ariston salvato: ${homeConfig.aristonMode})`,
    };
  }

  return {
    isOn: false,
    isoDate,
    hhmm,
    activeSession: null,
    todaySessions,
    modeLabel: 'Impianto Spento ORA',
    detailLabel: `Clima fermo alle ${hhmm} · ${homeConfig?.aristonMode === 'acs_solo' ? 'Ariston Solo ACS' : 'Standby / Solo ACS'}`,
  };
}
