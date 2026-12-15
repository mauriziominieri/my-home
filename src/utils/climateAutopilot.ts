import {
  ClimateAutopilotConfig,
  ClimateMode,
  ClimateRoomTempMap,
  ClimateScheduleKind,
  ClimateSession,
  ClimateTimeSlot,
  HOME_ROOMS,
  HomeArticleRecord,
  RoomId,
} from '../types/home';
import {
  clampClimateTemp,
  computePresenceScheduleSummaryTemp,
  formatDurationCompact,
  formatRoomTempGroupsCompact,
  formatSlotsCompact,
  formatSlotsSummary,
  formatTimeSlotString,
  getAbsenceDurationHours,
  getDefaultRoomTempProfiles,
  getTotalSlotsDurationHours,
  hasRoomTempMap,
  isAbsenceOnlySlots,
  isAllDaySlots,
  isPresenceScheduleDate,
  isPresenceScheduleSession,
  normalizeTimeSlots,
  parseTimeSlotString,
  sanitizeRoomTempMap,
} from './climateTime';

export const SYSTEM_ROOM_CLIMATE_AUTO = '__clima_auto__';
export const CLIMATE_AUTOPILOT_DOC_ID = 'climate_autopilot_state';

const VALID_ROOM_IDS = new Set<RoomId>(HOME_ROOMS.map((r) => r.id));

const ROOM_TO_CODE: Record<RoomId, string> = {
  salone: 's',
  roberta: 'r',
  bagno1: 'b',
  matrimoniale: 'm',
  bagno2: 'd',
  maurizio: 'z',
};

const CODE_TO_ROOM: Record<string, RoomId> = {
  s: 'salone',
  r: 'roberta',
  b: 'bagno1',
  m: 'matrimoniale',
  d: 'bagno2',
  z: 'maurizio',
};

function fmtCompactTemp(t: number): string {
  const clean = clampClimateTemp(t, 20);
  return Number.isInteger(clean) ? String(clean) : clean.toFixed(1);
}

function encodeRoomProfilesSerial(
  rooms: RoomId[],
  presenceRoomTemps?: ClimateRoomTempMap,
  absenceRoomTemps?: ClimateRoomTempMap,
  fallback = 20
): string {
  const activeSet = new Set(rooms);
  const ordered = HOME_ROOMS.map((r) => r.id).filter((id) => activeSet.has(id));
  const items = ordered.map((id) => {
    const code = ROOM_TO_CODE[id];
    const p = clampClimateTemp(presenceRoomTemps?.[id] ?? fallback, fallback);
    const a = clampClimateTemp(absenceRoomTemps?.[id] ?? p, p);
    return Math.abs(p - a) < 0.05
      ? `${code}:${fmtCompactTemp(p)}`
      : `${code}:${fmtCompactTemp(p)}/${fmtCompactTemp(a)}`;
  });
  return `pa|${items.join(',')}`.slice(0, 80);
}

function decodeRoomProfilesSerial(raw: string): {
  rooms: RoomId[];
  presenceRoomTemps: ClimateRoomTempMap;
  absenceRoomTemps: ClimateRoomTempMap;
} | null {
  if (!raw.startsWith('pa|')) return null;
  const body = raw.slice(3).trim();
  if (!body) return null;
  const rooms: RoomId[] = [];
  const presenceRoomTemps: ClimateRoomTempMap = {};
  const absenceRoomTemps: ClimateRoomTempMap = {};
  for (const part of body.split(',')) {
    const [code, temps] = part.split(':');
    const roomId = CODE_TO_ROOM[(code || '').trim()];
    if (!roomId || !temps) continue;
    const [rawP, rawA] = temps.split('/');
    const pNum = Number.parseFloat(rawP);
    if (!Number.isFinite(pNum) || pNum < 14 || pNum > 30) continue;
    const aNum = rawA !== undefined ? Number.parseFloat(rawA) : pNum;
    const safeP = clampClimateTemp(pNum, 20);
    const safeA =
      Number.isFinite(aNum) && aNum >= 14 && aNum <= 30 ? clampClimateTemp(aNum, safeP) : safeP;
    if (!rooms.includes(roomId)) {
      rooms.push(roomId);
    }
    presenceRoomTemps[roomId] = safeP;
    absenceRoomTemps[roomId] = safeA;
  }
  if (rooms.length === 0) return null;
  return { rooms, presenceRoomTemps, absenceRoomTemps };
}

