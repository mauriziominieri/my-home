import {
  CarProfile,
  HomeArticleRecord,
  HomeDocumentRecord,
  HomeReminderRecord,
  ReminderCategory,
  ReminderNotificationConfig,
} from '../types/home';
import { parseArticleDocumentRef } from './carGroceryStore';

export const SYSTEM_ROOM_REMINDERS = '__promemoria__';
export const REMINDERS_CONFIG_DOC_ID = 'rem_notify_config';

export const REMINDER_CATEGORY_META: Record<
  ReminderCategory,
  { label: string; shortLabel: string; badgeClass: string }
> = {
  auto_manutenzione: {
    label: 'Manutenzione Auto',
    shortLabel: 'Manutenzione',
    badgeClass:
      'bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-500/30',
  },
  auto_pagamento: {
    label: 'Pagamenti & Scadenze Auto',
    shortLabel: 'Pagamenti Auto',
    badgeClass:
      'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/30',
  },
  reso_garanzia: {
    label: 'Resi, Trade-in & Garanzie',
    shortLabel: 'Resi / Garanzie',
    badgeClass:
      'bg-violet-50 dark:bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-200 dark:border-violet-500/30',
  },
  casa_mutuo: {
    label: 'Casa, Mutuo & Contratti',
    shortLabel: 'Casa / Mutuo',
    badgeClass:
      'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-500/30',
  },
  altro: {
    label: 'Altro Promemoria',
    shortLabel: 'Altro',
    badgeClass:
      'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700',
  },
};

export const DEFAULT_REMINDER_NOTIFY_CONFIG: ReminderNotificationConfig = {
  defaultEmail: 'mauminieri@gmail.com',
  whatsappPhone: '',
  callmebotApiKey: '',
  autoEmailOnOpen: false,
};

export function normalizeReminderDateIso(raw?: string): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  const itMatch = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (itMatch) {
    return `${itMatch[3]}-${itMatch[2].padStart(2, '0')}-${itMatch[1].padStart(2, '0')}`;
  }
  return '';
}

export function formatIsoToItDate(iso?: string): string {
  const norm = normalizeReminderDateIso(iso);
  if (!norm) return '—';
  const [y, m, d] = norm.split('-');
  return `${d}/${m}/${y}`;
}

