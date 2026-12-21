// Calcolo astronomico semplificato (NOAA / Spencer) di alba, tramonto e posizione solare per Padova.
export const PADOVA_LAT_DEG = 45.4064;
export const PADOVA_LON_DEG = 11.8768;
export const PADOVA_TIME_ZONE = 'Europe/Rome';

export type PadovaSolarPhase = 'notte' | 'alba' | 'giorno' | 'tramonto';

export interface PadovaSunInfo {
  /** Minuti dalla mezzanotte locale di Padova (0..1439) */
  minuteOfDay: number;
  /** Altezza del sole sull'orizzonte in gradi (-90..+90) */
  elevationDeg: number;
  /** Azimut solare in gradi (0 = Nord, 90 = Est, 180 = Sud, 270 = Ovest) */
  azimuthDeg: number;
  /** Vettore unitario nel sistema 3D della mappa (+X = Est, -X = Ovest, +Z = Sud, -Z = Nord, +Y = Alto) */
  direction: { x: number; y: number; z: number };
  /** Alba locale a Padova in minuti dalla mezzanotte (null solo in casi polari) */
  sunriseMinute: number;
  /** Tramonto locale a Padova in minuti dalla mezzanotte */
  sunsetMinute: number;
  /** Mezzogiorno solare locale in minuti dalla mezzanotte */
  solarNoonMinute: number;
  /** Fase solare qualitativa */
  phase: PadovaSolarPhase;
  /** Fuso orario offset in minuti rispetto a UTC (es. +60 CET, +120 CEST) */
  tzOffsetMinutes: number;
}

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

/** Restituisce l'offset in minuti di Europe/Rome rispetto a UTC per la data indicata (es. +60 inverno, +120 estate). */
export function getRomeOffsetMinutes(date: Date): number {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: PADOVA_TIME_ZONE,
      timeZoneName: 'shortOffset',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const tzPart = parts.find((p) => p.type === 'timeZoneName')?.value ?? '';
    const match = tzPart.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
    if (match) {
      const sign = match[1] === '-' ? -1 : 1;
      const hrs = Number(match[2] || 0);
      const mins = Number(match[3] || 0);
      return sign * (hrs * 60 + mins);
    }
  } catch {
    // fallback sotto
  }
  const m = date.getMonth() + 1;
  return m >= 4 && m <= 10 ? 120 : 60;
}

/** Restituisce il giorno dell'anno (1..366) nella data locale di Padova. */
function getDayOfYearRome(date: Date): number {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: PADOVA_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
  const [yStr, mStr, dStr] = fmt.split('-');
  const y = Number(yStr) || date.getFullYear();
  const m = (Number(mStr) || date.getMonth() + 1) - 1;
  const d = Number(dStr) || date.getDate();
  const start = Date.UTC(y, 0, 1);
  const current = Date.UTC(y, m, d);
  return Math.floor((current - start) / 86400000) + 1;
}

function clampMinute(min: number): number {
  const rounded = Math.round(min);
  return ((rounded % 1440) + 1440) % 1440;
}

export function formatMinuteHHMM(minuteOfDay: number): string {
  const m = clampMinute(minuteOfDay);
  const hh = Math.floor(m / 60);
  const mm = m % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function getCurrentRomeMinute(date: Date = new Date()): number {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: PADOVA_TIME_ZONE,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(date);
    const h = Number(parts.find((p) => p.type === 'hour')?.value ?? 0) % 24;
    const m = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
    return h * 60 + m;
  } catch {
    return date.getHours() * 60 + date.getMinutes();
  }
}

export function getAzimuthCardinalLabel(azimuthDeg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
  const idx = Math.round((((azimuthDeg % 360) + 360) % 360) / 45) % 8;
  return dirs[idx];
}

function computeSolarDeclinationAndEqTime(dayOfYear: number, hourLocal: number): {
  declRad: number;
  eqTimeMin: number;
} {
  // Angolo frazionario dell'anno in radianti (NOAA)
  const gamma = ((2 * Math.PI) / 365) * (dayOfYear - 1 + (hourLocal - 12) / 24);
  const eqTimeMin =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma));
  const declRad =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma);
  return { declRad, eqTimeMin };
}