export function getLocalTodayIso(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIso(iso: string, deltaDays: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/**
 * Returns every YYYY-MM-DD from startIso through endIso inclusive (max 366 days safeguard).
 */
export function enumerateIsoDatesInclusive(
  startIso: string,
  endIso: string,
  maxDays = 366
): string[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startIso) || !/^\d{4}-\d{2}-\d{2}$/.test(endIso)) {
    return [];
  }
  if (startIso > endIso) return [];
  const out: string[] = [];
  let cursor = startIso;
  while (cursor <= endIso && out.length < maxDays) {
    out.push(cursor);
    cursor = addDaysIso(cursor, 1);
  }
  return out;
}

export function getAutoClimateDocId(dateIso: string): string {
  return `auto_${dateIso.replace(/[^0-9]/g, '')}`;
}

export function getAutopilotSlots(cfg: {
  startTime: string;
  endTime: string;
  timeSlots?: ClimateTimeSlot[];
}): ClimateTimeSlot[] {
  if (Array.isArray(cfg.timeSlots) && cfg.timeSlots.length > 0) {
    const clean = normalizeTimeSlots(cfg.timeSlots);
    if (clean.length > 0) return clean;
  }
  if ((cfg.startTime || '').toUpperCase() === 'ASSENZA') {
    return [{ startTime: 'ASSENZA', endTime: '24H' }];
  }
  return [{ startTime: cfg.startTime || '09:00', endTime: cfg.endTime || '20:00' }];
}

export function articleToClimateAutopilot(
  article?: HomeArticleRecord
): ClimateAutopilotConfig | null {
  if (!article) return null;
  const mode: ClimateMode =
    article.brand === 'raffrescamento' ? 'raffrescamento' : 'riscaldamento';

  const parts = (article.model || '09:00|20:00|21').split('|');
  let slots: ClimateTimeSlot[] = [];
  let rawTemp = '21';
  let vmcMax = false;
  let explicitScheduleKind: ClimateScheduleKind | undefined;

  // Format v2: "09:00-12:00,15:00-20:00|20.0" or "...|20.0|vmc" or "...|19.4|std|pa"
  if (parts[0]?.includes('-')) {
    slots = parts[0]
      .split(',')
      .map(parseTimeSlotString)
      .filter((s): s is ClimateTimeSlot => Boolean(s));
    rawTemp = parts[1] || '21';
    vmcMax = parts[2] === 'vmc';
    if (parts[3] === 'pa') {
      explicitScheduleKind = 'presenza_assenza';
    }
  } else {
    // Legacy v1: "09:00|20:00|21.0" (+ optional "|vmc")
    const rawStart = parts[0];
    const rawEnd = parts[1];
    rawTemp = parts[2] || '21';
    vmcMax = parts[3] === 'vmc';
    const startTime = /^\d{2}:\d{2}$/.test(rawStart || '') ? rawStart : '09:00';
    const endTime = /^\d{2}:\d{2}$/.test(rawEnd || '') ? rawEnd : '20:00';
    slots = [{ startTime, endTime }];
  }

  const normalizedSlots =
    slots.length > 0 ? normalizeTimeSlots(slots) : [{ startTime: '09:00', endTime: '20:00' }];
  const startTime = normalizedSlots[0].startTime;
  const endTime = normalizedSlots[normalizedSlots.length - 1].endTime;

  const parsedTemp = Number.parseFloat(rawTemp || '21');
  const targetTemp =
    Number.isFinite(parsedTemp) && (parsedTemp === 0 || (parsedTemp >= 14 && parsedTemp <= 30))
      ? Math.round(parsedTemp * 10) / 10
      : 21;

  const decodedPA = decodeRoomProfilesSerial(article.serialNumber || '');
  let rooms: RoomId[];
  let presenceRoomTemps: ClimateRoomTempMap | undefined;
  let absenceRoomTemps: ClimateRoomTempMap | undefined;
  let scheduleKind: ClimateScheduleKind | undefined = explicitScheduleKind;

  if (decodedPA) {
    rooms = decodedPA.rooms;
    presenceRoomTemps = decodedPA.presenceRoomTemps;
    absenceRoomTemps = decodedPA.absenceRoomTemps;
    scheduleKind = 'presenza_assenza';
  } else {
    const parsedRooms = (article.serialNumber || '')
      .split(',')
      .map((s) => s.trim() as RoomId)
      .filter((id) => VALID_ROOM_IDS.has(id));
    rooms =
      parsedRooms.length > 0 ? parsedRooms : ['salone', 'roberta', 'matrimoniale', 'maurizio'];
  }

  const startDate = /^\d{4}-\d{2}-\d{2}$/.test(article.purchaseDate || '')
    ? String(article.purchaseDate)
    : getLocalTodayIso();
  const lastAppliedDate = /^\d{4}-\d{2}-\d{2}$/.test(article.warrantyEnd || '')
    ? String(article.warrantyEnd)
    : startDate;

  if (scheduleKind === 'presenza_assenza' && (!presenceRoomTemps || !absenceRoomTemps)) {
    const def = getDefaultRoomTempProfiles(mode, rooms);
    presenceRoomTemps = presenceRoomTemps ?? def.presenceRoomTemps;
    absenceRoomTemps = absenceRoomTemps ?? def.absenceRoomTemps;
  }

  return {
    active: Boolean(article.familyWarranty),
    mode,
    scheduleKind,
    startTime,
    endTime,
    timeSlots: normalizedSlots,
    vmcMax,
    targetTemp,
    presenceRoomTemps,
    absenceRoomTemps,
    rooms,
    startDate,
    lastAppliedDate,
    notes: article.notes?.trim() || undefined,
  };
}