function parseIsoLocalDate(iso: string): Date | null {
  const norm = normalizeReminderDateIso(iso);
  if (!norm) return null;
  const [y, m, d] = norm.split('-').map(Number);
  const dt = new Date(y, m - 1, d, 0, 0, 0, 0);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

function toIsoLocal(dt: Date): string {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDurationToDate(
  startDt: Date,
  years = 0,
  months = 0,
  days = 0
): Date {
  const totalMonths = Math.round(years * 12 + months);
  const target = new Date(startDt.getTime());
  if (totalMonths !== 0) {
    const origDay = target.getDate();
    target.setDate(1);
    target.setMonth(target.getMonth() + totalMonths);
    const maxDaysInMonth = new Date(
      target.getFullYear(),
      target.getMonth() + 1,
      0
    ).getDate();
    target.setDate(Math.min(origDay, maxDaysInMonth));
  }
  if (days !== 0) {
    target.setDate(target.getDate() + Math.round(days));
  }
  return target;
}

function diffDays(fromDt: Date, toDt: Date): number {
  const utcFrom = Date.UTC(fromDt.getFullYear(), fromDt.getMonth(), fromDt.getDate());
  const utcTo = Date.UTC(toDt.getFullYear(), toDt.getMonth(), toDt.getDate());
  return Math.round((utcTo - utcFrom) / 86_400_000);
}

export function isCarInsuranceReminder(
  reminder: Pick<HomeReminderRecord, 'title' | 'category'>
): boolean {
  const titleLower = (reminder.title || '').toLowerCase();
  if (
    reminder.category === 'auto_pagamento' &&
    /(assicurazion|rca|polizza|conte)/i.test(titleLower)
  ) {
    return true;
  }
  return /(assicurazione\s*(auto|rca)|polizza\s*(auto|rca)|rca\s*auto)/i.test(titleLower);
}

export function isCarBatteryReminder(
  reminder: Pick<HomeReminderRecord, 'title' | 'category'>
): boolean {
  const titleLower = (reminder.title || '').toLowerCase();
  if (reminder.category === 'auto_manutenzione' && /\bbatteria\b/i.test(titleLower)) {
    return true;
  }
  return /\bbatteria\b.*\bauto\b|\bauto\b.*\bbatteria\b/i.test(titleLower);
}

export function getReminderRenewButtonMeta(
  reminder: Pick<HomeReminderRecord, 'title' | 'category'>
): {
  shortLabel: string;
  desktopListLabel: string;
  gridLabel: string;
  sheetLabel: string;
  counterWord: string;
  actionPastLabel: string;
  tooltip: string;
} {
  if (isCarInsuranceReminder(reminder)) {
    return {
      shortLabel: 'Rinnovata',
      desktopListLabel: 'Rinnovata',
      gridLabel: 'Rinnovata',
      sheetLabel: 'Rinnovata (nuovo ciclo)...',
      counterWord: 'Rinnovata',
      actionPastLabel: 'rinnovata',
      tooltip: 'Conferma rinnovo assicurazione e inserisci importo/quietanza',
    };
  }
  if (reminder.category === 'auto_manutenzione' || isCarBatteryReminder(reminder)) {
    return {
      shortLabel: 'Sostituita',
      desktopListLabel: 'Sostituita',
      gridLabel: 'Sostituita (nuovo ciclo)',
      sheetLabel: 'Sostituita oggi (nuovo ciclo)',
      counterWord: 'Sostituita',
      actionPastLabel: 'sostituita',
      tooltip: 'Segna sostituita oggi e avvia nuovo ciclo',
    };
  }
  return {
    shortLabel: 'Rinnova',
    desktopListLabel: 'Rinnovato oggi',
    gridLabel: 'Effettuato oggi (nuovo ciclo)',
    sheetLabel: 'Effettuato oggi (nuovo ciclo)',
    counterWord: 'Rinnovato',
    actionPastLabel: 'rinnovato',
    tooltip: 'Segna effettuato oggi e avvia nuovo ciclo',
  };
}

export function formatReminderPaidEur(amount?: number): string {
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0) return '';
  const rounded = Math.round(amount * 100) / 100;
  if (Math.abs(rounded - Math.round(rounded)) < 0.005) {
    return `${Math.round(rounded).toLocaleString('it-IT')} €`;
  }
  return `${rounded.toLocaleString('it-IT', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} €`;
}

export function getLinkedDocumentsForReminder(
  documents: HomeDocumentRecord[] = [],
  reminderId?: string | null,
  excludeDocId?: string
): HomeDocumentRecord[] {
  if (!reminderId) return [];
  return documents.filter((d) => {
    if (excludeDocId && d.id === excludeDocId) return false;
    return parseArticleDocumentRef(d.referenceCode)?.articleId === reminderId;
  });
}

export function addDaysToIso(iso: string, days: number): string {
  const base = parseIsoLocalDate(iso) || new Date();
  return toIsoLocal(addDurationToDate(base, 0, 0, days));
}

export function normalizeTimeHHMM(raw?: string): string {
  if (!raw) return '';
  const m = raw.trim().match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
  if (!m) return '';
  return `${m[1].padStart(2, '0')}:${m[2]}`;
}

export function formatTimeHHMM(dt: Date): string {
  return `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
}

export function computeLocalTargetMs(dateIso: string, timeHHMM?: string): number | undefined {
  const norm = normalizeReminderDateIso(dateIso);
  if (!norm) return undefined;
  const [y, m, d] = norm.split('-').map(Number);
  const normTime = normalizeTimeHHMM(timeHHMM) || '09:00';
  const [hh, mm] = normTime.split(':').map(Number);
  const dt = new Date(y, m - 1, d, hh, mm, 0, 0);
  const ms = dt.getTime();
  return Number.isFinite(ms) ? ms : undefined;
}

export function formatQuickCountdown(targetAtMs: number, nowMs: number): string {
  const diffMs = targetAtMs - nowMs;
  if (diffMs <= 0) {
    const elapsedMin = Math.floor(Math.abs(diffMs) / 60_000);
    if (elapsedMin < 2) return 'Adesso!';
    if (elapsedMin < 60) return `Scattato da ${elapsedMin} min`;
    const hours = Math.floor(elapsedMin / 60);
    const remM = elapsedMin % 60;
    if (hours < 24) {
      return `Scattato da ${hours}h${remM > 0 ? ` ${remM}m` : ''}`;
    }
    const days = Math.floor(hours / 24);
    return `Scattato da ${days} ${days === 1 ? 'giorno' : 'giorni'}`;
  }
  const remMin = Math.ceil(diffMs / 60_000);
  if (remMin < 60) return `Tra ${remMin} min`;
  const hours = Math.floor(remMin / 60);
  const mins = remMin % 60;
  if (hours < 24) {
    return `Tra ${hours}h${mins > 0 ? ` ${mins}m` : ''}`;
  }
  const days = Math.floor(hours / 24);
  const remH = hours % 24;
  return `Tra ${days} ${days === 1 ? 'giorno' : 'giorni'}${remH > 0 ? ` e ${remH}h` : ''}`;
}

export interface ReminderLifecycleInfo {
  startDateIso: string;
  dueDateIso: string;
  warningStartIso: string;
  alertStartIso?: string;
  totalDays: number;
  elapsedDays: number;
  remainingDays: number;
  timeProgressPct: number;
  kmElapsed?: number;
  kmRemaining?: number;
  kmProgressPct?: number;
  effectiveProgressPct: number;
  isInWarningWindow: boolean;
  isOverdue: boolean;
  isQuickTriggered?: boolean;
  needsNotificationToday: boolean;
  durationLabel: string;
  remainingHumanLabel: string;
}

export function formatDurationLabel(
  r: Pick<
    HomeReminderRecord,
    'durationYears' | 'durationMonths' | 'durationDays' | 'customEndDate' | 'isQuick' | 'repeatDaily' | 'dueTime'
  >
): string {
  if (r.isQuick) {
    const timePart = normalizeTimeHHMM(r.dueTime);
    if (r.repeatDaily) {
      return timePart ? `Ogni giorno · ${timePart}` : 'Ripetizione giornaliera';
    }
    return timePart ? `Rapido · ore ${timePart}` : 'Promemoria rapido';
  }
  if (r.customEndDate) return `Scadenza fissa ${formatIsoToItDate(r.customEndDate)}`;
  const y = r.durationYears || 0;
  const m = r.durationMonths || 0;
  const d = r.durationDays || 0;
  const parts: string[] = [];
  if (y > 0) parts.push(`${y} ${y === 1 ? 'anno' : 'anni'}`);
  if (m > 0) parts.push(`${m} ${m === 1 ? 'mese' : 'mesi'}`);
  if (d > 0) parts.push(`${d} ${d === 1 ? 'giorno' : 'giorni'}`);
  return parts.length > 0 ? parts.join(' e ') : '1 anno';
}

export function formatRemainingDaysHuman(days: number): string {
  if (days === 0) return 'Scade oggi';
  const abs = Math.abs(days);
  const years = Math.floor(abs / 365);
  const months = Math.floor((abs % 365) / 30);
  const remDays = abs % 30;
  const chunks: string[] = [];
  if (years > 0) chunks.push(`${years} ${years === 1 ? 'anno' : 'anni'}`);
  if (months > 0) chunks.push(`${months} ${months === 1 ? 'mese' : 'mesi'}`);
  if (years === 0 && (months === 0 || remDays > 0)) {
    chunks.push(`${remDays || abs} ${remDays === 1 ? 'giorno' : 'giorni'}`);
  }
  const text = chunks.slice(0, 2).join(' e ');
  return days < 0 ? `Scaduto da ${text}` : `Mancano ${text}`;
}

export function computeReminderLifecycle(
  reminder: HomeReminderRecord,
  todayIso: string,
  carCurrentKm?: number,
  nowMs: number = Date.now()
): ReminderLifecycleInfo {
  if (reminder.isQuick) {
    const startDt = parseIsoLocalDate(reminder.startDate) || parseIsoLocalDate(todayIso) || new Date();
    const todayDt = parseIsoLocalDate(todayIso) || new Date();
    const alertStartIso =
      normalizeReminderDateIso(reminder.alertStartDate) ||
      normalizeReminderDateIso(reminder.customEndDate) ||
      normalizeReminderDateIso(reminder.startDate) ||
      todayIso;
    const dueDateIso = normalizeReminderDateIso(reminder.customEndDate) || alertStartIso;
    const dueDt = parseIsoLocalDate(dueDateIso) || startDt;
    const dueTime = normalizeTimeHHMM(reminder.dueTime);
    const targetAtMs =
      typeof reminder.targetAtMs === 'number' && Number.isFinite(reminder.targetAtMs)
        ? reminder.targetAtMs
        : computeLocalTargetMs(alertStartIso, dueTime || '09:00');

    const totalDays = Math.max(1, diffDays(startDt, dueDt));
    const elapsedDays = Math.max(0, diffDays(startDt, todayDt));
    const remainingDays = diffDays(todayDt, dueDt);

    const hasStartedDate = todayIso >= alertStartIso;
    const isHourReached = typeof targetAtMs !== 'number' || nowMs >= targetAtMs;
    const isQuickTriggered = !reminder.completed && hasStartedDate && isHourReached;

    let timeProgressPct = 0;
    if (reminder.completed || isQuickTriggered) {
      timeProgressPct = 100;
    } else if (typeof targetAtMs === 'number') {
      const originMs =
        typeof reminder.createdAtMs === 'number' &&
        Number.isFinite(reminder.createdAtMs) &&
        reminder.createdAtMs < targetAtMs
          ? reminder.createdAtMs
          : Math.min(startDt.getTime(), targetAtMs - 3_600_000);
      const span = Math.max(60_000, targetAtMs - originMs);
      timeProgressPct = Math.min(100, Math.max(0, ((nowMs - originMs) / span) * 100));
    }

    const isInWarningWindow = isQuickTriggered && reminder.notifyEnabled;
    const isOverdue = isQuickTriggered && !reminder.repeatDaily;
    const needsNotificationToday =
      isInWarningWindow &&
      (reminder.notifyEmail || reminder.notifyWhatsapp) &&
      (reminder.repeatDaily
        ? reminder.lastNotifiedDate !== todayIso
        : !reminder.lastNotifiedDate);

    let remainingHumanLabel: string;
    if (reminder.completed) {
      remainingHumanLabel = `Completato il ${formatIsoToItDate(reminder.completedDate || todayIso)}`;
    } else if (!hasStartedDate) {
      remainingHumanLabel = `Parte dal ${formatIsoToItDate(alertStartIso)}${dueTime ? ` · ${dueTime}` : ''}`;
    } else if (typeof targetAtMs === 'number' && nowMs < targetAtMs) {
      remainingHumanLabel = `${formatQuickCountdown(targetAtMs, nowMs)}${dueTime ? ` · alle ${dueTime}` : ''}`;
    } else if (reminder.repeatDaily) {
      remainingHumanLabel = `Attivo oggi${dueTime ? ` · dalle ${dueTime}` : ''} · ogni giorno`;
    } else if (typeof targetAtMs === 'number') {
      remainingHumanLabel = `${formatQuickCountdown(targetAtMs, nowMs)}${dueTime ? ` · ${dueTime}` : ''}`;
    } else {
      remainingHumanLabel = 'Avviso attivo';
    }

    return {
      startDateIso: toIsoLocal(startDt),
      dueDateIso,
      warningStartIso: alertStartIso,
      alertStartIso,
      totalDays,
      elapsedDays,
      remainingDays,
      timeProgressPct,
      effectiveProgressPct: timeProgressPct,
      isInWarningWindow,
      isOverdue,
      isQuickTriggered,
      needsNotificationToday,
      durationLabel: formatDurationLabel(reminder),
      remainingHumanLabel,
    };
  }

  const startDt = parseIsoLocalDate(reminder.startDate) || parseIsoLocalDate(todayIso) || new Date();
  const todayDt = parseIsoLocalDate(todayIso) || new Date();
  const explicitEnd = reminder.customEndDate ? parseIsoLocalDate(reminder.customEndDate) : null;
  const dueDt =
    explicitEnd ||
    addDurationToDate(
      startDt,
      reminder.durationYears || 0,
      reminder.durationMonths || 0,
      reminder.durationDays || 0
    );

  const totalDays = Math.max(1, diffDays(startDt, dueDt));
  const elapsedDays = Math.max(0, diffDays(startDt, todayDt));
  const remainingDays = diffDays(todayDt, dueDt);
  const timeProgressPct = Math.min(100, Math.max(0, (elapsedDays / totalDays) * 100));

  const warningStartDt = addDurationToDate(
    dueDt,
    0,
    -(reminder.leadMonths || 0),
    -(reminder.leadDays || 0)
  );
  const warningStartIso = toIsoLocal(warningStartDt);

  let kmElapsed: number | undefined;
  let kmRemaining: number | undefined;
  let kmProgressPct: number | undefined;
  if (
    reminder.trackKm &&
    typeof reminder.intervalKm === 'number' &&
    reminder.intervalKm > 0 &&
    typeof carCurrentKm === 'number'
  ) {
    const baseKm = typeof reminder.startKm === 'number' ? reminder.startKm : carCurrentKm;
    kmElapsed = Math.max(0, Math.round(carCurrentKm - baseKm));
    kmRemaining = Math.round(reminder.intervalKm - kmElapsed);
    kmProgressPct = Math.min(100, Math.max(0, (kmElapsed / reminder.intervalKm) * 100));
  }

  const effectiveProgressPct =
    kmProgressPct !== undefined
      ? Math.max(timeProgressPct, kmProgressPct)
      : timeProgressPct;

  const isKmWarning =
    kmProgressPct !== undefined && reminder.intervalKm
      ? kmProgressPct >= 85 || (kmRemaining !== undefined && kmRemaining <= 1500)
      : false;
  const isKmOverdue = kmRemaining !== undefined && kmRemaining <= 0;

  const isOverdue = !reminder.completed && (remainingDays < 0 || isKmOverdue);
  const isInWarningWindow =
    !reminder.completed &&
    reminder.notifyEnabled &&
    (diffDays(warningStartDt, todayDt) >= 0 || isKmWarning || isOverdue);

  const needsNotificationToday =
    isInWarningWindow &&
    (reminder.notifyEmail || reminder.notifyWhatsapp) &&
    reminder.lastNotifiedDate !== todayIso;

  return {
    startDateIso: toIsoLocal(startDt),
    dueDateIso: toIsoLocal(dueDt),
    warningStartIso,
    totalDays,
    elapsedDays,
    remainingDays,
    timeProgressPct,
    kmElapsed,
    kmRemaining,
    kmProgressPct,
    effectiveProgressPct,
    isInWarningWindow,
    isOverdue,
    needsNotificationToday,
    durationLabel: formatDurationLabel(reminder),
    remainingHumanLabel: reminder.completed
      ? `Completato il ${formatIsoToItDate(reminder.completedDate || todayIso)}`
      : formatRemainingDaysHuman(remainingDays),
  };
}

export function articleToReminderConfig(
  article?: HomeArticleRecord,
  fallbackEmail?: string | null
): ReminderNotificationConfig {
  const base: ReminderNotificationConfig = {
    ...DEFAULT_REMINDER_NOTIFY_CONFIG,
    defaultEmail: fallbackEmail?.trim() || DEFAULT_REMINDER_NOTIFY_CONFIG.defaultEmail,
  };
  if (!article?.manualExtractText) return base;
  try {
    const parsed = JSON.parse(article.manualExtractText) as Partial<ReminderNotificationConfig>;
    const rawStatus = parsed.whatsappBotStatus;
    const whatsappBotStatus =
      rawStatus === 'ok' || rawStatus === 'paused' || rawStatus === 'error' ? rawStatus : undefined;
    return {
      defaultEmail: parsed.defaultEmail?.trim() || base.defaultEmail,
      whatsappPhone: (parsed.whatsappPhone || '').trim(),
      callmebotApiKey: (parsed.callmebotApiKey || '').trim(),
      autoEmailOnOpen: Boolean(parsed.autoEmailOnOpen),
      lastAutoDigestDate: parsed.lastAutoDigestDate || undefined,
      whatsappBotStatus,
      whatsappBotStatusMessage:
        typeof parsed.whatsappBotStatusMessage === 'string'
          ? parsed.whatsappBotStatusMessage.trim().slice(0, 300) || undefined
          : undefined,
      whatsappBotResumeUrl:
        typeof parsed.whatsappBotResumeUrl === 'string' &&
        /^https:\/\/wa\.me\//i.test(parsed.whatsappBotResumeUrl.trim())
          ? parsed.whatsappBotResumeUrl.trim().slice(0, 200)
          : undefined,
      whatsappBotResumePhone:
        typeof parsed.whatsappBotResumePhone === 'string'
          ? parsed.whatsappBotResumePhone.trim().slice(0, 40) || undefined
          : undefined,
      whatsappBotLastCheckedAt:
        typeof parsed.whatsappBotLastCheckedAt === 'number' &&
        Number.isFinite(parsed.whatsappBotLastCheckedAt)
          ? parsed.whatsappBotLastCheckedAt
          : undefined,
      whatsappBotLastErrorHttp:
        typeof parsed.whatsappBotLastErrorHttp === 'number' &&
        Number.isFinite(parsed.whatsappBotLastErrorHttp)
          ? parsed.whatsappBotLastErrorHttp
          : undefined,
    };
  } catch {
    return base;
  }
}

export function reminderConfigToArticlePayload(
  cfg: ReminderNotificationConfig
): Omit<HomeArticleRecord, 'id'> {
  return {
    name: 'Configurazione Notifiche Promemoria',
    brand: 'Sistema',
    model: 'Notifiche',
    category: 'altro',
    room: SYSTEM_ROOM_REMINDERS,
    familyWarranty: Boolean(cfg.autoEmailOnOpen),
    specs: `MAIL:${(cfg.defaultEmail || '').slice(0, 80)}|WA:${(cfg.whatsappPhone || '').slice(0, 24)}`.slice(
      0,
      240
    ),
    manualExtractText: JSON.stringify(cfg).slice(0, 12_000),
  };
}

export function articleToReminder(article: HomeArticleRecord): HomeReminderRecord | null {
  if (article.id === REMINDERS_CONFIG_DOC_ID) return null;
  if (article.manualExtractText) {
    try {
      const parsed = JSON.parse(article.manualExtractText) as Partial<HomeReminderRecord>;
      return {
        id: article.id,
        title: parsed.title || article.name,
        category: (parsed.category as ReminderCategory) || 'altro',
        startDate:
          normalizeReminderDateIso(parsed.startDate) ||
          normalizeReminderDateIso(article.purchaseDate) ||
          toIsoLocal(new Date()),
        durationYears: typeof parsed.durationYears === 'number' ? parsed.durationYears : 1,
        durationMonths: typeof parsed.durationMonths === 'number' ? parsed.durationMonths : 0,
        durationDays: typeof parsed.durationDays === 'number' ? parsed.durationDays : 0,
        customEndDate: normalizeReminderDateIso(parsed.customEndDate) || undefined,
        isQuick: Boolean(parsed.isQuick),
        dueTime: normalizeTimeHHMM(parsed.dueTime) || undefined,
        targetAtMs:
          typeof parsed.targetAtMs === 'number' && Number.isFinite(parsed.targetAtMs)
            ? parsed.targetAtMs
            : undefined,
        createdAtMs:
          typeof parsed.createdAtMs === 'number' && Number.isFinite(parsed.createdAtMs)
            ? parsed.createdAtMs
            : undefined,
        alertStartDate: normalizeReminderDateIso(parsed.alertStartDate) || undefined,
        repeatDaily: Boolean(parsed.repeatDaily),
        trackKm: Boolean(parsed.trackKm),
        startKm: typeof parsed.startKm === 'number' ? parsed.startKm : undefined,
        intervalKm: typeof parsed.intervalKm === 'number' ? parsed.intervalKm : undefined,
        notifyEnabled:
          typeof parsed.notifyEnabled === 'boolean'
            ? parsed.notifyEnabled
            : Boolean(article.familyWarranty),
        leadMonths: typeof parsed.leadMonths === 'number' ? parsed.leadMonths : 1,
        leadDays: typeof parsed.leadDays === 'number' ? parsed.leadDays : 0,
        notifyEmail: parsed.notifyEmail !== false,
        notifyWhatsapp: Boolean(parsed.notifyWhatsapp),
        customEmail: parsed.customEmail || undefined,
        customWhatsappPhone: parsed.customWhatsappPhone || undefined,
        renewable: parsed.renewable !== false,
        completed: Boolean(parsed.completed),
        completedDate: parsed.completedDate || undefined,
        renewalCount: typeof parsed.renewalCount === 'number' ? parsed.renewalCount : 0,
        lastNotifiedDate: parsed.lastNotifiedDate || undefined,
        paidPriceEur:
          typeof parsed.paidPriceEur === 'number' &&
          Number.isFinite(parsed.paidPriceEur) &&
          parsed.paidPriceEur >= 0
            ? Math.round(parsed.paidPriceEur * 100) / 100
            : typeof article.purchasePriceEur === 'number' &&
                Number.isFinite(article.purchasePriceEur) &&
                article.purchasePriceEur >= 0
              ? Math.round(article.purchasePriceEur * 100) / 100
              : undefined,
        bankName:
          typeof parsed.bankName === 'string' && parsed.bankName.trim()
            ? parsed.bankName.trim().slice(0, 80)
            : undefined,
        lastRenewalDate: normalizeReminderDateIso(parsed.lastRenewalDate) || undefined,
        quietanzaDocId:
          typeof parsed.quietanzaDocId === 'string' && parsed.quietanzaDocId.trim()
            ? parsed.quietanzaDocId.trim().slice(0, 80)
            : undefined,
        quietanzaFileKey:
          typeof parsed.quietanzaFileKey === 'string' && parsed.quietanzaFileKey.trim()
            ? parsed.quietanzaFileKey.trim().slice(0, 80)
            : undefined,
        quietanzaFileName:
          typeof parsed.quietanzaFileName === 'string' && parsed.quietanzaFileName.trim()
            ? parsed.quietanzaFileName.trim().slice(0, 140)
            : undefined,
        quietanzaFileMime:
          typeof parsed.quietanzaFileMime === 'string' && parsed.quietanzaFileMime.trim()
            ? parsed.quietanzaFileMime.trim().slice(0, 80)
            : undefined,
        quietanzaFileSize:
          typeof parsed.quietanzaFileSize === 'number' &&
          Number.isFinite(parsed.quietanzaFileSize) &&
          parsed.quietanzaFileSize > 0
            ? Math.round(parsed.quietanzaFileSize)
            : undefined,
        capacityPct:
          typeof parsed.capacityPct === 'number' && Number.isFinite(parsed.capacityPct)
            ? Math.min(100, Math.max(0, Math.round(parsed.capacityPct * 10) / 10))
            : undefined,
        capacityCheckedDate: normalizeReminderDateIso(parsed.capacityCheckedDate) || undefined,
        notes: parsed.notes || article.notes || undefined,
      };
    } catch {
      // fall through
    }
  }
  return {
    id: article.id,
    title: article.name,
    category: 'altro',
    startDate: normalizeReminderDateIso(article.purchaseDate) || toIsoLocal(new Date()),
    durationYears: 1,
    durationMonths: 0,
    durationDays: 0,
    notifyEnabled: Boolean(article.familyWarranty),
    leadMonths: 1,
    leadDays: 0,
    notifyEmail: true,
    notifyWhatsapp: false,
    renewable: true,
    completed: false,
    paidPriceEur:
      typeof article.purchasePriceEur === 'number' &&
      Number.isFinite(article.purchasePriceEur) &&
      article.purchasePriceEur >= 0
        ? Math.round(article.purchasePriceEur * 100) / 100
        : undefined,
    notes: article.notes || undefined,
  };
}

export function reminderToArticlePayload(
  reminder: Omit<HomeReminderRecord, 'id'>
): Omit<HomeArticleRecord, 'id'> {
  const startIso = normalizeReminderDateIso(reminder.startDate) || toIsoLocal(new Date());
  const dueIso = computeReminderLifecycle({ ...reminder, id: 'preview', startDate: startIso }, startIso).dueDateIso;
  const cleanPaid =
    typeof reminder.paidPriceEur === 'number' &&
    Number.isFinite(reminder.paidPriceEur) &&
    reminder.paidPriceEur >= 0
      ? Math.min(1_000_000, Math.round(reminder.paidPriceEur * 100) / 100)
      : undefined;
  const cleanBank = reminder.bankName?.trim().slice(0, 80) || undefined;
  const normalizedReminder: Omit<HomeReminderRecord, 'id'> = {
    ...reminder,
    startDate: startIso,
    paidPriceEur: cleanPaid,
    bankName: cleanBank,
    lastRenewalDate: normalizeReminderDateIso(reminder.lastRenewalDate) || undefined,
    quietanzaDocId: reminder.quietanzaDocId?.trim() || undefined,
    quietanzaFileKey: reminder.quietanzaFileKey?.trim() || undefined,
    quietanzaFileName: reminder.quietanzaFileName?.trim() || undefined,
    quietanzaFileMime: reminder.quietanzaFileMime?.trim() || undefined,
    quietanzaFileSize:
      typeof reminder.quietanzaFileSize === 'number' &&
      Number.isFinite(reminder.quietanzaFileSize) &&
      reminder.quietanzaFileSize > 0
        ? Math.round(reminder.quietanzaFileSize)
        : undefined,
  };
  const serialized = JSON.stringify(normalizedReminder).slice(0, 12_000);
  const cleanNotes = reminder.notes?.trim().slice(0, 240);
  return {
    name: reminder.title.trim().slice(0, 80) || 'Promemoria',
    brand: reminder.category.slice(0, 60),
    model: (formatDurationLabel(reminder).trim() || 'Promemoria').slice(0, 80),
    category: 'altro',
    room: SYSTEM_ROOM_REMINDERS,
    familyWarranty: Boolean(reminder.notifyEnabled),
    purchaseDate: formatIsoToItDate(startIso).slice(0, 20),
    purchasePriceEur: cleanPaid,
    warrantyEnd: formatIsoToItDate(dueIso).slice(0, 20),
    specs: `NOTIFY:${reminder.notifyEnabled ? 'ON' : 'OFF'}|LEAD:${reminder.leadMonths}M${reminder.leadDays}D|DONE:${reminder.completed ? 1 : 0}${
      reminder.isQuick ? `|QUICK:${reminder.repeatDaily ? 'DAILY' : 'ONCE'}` : ''
    }${cleanPaid !== undefined ? `|PAG:${cleanPaid}` : ''}${
      cleanBank ? `|BANK:${cleanBank.slice(0, 32)}` : ''
    }${
      typeof reminder.capacityPct === 'number' ? `|CAP:${reminder.capacityPct}%` : ''
    }`.slice(
      0,
      240
    ),
    notes: cleanNotes || undefined,
    manualExtractText: serialized,
  };
}

export interface ReminderTemplatePreset {
  key: string;
  label: string;
  description: string;
  alwaysAllowMultiple?: boolean;
  build: (
    todayIso: string,
    carProfile: CarProfile,
    customItemName?: string
  ) => Omit<HomeReminderRecord, 'id'>;
}

export const REMINDER_PRESETS: ReminderTemplatePreset[] = [
  {
    key: 'car_battery',
    label: 'Batteria Auto (4,5 anni)',
    description: 'Monitoraggio batteria auto · durata 4 anni e 6 mesi · capacità %',
    build: (todayIso, carProfile) => ({
      title: `Batteria Auto (${carProfile.brand} ${carProfile.plate})`,
      category: 'auto_manutenzione',
      startDate: normalizeReminderDateIso(carProfile.batteryInstalledDate) || todayIso,
      durationYears: 4,
      durationMonths: 6,
      durationDays: 0,
      notifyEnabled: true,
      leadMonths: 3,
      leadDays: 0,
      notifyEmail: true,
      notifyWhatsapp: true,
      renewable: true,
      completed: false,
      renewalCount: 0,
      capacityPct: carProfile.batteryCapacityPct,
      capacityCheckedDate: normalizeReminderDateIso(carProfile.batteryCapacityDate) || undefined,
      notes: undefined,
    }),
  },
  {
    key: 'amazon_return',
    label: 'Restituzione Amazon (2 anni)',
    description: 'Reso articolo Amazon entro 2 anni · Email + WhatsApp 3 mesi prima',
    alwaysAllowMultiple: true,
    build: (todayIso, _carProfile, customItemName) => {
      const cleanName = (customItemName || '').trim();
      const title = cleanName
        ? /^restituzione/i.test(cleanName)
          ? cleanName.slice(0, 80)
          : `Restituzione Amazon · ${cleanName}`.slice(0, 80)
        : 'Restituzione Amazon';
      return {
        title,
        category: 'reso_garanzia',
        startDate: todayIso,
        durationYears: 2,
        durationMonths: 0,
        durationDays: 0,
        notifyEnabled: true,
        leadMonths: 3,
        leadDays: 0,
        notifyEmail: true,
        notifyWhatsapp: true,
        renewable: false,
        completed: false,
        renewalCount: 0,
        notes: undefined,
      };
    },
  },
  {
    key: 'mortgage_30y',
    label: 'Mutuo Casa (30 anni · solo barra vita)',
    description: 'Avanzamento vita mutuo 30 anni senza notifiche',
    build: (todayIso) => ({
      title: 'Mutuo Casa (30 anni)',
      category: 'casa_mutuo',
      startDate: todayIso,
      durationYears: 30,
      durationMonths: 0,
      durationDays: 0,
      notifyEnabled: false,
      leadMonths: 0,
      leadDays: 0,
      notifyEmail: false,
      notifyWhatsapp: false,
      renewable: false,
      completed: false,
      renewalCount: 0,
      notes: undefined,
    }),
  },
  {
    key: 'car_oil',
    label: 'Cambio Olio Auto (12 mesi / 15.000 km)',
    description: 'Avviso per tempo trascorso o chilometri percorsi dall’ultimo cambio',
    build: (todayIso, carProfile) => ({
      title: `Cambio Olio Motore (${carProfile.plate})`,
      category: 'auto_manutenzione',
      startDate: normalizeReminderDateIso(carProfile.lastOilChangeDate) || todayIso,
      durationYears: 1,
      durationMonths: 0,
      durationDays: 0,
      trackKm: true,
      startKm: carProfile.lastOilChangeKm ?? carProfile.currentKm ?? 150000,
      intervalKm: carProfile.oilIntervalKm || 15000,
      notifyEnabled: true,
      leadMonths: 1,
      leadDays: 0,
      notifyEmail: true,
      notifyWhatsapp: true,
      renewable: true,
      completed: false,
      renewalCount: 0,
      notes: undefined,
    }),
  },
  {
    key: 'car_insurance',
    label: 'Assicurazione Auto Annuale',
    description: 'Rinnovo annuale polizza con avviso 1 mese prima',
    build: (todayIso, carProfile) => {
      const endIso = normalizeReminderDateIso(carProfile.insuranceExpiry);
      const startIso = endIso
        ? toIsoLocal(addDurationToDate(parseIsoLocalDate(endIso)!, -1, 0, 0))
        : todayIso;
      return {
        title: `Assicurazione RCA (${carProfile.insuranceCompany || 'ConTe.it'})`,
        category: 'auto_pagamento',
        startDate: startIso,
        durationYears: 1,
        durationMonths: 0,
        durationDays: 0,
        notifyEnabled: true,
        leadMonths: 1,
        leadDays: 0,
        notifyEmail: true,
        notifyWhatsapp: true,
        renewable: true,
        completed: false,
        renewalCount: 0,
        notes: undefined,
      };
    },
  },
  {
    key: 'car_bollo',
    label: 'Bollo Auto Annuale',
    description: 'Tassa automobilistica annuale con avviso 1 mese prima',
    build: (todayIso, carProfile) => {
      const endIso = normalizeReminderDateIso(carProfile.bolloExpiry);
      const startIso = endIso
        ? toIsoLocal(addDurationToDate(parseIsoLocalDate(endIso)!, -1, 0, 0))
        : todayIso;
      return {
        title: `Pagamento Bollo Auto (${carProfile.plate})`,
        category: 'auto_pagamento',
        startDate: startIso,
        durationYears: 1,
        durationMonths: 0,
        durationDays: 0,
        notifyEnabled: true,
        leadMonths: 1,
        leadDays: 0,
        notifyEmail: true,
        notifyWhatsapp: false,
        renewable: true,
        completed: false,
        renewalCount: 0,
        notes: undefined,
      };
    },
  },
];

export function isReminderPresetAlreadyPresent(
  presetKey: string,
  reminders: Pick<HomeReminderRecord, 'title' | 'category'>[]
): boolean {
  if (presetKey === 'amazon_return' || presetKey === 'iphone_return') return false;
  if (presetKey === 'car_battery') {
    return reminders.some((r) => isCarBatteryReminder(r));
  }
  if (presetKey === 'car_insurance') {
    return reminders.some((r) => isCarInsuranceReminder(r));
  }
  if (presetKey === 'car_oil') {
    return reminders.some(
      (r) =>
        (r.category === 'auto_manutenzione' && /\bolio\b/i.test(r.title)) ||
        /cambio\s*olio/i.test(r.title)
    );
  }
  if (presetKey === 'car_bollo') {
    return reminders.some(
      (r) =>
        (r.category === 'auto_pagamento' && /\bbollo\b/i.test(r.title)) ||
        /\bbollo\s*auto\b/i.test(r.title)
    );
  }
  if (presetKey === 'mortgage_30y') {
    return reminders.some(
      (r) =>
        (r.category === 'casa_mutuo' && /\bmutuo\b/i.test(r.title)) ||
        /\bmutuo\b/i.test(r.title)
    );
  }
  return false;
}

export function getAvailableReminderPresets(
  reminders: Pick<HomeReminderRecord, 'title' | 'category'>[]
): ReminderTemplatePreset[] {
  return REMINDER_PRESETS.filter(
    (preset) => preset.alwaysAllowMultiple || !isReminderPresetAlreadyPresent(preset.key, reminders)
  );
}

export function buildDailyReminderDigestText(
  items: { reminder: HomeReminderRecord; lifecycle: ReminderLifecycleInfo }[],
  carProfile: CarProfile
): { subject: string; body: string } {
  const todayLabel = new Date().toLocaleDateString('it-IT');
  const subject = `[My Home] ${items.length} ${
    items.length === 1 ? 'promemoria in scadenza' : 'promemoria in scadenza'
  } (${todayLabel})`;

  const lines: string[] = [
    `Promemoria giornalieri My Home — ${todayLabel}`,
    `Auto attuale: ${carProfile.brand} ${carProfile.model} (${carProfile.plate}) · ${
      carProfile.currentKm ? `${carProfile.currentKm.toLocaleString('it-IT')} km` : 'km n/d'
    }`,
    '',
  ];

  items.forEach(({ reminder, lifecycle }, idx) => {
    if (reminder.isQuick) {
      const quickTag = reminder.repeatDaily ? 'OGNI GIORNO' : 'RAPIDO';
      lines.push(
        `${idx + 1}. [${quickTag}] ${reminder.title}`,
        `   ${lifecycle.remainingHumanLabel} · Avvio avviso: ${formatIsoToItDate(
          lifecycle.alertStartIso || lifecycle.dueDateIso
        )}${reminder.dueTime ? ` alle ${reminder.dueTime}` : ''}`
      );
    } else {
      const statusTag = lifecycle.isOverdue ? 'SCADUTO' : 'IN SCADENZA';
      const pct = Math.round(lifecycle.effectiveProgressPct);
      lines.push(
        `${idx + 1}. [${statusTag}] ${reminder.title}`,
        `   Scadenza: ${formatIsoToItDate(lifecycle.dueDateIso)} · ${lifecycle.remainingHumanLabel} · Avanzamento: ${pct}%`
      );
    }
    if (lifecycle.kmProgressPct !== undefined && reminder.intervalKm) {
      lines.push(
        `   Km percorsi dal cambio: ${lifecycle.kmElapsed?.toLocaleString('it-IT')} / ${reminder.intervalKm.toLocaleString('it-IT')} km (restano ${lifecycle.kmRemaining?.toLocaleString('it-IT')} km)`
      );
    }
    if (typeof reminder.capacityPct === 'number') {
      lines.push(
        `   Capacità misurata: ${reminder.capacityPct}%${
          reminder.capacityCheckedDate ? ` (al ${formatIsoToItDate(reminder.capacityCheckedDate)})` : ''
        }`
      );
    }
    if (reminder.bankName) {
      lines.push(`   Banca: ${reminder.bankName}`);
    }
    if (reminder.notes) {
      lines.push(`   Note: ${reminder.notes}`);
    }
    lines.push('');
  });

  lines.push('Apri l’app My Home → Promemoria per segnare completato o rinnovare il ciclo.');
  return { subject, body: lines.join('\n') };
}