/** Calcola alba, tramonto, mezzogiorno solare e posizione del sole per Padova nella data/ora indicata. */
export function computePadovaSun(minuteOfDay: number, date: Date = new Date()): PadovaSunInfo {
  const minClamped = Math.max(0, Math.min(1439, minuteOfDay));
  const tzOffsetMinutes = getRomeOffsetMinutes(date);
  const dayOfYear = getDayOfYearRome(date);
  const latRad = PADOVA_LAT_DEG * DEG2RAD;

  // Calcolo alba/tramonto usando il mezzogiorno locale come riferimento
  const noonRef = computeSolarDeclinationAndEqTime(dayOfYear, 12);
  const solarNoonMinute = 720 - 4 * PADOVA_LON_DEG - noonRef.eqTimeMin + tzOffsetMinutes;
  const zenithSunriseRad = 90.833 * DEG2RAD; // include rifrazione atmosferica e semidiametro solare
  const cosHa =
    Math.cos(zenithSunriseRad) / (Math.cos(latRad) * Math.cos(noonRef.declRad)) -
    Math.tan(latRad) * Math.tan(noonRef.declRad);
  const haDeg = Math.acos(Math.max(-1, Math.min(1, cosHa))) * RAD2DEG;
  const sunriseMinute = solarNoonMinute - haDeg * 4;
  const sunsetMinute = solarNoonMinute + haDeg * 4;

  // Calcolo preciso della posizione istantanea a `minClamped`
  const cur = computeSolarDeclinationAndEqTime(dayOfYear, minClamped / 60);
  const timeOffset = cur.eqTimeMin + 4 * PADOVA_LON_DEG - tzOffsetMinutes;
  const trueSolarTime = minClamped + timeOffset;
  const hourAngleDeg = trueSolarTime / 4 - 180;
  const hourAngleRad = hourAngleDeg * DEG2RAD;

  const sinEl = Math.max(
    -1,
    Math.min(
      1,
      Math.sin(latRad) * Math.sin(cur.declRad) +
        Math.cos(latRad) * Math.cos(cur.declRad) * Math.cos(hourAngleRad)
    )
  );
  const elRad = Math.asin(sinEl);
  const cosEl = Math.max(1e-4, Math.cos(elRad));
  const elevationDeg = elRad * RAD2DEG;

  const cosAz = Math.max(
    -1,
    Math.min(1, (Math.sin(cur.declRad) - Math.sin(latRad) * sinEl) / (Math.cos(latRad) * cosEl))
  );
  let azimuthDeg = Math.acos(cosAz) * RAD2DEG;
  if (hourAngleDeg > 0) {
    azimuthDeg = 360 - azimuthDeg;
  }
  const azRad = azimuthDeg * DEG2RAD;

  // Mappatura verso le coordinate 3D dell'appartamento:
  // +X = Est (az=90°), -X = Ovest (az=270°), -Z = Nord (az=0°), +Z = Sud (az=180°), +Y = Alto
  const direction = {
    x: Math.cos(elRad) * Math.sin(azRad),
    y: Math.sin(elRad),
    z: -Math.cos(elRad) * Math.cos(azRad),
  };

  let phase: PadovaSolarPhase;
  if (elevationDeg < -9) {
    phase = 'notte';
  } else if (elevationDeg < 6) {
    phase = hourAngleDeg < 0 ? 'alba' : 'tramonto';
  } else {
    phase = 'giorno';
  }

  return {
    minuteOfDay: minClamped,
    elevationDeg,
    azimuthDeg,
    direction,
    sunriseMinute,
    sunsetMinute,
    solarNoonMinute,
    phase,
    tzOffsetMinutes,
  };
}

/** Minuto consigliato per ciascun preset rapido in base alla data odierna a Padova. */
export function getPadovaPresetMinute(
  preset: 'giorno' | 'pomeriggio' | 'sera' | 'notte',
  date: Date = new Date()
): number {
  const info = computePadovaSun(720, date);
  if (preset === 'giorno') {
    // Mattina con sole chiaramente a Est (~45–60 min dopo l'alba)
    return clampMinute(info.sunriseMinute + 55);
  }
  if (preset === 'pomeriggio') {
    // Metà pomeriggio tra mezzogiorno solare e tramonto (sole a SO)
    return clampMinute(info.solarNoonMinute + (info.sunsetMinute - info.solarNoonMinute) * 0.52);
  }
  if (preset === 'sera') {
    // Tramonto a Ovest (pochi minuti prima del calare effettivo del sole a Padova)
    return clampMinute(info.sunsetMinute - 8);
  }
  return 22 * 60 + 30;
}

/** Deduce la fascia oraria sintetica a partire dal minuto scelto. */
export function inferTimeOfDayFromMinute(
  minuteOfDay: number,
  date: Date = new Date()
): 'giorno' | 'pomeriggio' | 'sera' | 'notte' {
  const info = computePadovaSun(minuteOfDay, date);
  if (info.elevationDeg < -10) return 'notte';
  if (minuteOfDay < info.solarNoonMinute + 30) return 'giorno';
  if (info.elevationDeg > 10) return 'pomeriggio';
  return 'sera';
}