export function climateAutopilotToArticlePayload(
  cfg: ClimateAutopilotConfig
): Omit<HomeArticleRecord, 'id'> {
  const modeLabel = cfg.mode === 'riscaldamento' ? 'Riscaldamento' : 'Raffrescamento';
  const slots = getAutopilotSlots(cfg);
  const slotsEncoded = slots.map(formatTimeSlotString).join(',');
  const isPA = isPresenceScheduleSession(cfg);
  const vmcToken = cfg.vmcMax ? 'vmc' : 'std';
  const scheduleStr = isPA
    ? `${slotsEncoded}|${cfg.targetTemp.toFixed(1)}|${vmcToken}|pa`
    : cfg.vmcMax
      ? `${slotsEncoded}|${cfg.targetTemp.toFixed(1)}|vmc`
      : `${slotsEncoded}|${cfg.targetTemp.toFixed(1)}`;
  const roomsStr = isPA
    ? encodeRoomProfilesSerial(
        cfg.rooms,
        cfg.presenceRoomTemps,
        cfg.absenceRoomTemps,
        cfg.targetTemp
      )
    : cfg.rooms.join(',');
  const specsStr = isPA
    ? `${modeLabel} · Pres. ${formatSlotsCompact(slots)} · ${formatRoomTempGroupsCompact({
        mode: cfg.mode,
        rooms: cfg.rooms,
        targetTemp: cfg.targetTemp,
        presenceRoomTemps: cfg.presenceRoomTemps,
        absenceRoomTemps: cfg.absenceRoomTemps,
      })}${cfg.vmcMax ? ' · VMC Max' : ''}`
    : `${modeLabel} · ${formatSlotsCompact(slots)} · ${cfg.targetTemp.toFixed(1)}°C${
        cfg.vmcMax ? ' · VMC Max' : ''
      }`;
  return {
    name: cfg.active ? `Clima Attivo (${modeLabel})` : 'Clima Spento',
    brand: cfg.mode,
    model: scheduleStr.slice(0, 80),
    category: 'clima',
    room: SYSTEM_ROOM_CLIMATE_AUTO,
    familyWarranty: Boolean(cfg.active),
    purchaseDate: cfg.startDate.slice(0, 20),
    warrantyEnd: cfg.lastAppliedDate.slice(0, 20),
    serialNumber: roomsStr.slice(0, 80),
    specs: specsStr.slice(0, 240),
    notes: cfg.notes ? cfg.notes.trim().slice(0, 240) : undefined,
  };
}

export function buildAutopilotSessionForDate(
  dateIso: string,
  cfg: ClimateAutopilotConfig,
  ownerId: string
): ClimateSession {
  const slots = getAutopilotSlots(cfg);
  const first = slots[0];
  const last = slots[slots.length - 1];
  const isPA =
    isPresenceScheduleDate(dateIso) &&
    (cfg.scheduleKind === 'presenza_assenza' ||
      hasRoomTempMap(cfg.presenceRoomTemps) ||
      hasRoomTempMap(cfg.absenceRoomTemps));

  if (isPA) {
    const defaults = getDefaultRoomTempProfiles(cfg.mode, cfg.rooms);
    const presenceRoomTemps = sanitizeRoomTempMap(
      cfg.presenceRoomTemps,
      cfg.rooms,
      defaults.presenceRoomTemps,
      cfg.targetTemp
    );
    const absenceRoomTemps = sanitizeRoomTempMap(
      cfg.absenceRoomTemps,
      cfg.rooms,
      defaults.absenceRoomTemps,
      cfg.targetTemp
    );
    const summaryTemp = computePresenceScheduleSummaryTemp(
      cfg.rooms,
      presenceRoomTemps,
      absenceRoomTemps,
      slots,
      cfg.targetTemp
    );
    return {
      id: getAutoClimateDocId(dateIso),
      ownerId,
      date: dateIso,
      mode: cfg.mode,
      scheduleKind: 'presenza_assenza',
      startTime: first.startTime,
      endTime: last.endTime,
      timeSlots: slots.length > 1 ? slots.map(formatTimeSlotString) : undefined,
      vmcMax: Boolean(cfg.vmcMax),
      targetTemp: summaryTemp,
      presenceRoomTemps,
      absenceRoomTemps,
      rooms: [...cfg.rooms],
      notes: cfg.notes
        ? `Auto · ${cfg.notes}`.slice(0, 240)
        : 'Combinazione automatica giornaliera',
    };
  }

  return {
    id: getAutoClimateDocId(dateIso),
    ownerId,
    date: dateIso,
    mode: cfg.mode,
    startTime: first.startTime,
    endTime: last.endTime,
    timeSlots: slots.length > 1 ? slots.map(formatTimeSlotString) : undefined,
    vmcMax: Boolean(cfg.vmcMax),
    targetTemp: cfg.targetTemp,
    rooms: [...cfg.rooms],
    notes: cfg.notes
      ? `Auto · ${cfg.notes}`.slice(0, 240)
      : 'Combinazione automatica giornaliera',
  };
}

export function formatAutopilotSummary(cfg: ClimateAutopilotConfig): string {
  const modeStr = cfg.mode === 'riscaldamento' ? 'Riscaldamento' : 'Raffrescamento';
  const slots = getAutopilotSlots(cfg);
  const vmcStr = cfg.vmcMax ? ' · VMC Max' : '';

  if (isPresenceScheduleSession(cfg)) {
    const presHours = formatDurationCompact(getTotalSlotsDurationHours(slots));
    const absHours = formatDurationCompact(getAbsenceDurationHours(slots));
    const fasciaStr = isAbsenceOnlySlots(slots)
      ? 'Solo Assenza (24h)'
      : isAllDaySlots(slots)
        ? 'Presenza 24h'
        : `Presenza ${formatSlotsSummary(slots)}${presHours ? ` (${presHours})` : ''} · Assenza ${absHours}`;
    const tempsStr = formatRoomTempGroupsCompact(
      {
        mode: cfg.mode,
        rooms: cfg.rooms,
        targetTemp: cfg.targetTemp,
        presenceRoomTemps: cfg.presenceRoomTemps,
        absenceRoomTemps: cfg.absenceRoomTemps,
      },
      true
    );
    return `${modeStr} · ${fasciaStr} · ${tempsStr}${vmcStr}`;
  }

  const durationLabel = formatDurationCompact(getTotalSlotsDurationHours(slots));
  const timeStr = isAllDaySlots(slots)
    ? 'Tutto il giorno (24h)'
    : `${formatSlotsSummary(slots)}${durationLabel ? ` (${durationLabel})` : ''}`;
  const tempStr = cfg.targetTemp > 0 ? `${cfg.targetTemp.toFixed(1)} °C` : 'Temp. auto';
  return `${modeStr} · ${timeStr} · ${tempStr}${vmcStr}`;
}
