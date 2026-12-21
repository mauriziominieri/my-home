import {
  CarProfile,
  HomeArticleRecord,
  HomeDocumentRecord,
  HomeReminderRecord,
  ReminderCategory,
  ReminderLink,
  ReminderNotificationConfig,
} from '../types/home';
import { parseArticleDocumentRef } from './carGroceryStore';

export const SYSTEM_ROOM_REMINDERS = '__promemoria__';
export const REMINDERS_CONFIG_DOC_ID = 'rem_notify_config';
export const BUTCHER_ORDER_REMINDER_ID = 'rem_butcher_order';

/**
 * Deduplicates auto-synced butcher reorder reminders created by legacy random-ID races
 * without mutating Firestore. Prefers the deterministic ID, then active records with
 * the newest start/renewal date and richest metadata.
 */
export function dedupeButcherReminders(
  reminders: HomeReminderRecord[],
  butcherDocId: string
): HomeReminderRecord[] {
  const butcherCandidates = reminders.filter((r) => r.sourceDocId === butcherDocId);
  if (butcherCandidates.length <= 1) return reminders;

  const scoreCandidate = (r: HomeReminderRecord): number => {
    let s = 0;
    if (r.id === BUTCHER_ORDER_REMINDER_ID) s += 1000;
    if (!r.completed) s += 200;
    if (r.notifyEnabled) s += 50;
    if (r.renewalCount && r.renewalCount > 0) s += Math.min(20, r.renewalCount);
    if (r.quietanzaDocId) s += 15;
    if (r.notes && r.notes.trim()) s += 5;
    return s;
  };

  const best = [...butcherCandidates].sort((a, b) => {
    const scoreDiff = scoreCandidate(b) - scoreCandidate(a);
    if (scoreDiff !== 0) return scoreDiff;
    const dateDiff = (b.lastRenewalDate || b.startDate || '').localeCompare(
      a.lastRenewalDate || a.startDate || ''
    );
    if (dateDiff !== 0) return dateDiff;
    return a.id.localeCompare(b.id);
  })[0];

  return reminders.filter((r) => r.sourceDocId !== butcherDocId || r.id === best.id);
}

/**
 * Returns a clean integer percentage (0–100) for display so a reminder that is
 * not yet due/overdue/completed never prematurely rounds from 99.x% to 100%.
 */
export function formatReminderProgressPct(
  lifecycle: Pick<
    ReminderLifecycleInfo,
    'effectiveProgressPct' | 'isOverdue' | 'isQuickTriggered' | 'remainingDays'
  >,
  completed = false
): number {
  if (completed || lifecycle.isOverdue || lifecycle.isQuickTriggered) return 100;
  const raw = lifecycle.effectiveProgressPct;
  if (!Number.isFinite(raw)) return 0;
  if (raw >= 100 && lifecycle.remainingDays <= 0 && !lifecycle.isQuickTriggered) return 100;
  if (raw >= 99) return 99;
  return Math.max(0, Math.round(raw));
}

export interface ReminderLeadNoticeMeta {
  enabled: boolean;
  days: number;
  shortLabel: string;
  subLabel: string;
  title: string;
}

/**
 * Returns compact label and tooltip metadata for the advance-notice square badge
 * shown on reminder cards/rows (matching the editor and notification engine).
 */
export function resolveReminderLeadNotice(
  reminder: Pick<
    HomeReminderRecord,
    'notifyEnabled' | 'notifyEmail' | 'notifyWhatsapp' | 'leadMonths' | 'leadDays' | 'repeatDaily'
  >
): ReminderLeadNoticeMeta {
  const hasEmail = Boolean(reminder.notifyEmail);
  const hasWhatsapp = Boolean(reminder.notifyWhatsapp);
  const enabled = reminder.notifyEnabled !== false && (hasEmail || hasWhatsapp);
  const rawTotalDays = Math.max(
    0,
    Math.round((reminder.leadMonths || 0) * 30 + (reminder.leadDays || 0))
  );
  const days = reminder.repeatDaily ? rawTotalDays : Math.max(1, rawTotalDays);

  if (!enabled) {
    return {
      enabled: false,
      days,
      shortLabel: 'Off',
      subLabel: 'muto',
      title: 'Avvisi automatici disattivati',
    };
  }

  const channelsLabel =
    hasEmail && hasWhatsapp ? 'Email + WhatsApp' : hasEmail ? 'Email' : 'WhatsApp';

  if (days === 0) {
    return {
      enabled: true,
      days: 0,
      shortLabel: '0g',
      subLabel: 'oggi',
      title: `Avviso il giorno stesso · ${channelsLabel}`,
    };
  }

  return {
    enabled: true,
    days,
    shortLabel: `-${days}g`,
    subLabel: 'prima',
    title: `Avviso ${days} ${days === 1 ? 'giorno' : 'giorni'} prima · ${channelsLabel}`,
  };
}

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

export type ReminderKind = 'recurring' | 'once';

/**
 * Classifies any reminder (including legacy quick reminders with `postponeMonths`
 * or `repeatDaily`) into one of the two user-facing typologies:
 * - 'recurring': repeats every X time (renewable cycle, daily repeat, or postpone interval)
 * - 'once': single one-time alarm/deadline that finishes once completed
 */
export function isRecurringReminder(
  reminder: Pick<HomeReminderRecord, 'renewable' | 'repeatDaily' | 'postponeMonths'>
): boolean {
  return Boolean(
    reminder.renewable ||
      reminder.repeatDaily ||
      (typeof reminder.postponeMonths === 'number' && reminder.postponeMonths > 0)
  );
}

export function getReminderKind(
  reminder: Pick<HomeReminderRecord, 'renewable' | 'repeatDaily' | 'postponeMonths'>
): ReminderKind {
  return isRecurringReminder(reminder) ? 'recurring' : 'once';
}

export const REMINDER_KIND_META: Record<
  ReminderKind,
  { label: string; shortLabel: string; description: string; badgeClass: string }
> = {
  recurring: {
    label: 'Ricorrenti',
    shortLabel: 'Ricorrente',
    description: 'Si ripetono ogni X tempo (es. filtri, bottega, bollo)',
    badgeClass:
      'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30',
  },
  once: {
    label: 'Una tantum',
    shortLabel: 'Una tantum',
    description: 'Sveglie singole: una volta fatte finiscono',
    badgeClass:
      'bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-500/30',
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

export function addMonthsToIso(baseIso: string, months: number): string {
  const cleanMonths = Math.round(months || 0);
  const dt = parseIsoLocalDate(baseIso) || new Date();
  return toIsoLocal(addDurationToDate(dt, 0, cleanMonths, 0));
}

function diffDays(fromDt: Date, toDt: Date): number {
  const utcFrom = Date.UTC(fromDt.getFullYear(), fromDt.getMonth(), fromDt.getDate());
  const utcTo = Date.UTC(toDt.getFullYear(), toDt.getMonth(), toDt.getDate());
  return Math.round((utcTo - utcFrom) / 86_400_000);
}

export function isCarInsuranceReminder(
  reminder: Pick<HomeReminderRecord, 'title' | 'category'> & {
    notes?: string;
    sourceCarDeadlineKey?: HomeReminderRecord['sourceCarDeadlineKey'];
  }
): boolean {
  if (reminder.sourceCarDeadlineKey === 'insurance') return true;
  if (reminder.category === 'casa_mutuo' || reminder.category === 'reso_garanzia') return false;
  const hay = `${reminder.title || ''} ${reminder.notes || ''}`.toLowerCase();
  if (
    /\b(?:casa|abitazione|immobile|mutuo|vita|animali|cane|amazon|vinted)\b/.test(hay) &&
    !/\b(?:auto|veicolo|panda|rca|rc\s*auto|conte\.it)\b/.test(hay) &&
    reminder.category !== 'auto_pagamento'
  ) {
    return false;
  }
  if (
    reminder.category === 'auto_pagamento' &&
    /(assicurazion|rca|polizza|conte)/i.test(hay)
  ) {
    return true;
  }
  return /(assicurazione\s*(auto|rca)|polizza\s*(auto|rca)|rca\s*auto)/i.test(hay);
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

export function formatReminderRepeatStepShort(
  reminder: Pick<
    HomeReminderRecord,
    'durationYears' | 'durationMonths' | 'durationDays' | 'postponeMonths' | 'repeatDaily'
  >
): string {
  if (reminder.repeatDaily) return '1g';
  const y = Math.max(0, Math.round(reminder.durationYears || 0));
  const m = Math.max(0, Math.round(reminder.durationMonths || 0));
  const d = Math.max(0, Math.round(reminder.durationDays || 0));
  if (y > 0 || m > 0 || d > 0) {
    const parts: string[] = [];
    if (y > 0) parts.push(`${y}a`);
    if (m > 0) parts.push(`${m}m`);
    if (d > 0) parts.push(`${d}g`);
    return parts.join(' ');
  }
  if (typeof reminder.postponeMonths === 'number' && reminder.postponeMonths > 0) {
    return `${Math.round(reminder.postponeMonths)}m`;
  }
  return '';
}

export function getReminderRenewButtonMeta(
  reminder: Pick<
    HomeReminderRecord,
    | 'title'
    | 'category'
    | 'notes'
    | 'sourceCarDeadlineKey'
    | 'durationYears'
    | 'durationMonths'
    | 'durationDays'
    | 'postponeMonths'
    | 'repeatDaily'
  >
): {
  shortLabel: string;
  desktopListLabel: string;
  gridLabel: string;
  sheetLabel: string;
  counterWord: string;
  actionPastLabel: string;
  tooltip: string;
} {
  const step = formatReminderRepeatStepShort(reminder);
  const doneLabel = step ? `Fatto +${step}` : 'Fatto';
  if (isCarInsuranceReminder(reminder)) {
    return {
      shortLabel: doneLabel,
      desktopListLabel: doneLabel,
      gridLabel: doneLabel,
      sheetLabel: step ? `Fatto +${step} (nuovo ciclo)...` : 'Fatto (nuovo ciclo)...',
      counterWord: 'Rinnovata',
      actionPastLabel: 'rinnovata',
      tooltip: 'Conferma rinnovo assicurazione e inserisci importo/quietanza',
    };
  }
  if (reminder.category === 'auto_manutenzione' || isCarBatteryReminder(reminder)) {
    return {
      shortLabel: doneLabel,
      desktopListLabel: doneLabel,
      gridLabel: doneLabel,
      sheetLabel: step ? `Fatto +${step} (nuovo ciclo)` : 'Fatto (nuovo ciclo)',
      counterWord: 'Sostituita',
      actionPastLabel: 'sostituita',
      tooltip: 'Segna effettuata oggi e avvia nuovo ciclo',
    };
  }
  return {
    shortLabel: doneLabel,
    desktopListLabel: doneLabel,
    gridLabel: doneLabel,
    sheetLabel: step ? `Fatto +${step} (nuovo ciclo)` : 'Fatto (nuovo ciclo)',
    counterWord: 'Rinnovato',
    actionPastLabel: step ? `spostato +${step}` : 'rinnovato',
    tooltip: 'Segna fatto oggi e avvia nuovo ciclo',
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

export function normalizeReminderLinkUrl(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  const hasExplicitScheme = /^[a-z][a-z0-9+.-]*:/i.test(trimmed);
  if (hasExplicitScheme && !/^https?:\/\//i.test(trimmed)) {
    return null;
  }
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (!parsed.hostname || (!parsed.hostname.includes('.') && parsed.hostname !== 'localhost')) {
      return null;
    }
    const href = parsed.toString();
    return href.length <= 500 ? href : null;
  } catch {
    return null;
  }
}

export function sanitizeReminderLinks(raw: unknown): ReminderLink[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: ReminderLink[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as { url?: unknown; label?: unknown };
    if (typeof rec.url !== 'string') continue;
    const cleanUrl = normalizeReminderLinkUrl(rec.url);
    if (!cleanUrl || seen.has(cleanUrl)) continue;
    seen.add(cleanUrl);
    const cleanLabel =
      typeof rec.label === 'string' && rec.label.trim()
        ? rec.label.trim().slice(0, 80)
        : undefined;
    out.push(cleanLabel ? { label: cleanLabel, url: cleanUrl } : { url: cleanUrl });
    if (out.length >= 12) break;
  }
  return out.length > 0 ? out : undefined;
}

export function formatReminderLinkDisplay(link: ReminderLink): {
  title: string;
  hostname: string;
} {
  let hostname = link.url;
  try {
    hostname = new URL(link.url).hostname.replace(/^www\./i, '');
  } catch {
    // keep raw url fallback
  }
  const cleanLabel = link.label?.trim();
  return {
    title: cleanLabel || hostname,
    hostname,
  };
}

export function getLinkedDocumentsForReminder(
  documents: HomeDocumentRecord[] = [],
  reminderId?: string | null,
  excludeDocId?: string,
  sourceDocId?: string
): HomeDocumentRecord[] {
  if (!reminderId && !sourceDocId) return [];
  return documents.filter((d) => {
    if (excludeDocId && d.id === excludeDocId) return false;
    if (sourceDocId && d.id === sourceDocId) return true;
    if (!reminderId) return false;
    return (
      d.linkedReminderId === reminderId ||
      parseArticleDocumentRef(d.referenceCode)?.articleId === reminderId
    );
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
    | 'durationYears'
    | 'durationMonths'
    | 'durationDays'
    | 'customEndDate'
    | 'isQuick'
    | 'repeatDaily'
    | 'dueTime'
    | 'postponeMonths'
  >
): string {
  const postponeTag =
    typeof r.postponeMonths === 'number' && r.postponeMonths > 0
      ? ` · ogni ${Math.round(r.postponeMonths)} ${Math.round(r.postponeMonths) === 1 ? 'mese' : 'mesi'}`
      : '';
  if (r.isQuick) {
    const timePart = normalizeTimeHHMM(r.dueTime);
    if (r.repeatDaily) {
      return `${timePart ? `Ogni giorno · ${timePart}` : 'Ogni giorno'}${postponeTag}`;
    }
    if (typeof r.postponeMonths === 'number' && r.postponeMonths > 0) {
      return `Ogni ${Math.round(r.postponeMonths)} ${Math.round(r.postponeMonths) === 1 ? 'mese' : 'mesi'}${timePart ? ` · ${timePart}` : ''}`;
    }
    return timePart ? `Una tantum · ore ${timePart}` : 'Una tantum';
  }
  if (r.customEndDate) return `Scadenza ${formatIsoToItDate(r.customEndDate)}`;
  const y = r.durationYears || 0;
  const m = r.durationMonths || 0;
  const d = r.durationDays || 0;
  const parts: string[] = [];
  if (y > 0) parts.push(`${y} ${y === 1 ? 'anno' : 'anni'}`);
  if (m > 0) parts.push(`${m} ${m === 1 ? 'mese' : 'mesi'}`);
  if (d > 0) parts.push(`${d} ${d === 1 ? 'giorno' : 'giorni'}`);
  return parts.length > 0 ? parts.join(' e ') : '1 anno';
}

export function previewPostponedReminderDateIso(
  reminder: HomeReminderRecord,
  months: number,
  todayIso: string
): string {
  const cleanMonths = Math.max(1, Math.min(60, Math.round(months || 1)));
  const currentDueIso = reminder.isQuick
    ? normalizeReminderDateIso(reminder.alertStartDate) ||
      normalizeReminderDateIso(reminder.customEndDate) ||
      normalizeReminderDateIso(reminder.startDate) ||
      todayIso
    : computeReminderLifecycle(reminder, todayIso).dueDateIso;
  const baseIso = currentDueIso >= todayIso ? currentDueIso : todayIso;
  const baseDt = parseIsoLocalDate(baseIso) || new Date();
  return toIsoLocal(addDurationToDate(baseDt, 0, cleanMonths, 0));
}

export function computePostponedReminderUpdate(
  reminder: HomeReminderRecord,
  months: number,
  todayIso: string,
  options?: { saveDefaultPostponeMonths?: boolean }
): Omit<HomeReminderRecord, 'id'> {
  const cleanMonths = Math.max(1, Math.min(60, Math.round(months || 1)));
  const currentDueIso = reminder.isQuick
    ? normalizeReminderDateIso(reminder.alertStartDate) ||
      normalizeReminderDateIso(reminder.customEndDate) ||
      normalizeReminderDateIso(reminder.startDate) ||
      todayIso
    : computeReminderLifecycle(reminder, todayIso).dueDateIso;
  const nextDueIso = previewPostponedReminderDateIso(reminder, cleanMonths, todayIso);
  const { id: _ignoredId, ...rest } = reminder;
  const nextPostponeMonths = options?.saveDefaultPostponeMonths
    ? cleanMonths
    : reminder.postponeMonths;

  if (reminder.isQuick) {
    const dueTime = normalizeTimeHHMM(reminder.dueTime);
    const nextTargetMs = computeLocalTargetMs(nextDueIso, dueTime || '09:00');
    return {
      ...rest,
      alertStartDate: nextDueIso,
      customEndDate: nextDueIso,
      targetAtMs: nextTargetMs,
      completed: false,
      completedDate: undefined,
      lastNotifiedDate: undefined,
      lastRenewalDate: todayIso,
      renewalCount: (reminder.renewalCount || 0) + 1,
      ...(nextPostponeMonths !== undefined ? { postponeMonths: nextPostponeMonths } : {}),
    };
  }

  return {
    ...rest,
    startDate: currentDueIso < todayIso ? todayIso : normalizeReminderDateIso(reminder.startDate) || todayIso,
    customEndDate: nextDueIso,
    completed: false,
    completedDate: undefined,
    lastNotifiedDate: undefined,
    lastRenewalDate: todayIso,
    renewalCount: (reminder.renewalCount || 0) + 1,
    ...(nextPostponeMonths !== undefined ? { postponeMonths: nextPostponeMonths } : {}),
  };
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

function isAnnualReminderHint(reminder: HomeReminderRecord): boolean {
  if (reminder.category === 'auto_pagamento' || reminder.category === 'auto_manutenzione') {
    return true;
  }
  const text = `${reminder.title || ''} ${reminder.notes || ''}`.toLowerCase();
  return /\b(bollo|assicurazion|rca|polizza|revisione|patente|tagliando|canone|abbonamento\s+annuale)\b/i.test(
    text
  );
}

function resolveProgressWindowDays(
  reminder: HomeReminderRecord,
  dueDt: Date,
  remainingDays: number
): number {
  const isAnnualHint = isAnnualReminderHint(reminder);
  const years = Math.max(0, reminder.durationYears || 0);
  const months = Math.max(0, reminder.durationMonths || 0);
  const days = Math.max(0, reminder.durationDays || 0);
  if (years > 0 || months > 0 || days > 0) {
    const windowStartDt = addDurationToDate(dueDt, -years, -months, -days);
    const explicitWindow = Math.max(1, diffDays(windowStartDt, dueDt));
    if (isAnnualHint && explicitWindow < 365 && remainingDays >= explicitWindow) {
      return 365;
    }
    return explicitWindow;
  }
  if (typeof reminder.postponeMonths === 'number' && reminder.postponeMonths > 0) {
    const windowStartDt = addDurationToDate(dueDt, 0, -Math.round(reminder.postponeMonths), 0);
    const postponeWindow = Math.max(1, diffDays(windowStartDt, dueDt));
    if (isAnnualHint && postponeWindow < 365 && remainingDays >= postponeWindow) {
      return 365;
    }
    return postponeWindow;
  }
  if (reminder.repeatDaily) {
    return 1;
  }
  // Scadenze annuali / auto senza durata esplicita: finestra annuale di 365 giorni.
  if (isAnnualHint) {
    return 365;
  }
  // Una tantum senza durata esplicita: finestra fissa di 30 giorni dalla scadenza.
  return 30;
}

function computeDueDateProgressPct(
  remainingDays: number,
  windowDays: number,
  options?: {
    completed?: boolean;
    isQuickTriggered?: boolean;
    repeatDaily?: boolean;
    targetAtMs?: number;
    nowMs?: number;
  }
): number {
  if (options?.completed || options?.isQuickTriggered || remainingDays < 0) {
    return 100;
  }
  if (remainingDays === 0) {
    return options?.targetAtMs !== undefined ? 99.5 : 100;
  }
  if (
    options?.repeatDaily &&
    typeof options.targetAtMs === 'number' &&
    typeof options.nowMs === 'number'
  ) {
    const remainingMs = Math.max(0, options.targetAtMs - options.nowMs);
    if (remainingMs <= 86_400_000) {
      return Math.min(99, Math.max(0, ((86_400_000 - remainingMs) / 86_400_000) * 100));
    }
    return 0;
  }
  const safeWindow = Math.max(1, windowDays);
  const ratioPct = ((safeWindow - remainingDays) / safeWindow) * 100;
  return Math.min(99, Math.max(0, ratioPct));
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

    const remainingDays = diffDays(todayDt, dueDt);
    const totalDays = resolveProgressWindowDays(reminder, dueDt, remainingDays);
    const elapsedDays = Math.min(totalDays, Math.max(0, totalDays - Math.max(0, remainingDays)));

    const hasStartedDate = todayIso >= alertStartIso;
    const isHourReached = typeof targetAtMs !== 'number' || nowMs >= targetAtMs;
    const isQuickTriggered = !reminder.completed && hasStartedDate && isHourReached;

    const timeProgressPct = computeDueDateProgressPct(remainingDays, totalDays, {
      completed: reminder.completed,
      isQuickTriggered,
      repeatDaily: reminder.repeatDaily,
      targetAtMs,
      nowMs,
    });

    const effectiveLeadDays = reminder.repeatDaily
      ? Math.max(0, reminder.leadDays || 0)
      : Math.max(1, reminder.leadDays || 0);
    const warningStartDt = reminder.repeatDaily
      ? parseIsoLocalDate(alertStartIso) || dueDt
      : addDurationToDate(dueDt, 0, -(reminder.leadMonths || 0), -effectiveLeadDays);
    const warningStartIso = toIsoLocal(warningStartDt);
    const isInWarningWindow =
      !reminder.completed &&
      reminder.notifyEnabled &&
      (isQuickTriggered || (!reminder.repeatDaily && diffDays(warningStartDt, todayDt) >= 0));
    const isOverdue = isQuickTriggered && !reminder.repeatDaily;
    const needsNotificationToday =
      isInWarningWindow &&
      (reminder.notifyEmail || reminder.notifyWhatsapp) &&
      reminder.lastNotifiedDate !== todayIso;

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
      warningStartIso,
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

  const remainingDays = diffDays(todayDt, dueDt);
  const totalDays = resolveProgressWindowDays(reminder, dueDt, remainingDays);
  const elapsedDays = Math.min(totalDays, Math.max(0, totalDays - Math.max(0, remainingDays)));
  const timeProgressPct = computeDueDateProgressPct(remainingDays, totalDays, {
    completed: reminder.completed,
  });

  const rawLeadMonths = Math.max(0, reminder.leadMonths || 0);
  const rawLeadDays = Math.max(0, reminder.leadDays || 0);
  const effectiveLeadDays = rawLeadMonths === 0 && rawLeadDays === 0 ? 1 : rawLeadDays;
  const warningStartDt = addDurationToDate(
    dueDt,
    0,
    -rawLeadMonths,
    -effectiveLeadDays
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
      lastDailyReminderRunDate:
        normalizeReminderDateIso(parsed.lastDailyReminderRunDate) || undefined,
      lastDailyReminderRunAt:
        typeof parsed.lastDailyReminderRunAt === 'number' &&
        Number.isFinite(parsed.lastDailyReminderRunAt)
          ? parsed.lastDailyReminderRunAt
          : undefined,
      lastDailyReminderSource:
        typeof parsed.lastDailyReminderSource === 'string'
          ? parsed.lastDailyReminderSource.trim().slice(0, 48) || undefined
          : undefined,
      lastDailyReminderSentCount:
        typeof parsed.lastDailyReminderSentCount === 'number' &&
        Number.isFinite(parsed.lastDailyReminderSentCount)
          ? Math.max(0, Math.round(parsed.lastDailyReminderSentCount))
          : undefined,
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
      preferredViewMode:
        parsed.preferredViewMode === 'list' || parsed.preferredViewMode === 'grid'
          ? parsed.preferredViewMode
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
        postponeMonths:
          typeof parsed.postponeMonths === 'number' &&
          Number.isFinite(parsed.postponeMonths) &&
          parsed.postponeMonths >= 1
            ? Math.min(60, Math.round(parsed.postponeMonths))
            : undefined,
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
        links: sanitizeReminderLinks(parsed.links),
        capacityPct:
          typeof parsed.capacityPct === 'number' && Number.isFinite(parsed.capacityPct)
            ? Math.min(100, Math.max(0, Math.round(parsed.capacityPct * 10) / 10))
            : undefined,
        capacityCheckedDate: normalizeReminderDateIso(parsed.capacityCheckedDate) || undefined,
        notes: parsed.notes || article.notes || undefined,
        vehiclePlate:
          typeof parsed.vehiclePlate === 'string' && parsed.vehiclePlate.trim()
            ? parsed.vehiclePlate.trim().toUpperCase().slice(0, 24)
            : undefined,
        sourceDocId:
          typeof parsed.sourceDocId === 'string' && parsed.sourceDocId.trim()
            ? parsed.sourceDocId.trim().slice(0, 80)
            : undefined,
        sourceCarDeadlineKey: parsed.sourceCarDeadlineKey || undefined,
        sourceCarLogId:
          typeof parsed.sourceCarLogId === 'string' && parsed.sourceCarLogId.trim()
            ? parsed.sourceCarLogId.trim().slice(0, 80)
            : undefined,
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
  const cleanVehiclePlate = reminder.vehiclePlate?.trim().toUpperCase().slice(0, 24) || undefined;
  const cleanPostponeMonths =
    typeof reminder.postponeMonths === 'number' &&
    Number.isFinite(reminder.postponeMonths) &&
    reminder.postponeMonths >= 1
      ? Math.min(60, Math.round(reminder.postponeMonths))
      : undefined;
  const normalizedReminder: Omit<HomeReminderRecord, 'id'> = {
    ...reminder,
    startDate: startIso,
    postponeMonths: cleanPostponeMonths,
    paidPriceEur: cleanPaid,
    bankName: cleanBank,
    vehiclePlate: cleanVehiclePlate,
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
    links: sanitizeReminderLinks(reminder.links),
    sourceDocId: reminder.sourceDocId?.trim() || undefined,
    sourceCarDeadlineKey: reminder.sourceCarDeadlineKey || undefined,
    sourceCarLogId: reminder.sourceCarLogId?.trim() || undefined,
  };
  let serialized = JSON.stringify(normalizedReminder);
  if (serialized.length > 12_000 && normalizedReminder.links && normalizedReminder.links.length > 0) {
    const trimmedLinks = [...normalizedReminder.links];
    while (trimmedLinks.length > 0 && serialized.length > 12_000) {
      trimmedLinks.pop();
      serialized = JSON.stringify({
        ...normalizedReminder,
        links: trimmedLinks.length > 0 ? trimmedLinks : undefined,
      });
    }
  }
  serialized = serialized.slice(0, 12_000);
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

export type ReminderPresetGroup =
  | 'Amministrativa'
  | 'Tagliando / Motore'
  | 'Motore / Distribuzione'
  | 'Elettronica'
  | 'Liquidi'
  | 'Freni'
  | 'Pneumatici'
  | 'Dotazioni'
  | 'Casa & Acquisti';

export const REMINDER_PRESET_GROUPS: ReminderPresetGroup[] = [
  'Amministrativa',
  'Tagliando / Motore',
  'Motore / Distribuzione',
  'Elettronica',
  'Liquidi',
  'Freni',
  'Pneumatici',
  'Dotazioni',
  'Casa & Acquisti',
];

export interface ReminderTemplatePreset {
  key: string;
  group: ReminderPresetGroup;
  intervalBadge: string;
  featured?: boolean;
  label: string;
  description: string;
  alwaysAllowMultiple?: boolean;
  build: (
    todayIso: string,
    carProfile: CarProfile,
    customItemName?: string
  ) => Omit<HomeReminderRecord, 'id'>;
}

function resolveStartIsoFromExpiry(
  expiryRaw: string | undefined,
  yearsBack: number,
  fallbackTodayIso: string
): string {
  const endIso = normalizeReminderDateIso(expiryRaw);
  const parsed = endIso ? parseIsoLocalDate(endIso) : null;
  if (!parsed) return fallbackTodayIso;
  return toIsoLocal(addDurationToDate(parsed, -yearsBack, 0, 0));
}

function computeSeasonalTireCycle(todayIso: string): {
  startDate: string;
  durationMonths: number;
  seasonLabel: string;
} {
  const dt = parseIsoLocalDate(todayIso) || new Date();
  const y = dt.getFullYear();
  const apr15 = new Date(y, 3, 15, 0, 0, 0, 0);
  const nov15 = new Date(y, 10, 15, 0, 0, 0, 0);
  if (dt >= nov15) {
    return {
      startDate: `${y}-11-15`,
      durationMonths: 5,
      seasonLabel: 'Cambio estive (15 aprile)',
    };
  }
  if (dt >= apr15) {
    return {
      startDate: `${y}-04-15`,
      durationMonths: 7,
      seasonLabel: 'Cambio invernali (15 novembre)',
    };
  }
  return {
    startDate: `${y - 1}-11-15`,
    durationMonths: 5,
    seasonLabel: 'Cambio estive (15 aprile)',
  };
}

export const REMINDER_PRESETS: ReminderTemplatePreset[] = [
  // ==================== AMMINISTRATIVA ====================
  {
    key: 'car_bollo',
    group: 'Amministrativa',
    intervalBadge: 'Ogni 1 anno',
    featured: true,
    label: 'Bollo auto',
    description: 'Ogni 1 anno — Scadenza fissa annuale (regione di residenza)',
    build: (todayIso, carProfile) => ({
      title: `Pagamento Bollo Auto (${carProfile.plate})`,
      category: 'auto_pagamento',
      startDate: resolveStartIsoFromExpiry(carProfile.bolloExpiry, 1, todayIso),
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
      vehiclePlate: carProfile.plate?.trim().toUpperCase() || undefined,
      sourceCarDeadlineKey: 'bollo',
      notes: 'Ogni 1 anno — Scadenza fissa annuale (regione di residenza)',
    }),
  },
  {
    key: 'car_insurance',
    group: 'Amministrativa',
    intervalBadge: 'Ogni 1 anno',
    featured: true,
    label: 'Assicurazione RCA',
    description: 'Ogni 1 anno (o semestrale) — 15 giorni di tolleranza dopo la scadenza',
    build: (todayIso, carProfile) => ({
      title: `Assicurazione RCA (${carProfile.insuranceCompany || 'ConTe.it'})`,
      category: 'auto_pagamento',
      startDate: resolveStartIsoFromExpiry(carProfile.insuranceExpiry, 1, todayIso),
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
      vehiclePlate: carProfile.plate?.trim().toUpperCase() || undefined,
      sourceCarDeadlineKey: 'insurance',
      notes: 'Ogni 1 anno (o semestrale) — 15 giorni di tolleranza dopo la scadenza',
    }),
  },
  {
    key: 'car_revisione',
    group: 'Amministrativa',
    intervalBadge: 'Ogni 2 anni',
    featured: true,
    label: 'Revisione ministeriale',
    description: 'Prima dopo 4 anni, poi ogni 2 anni — Entro la fine del mese di immatricolazione/revisione',
    build: (todayIso, carProfile) => ({
      title: `Revisione ministeriale (${carProfile.plate})`,
      category: 'auto_pagamento',
      startDate: resolveStartIsoFromExpiry(carProfile.revisioneExpiry, 2, todayIso),
      durationYears: 2,
      durationMonths: 0,
      durationDays: 0,
      notifyEnabled: true,
      leadMonths: 2,
      leadDays: 0,
      notifyEmail: true,
      notifyWhatsapp: true,
      renewable: true,
      completed: false,
      renewalCount: 0,
      vehiclePlate: carProfile.plate?.trim().toUpperCase() || undefined,
      sourceCarDeadlineKey: 'revisione',
      notes: 'Prima dopo 4 anni, poi ogni 2 anni — Entro la fine del mese di immatricolazione/revisione',
    }),
  },
  {
    key: 'car_bombola_gpl',
    group: 'Amministrativa',
    intervalBadge: 'Ogni 10 anni',
    label: 'Bombola GPL (10 anni)',
    description: 'Ogni 10 anni — Sostituzione obbligatoria del serbatoio GPL',
    build: (todayIso, carProfile) => ({
      title: `Sostituzione Bombola GPL (${carProfile.plate})`,
      category: 'auto_pagamento',
      startDate: resolveStartIsoFromExpiry(carProfile.lpgTankExpiry, 10, todayIso),
      durationYears: 10,
      durationMonths: 0,
      durationDays: 0,
      notifyEnabled: true,
      leadMonths: 3,
      leadDays: 0,
      notifyEmail: true,
      notifyWhatsapp: true,
      renewable: true,
      completed: false,
      renewalCount: 0,
      vehiclePlate: carProfile.plate?.trim().toUpperCase() || undefined,
      sourceCarDeadlineKey: 'lpg_tank',
      notes: 'Ogni 10 anni — Sostituzione obbligatoria del serbatoio GPL (con aggiornamento libretto)',
    }),
  },
  {
    key: 'car_bombola_metano',
    group: 'Amministrativa',
    intervalBadge: 'Ogni 4–5 anni',
    label: 'Bombole Metano',
    description: 'Ogni 4 o 5 anni — Collaudo/sostituzione in base all’omologazione',
    build: (todayIso, carProfile) => ({
      title: `Collaudo Bombole Metano (${carProfile.plate})`,
      category: 'auto_pagamento',
      startDate: todayIso,
      durationYears: 4,
      durationMonths: 0,
      durationDays: 0,
      notifyEnabled: true,
      leadMonths: 3,
      leadDays: 0,
      notifyEmail: true,
      notifyWhatsapp: false,
      renewable: true,
      completed: false,
      renewalCount: 0,
      vehiclePlate: carProfile.plate?.trim().toUpperCase() || undefined,
      notes: 'Ogni 4 o 5 anni — Collaudo/sostituzione in base all’omologazione',
    }),
  },
  {
    key: 'car_patente',
    group: 'Amministrativa',
    intervalBadge: 'Ogni 10 anni',
    label: 'Rinnovo patente',
    description: 'Ogni 10 anni (fino a 50 anni) — Poi 5 (50–70), 3 (70–80), 2 (>80)',
    build: (todayIso) => ({
      title: 'Rinnovo patente di guida',
      category: 'auto_pagamento',
      startDate: todayIso,
      durationYears: 10,
      durationMonths: 0,
      durationDays: 0,
      notifyEnabled: true,
      leadMonths: 3,
      leadDays: 0,
      notifyEmail: true,
      notifyWhatsapp: true,
      renewable: true,
      completed: false,
      renewalCount: 0,
      sourceCarDeadlineKey: 'license',
      notes: 'Ogni 10 anni (fino a 50 anni) — Poi ogni 5 anni (50–70), ogni 3 (70–80), ogni 2 (>80)',
    }),
  },

  // ==================== TAGLIANDO / MOTORE ====================
  {
    key: 'car_oil',
    group: 'Tagliando / Motore',
    intervalBadge: '1–2 anni · 15–30k km',
    featured: true,
    label: 'Cambio olio motore',
    description: 'Ogni 1–2 anni o 15.000–30.000 km — Dipende da tipo olio (sintetico/LongLife) e uso',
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
      vehiclePlate: carProfile.plate?.trim().toUpperCase() || undefined,
      sourceCarDeadlineKey: 'oil',
      notes: 'Ogni 1–2 anni / 15.000–30.000 km — Dipende dal tipo di olio (sintetico/LongLife) e uso',
    }),
  },
  {
    key: 'car_filtro_olio',
    group: 'Tagliando / Motore',
    intervalBadge: 'Ad ogni cambio olio',
    label: 'Filtro olio',
    description: 'Ad ogni cambio olio — Sempre sostituito insieme all’olio motore',
    build: (todayIso, carProfile) => ({
      title: `Filtro olio (${carProfile.plate})`,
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
      notifyWhatsapp: false,
      renewable: true,
      completed: false,
      renewalCount: 0,
      vehiclePlate: carProfile.plate?.trim().toUpperCase() || undefined,
      notes: 'Ad ogni cambio olio — Sempre sostituito insieme all’olio motore',
    }),
  },
  {
    key: 'car_filtro_aria',
    group: 'Tagliando / Motore',
    intervalBadge: '1–2 anni · 15–30k km',
    label: 'Filtro aria motore',
    description: 'Ogni 1–2 anni o 15.000–30.000 km — Prima se si percorre spesso sterrato/polvere',
    build: (todayIso, carProfile) => ({
      title: `Filtro aria motore (${carProfile.plate})`,
      category: 'auto_manutenzione',
      startDate: todayIso,
      durationYears: 1,
      durationMonths: 0,
      durationDays: 0,
      trackKm: true,
      startKm: carProfile.currentKm ?? 150000,
      intervalKm: 20000,
      notifyEnabled: true,
      leadMonths: 1,
      leadDays: 0,
      notifyEmail: true,
      notifyWhatsapp: false,
      renewable: true,
      completed: false,
      renewalCount: 0,
      vehiclePlate: carProfile.plate?.trim().toUpperCase() || undefined,
      notes: 'Ogni 1–2 anni / 15.000–30.000 km — Prima se si percorre spesso sterrato/polvere',
    }),
  },
  {
    key: 'car_filtro_abitacolo',
    group: 'Tagliando / Motore',
    intervalBadge: '1 anno · 15k km',
    label: 'Filtro abitacolo (antipolline)',
    description: 'Ogni 1 anno o 15.000 km — Consigliato prima della primavera/estate',
    build: (todayIso, carProfile) => ({
      title: `Filtro abitacolo antipolline (${carProfile.plate})`,
      category: 'auto_manutenzione',
      startDate: todayIso,
      durationYears: 1,
      durationMonths: 0,
      durationDays: 0,
      trackKm: true,
      startKm: carProfile.currentKm ?? 150000,
      intervalKm: 15000,
      notifyEnabled: true,
      leadMonths: 1,
      leadDays: 0,
      notifyEmail: true,
      notifyWhatsapp: false,
      renewable: true,
      completed: false,
      renewalCount: 0,
      vehiclePlate: carProfile.plate?.trim().toUpperCase() || undefined,
      notes: 'Ogni 1 anno / 15.000 km — Consigliato prima della primavera/estate',
    }),
  },
  {
    key: 'car_filtro_carburante',
    group: 'Tagliando / Motore',
    intervalBadge: '2–4 anni · 30–60k km',
    label: 'Filtro carburante',
    description: 'Ogni 2–4 anni o 30.000–60.000 km — Fondamentale sui motori diesel',
    build: (todayIso, carProfile) => ({
      title: `Filtro carburante (${carProfile.plate})`,
      category: 'auto_manutenzione',
      startDate: todayIso,
      durationYears: 2,
      durationMonths: 0,
      durationDays: 0,
      trackKm: true,
      startKm: carProfile.currentKm ?? 150000,
      intervalKm: 40000,
      notifyEnabled: true,
      leadMonths: 1,
      leadDays: 0,
      notifyEmail: true,
      notifyWhatsapp: false,
      renewable: true,
      completed: false,
      renewalCount: 0,
      vehiclePlate: carProfile.plate?.trim().toUpperCase() || undefined,
      notes: 'Ogni 2–4 anni / 30.000–60.000 km — Fondamentale sui motori diesel',
    }),
  },
  {
    key: 'car_candele',
    group: 'Tagliando / Motore',
    intervalBadge: '3–4 anni · 30–60k km',
    label: 'Candele di accensione',
    description: 'Ogni 3–4 anni o 30.000–60.000 km — Solo benzina/GPL/metano (90k km se all’iridio)',
    build: (todayIso, carProfile) => ({
      title: `Candele di accensione (${carProfile.plate})`,
      category: 'auto_manutenzione',
      startDate: normalizeReminderDateIso(carProfile.sparkPlugsDate) || todayIso,
      durationYears: 3,
      durationMonths: 0,
      durationDays: 0,
      trackKm: true,
      startKm: carProfile.sparkPlugsKm ?? carProfile.currentKm ?? 150000,
      intervalKm: 30000,
      notifyEnabled: true,
      leadMonths: 2,
      leadDays: 0,
      notifyEmail: true,
      notifyWhatsapp: false,
      renewable: true,
      completed: false,
      renewalCount: 0,
      vehiclePlate: carProfile.plate?.trim().toUpperCase() || undefined,
      sourceCarDeadlineKey: 'spark_plugs',
      notes: 'Ogni 3–4 anni / 30.000–60.000 km — Solo benzina/GPL/metano (fino a 90.000 km se all’iridio)',
    }),
  },

  // ==================== MOTORE / DISTRIBUZIONE ====================
  {
    key: 'car_distribuzione',
    group: 'Motore / Distribuzione',
    intervalBadge: '5–6 anni · 100–160k km',
    label: 'Cinghia distribuzione + pompa acqua',
    description: 'Ogni 5–6 anni o 100.000–160.000 km — Non serve se con catena (salvo usura)',
    build: (todayIso, carProfile) => ({
      title: `Cinghia di distribuzione + pompa acqua (${carProfile.plate})`,
      category: 'auto_manutenzione',
      startDate: normalizeReminderDateIso(carProfile.timingBeltDate) || todayIso,
      durationYears: 5,
      durationMonths: 0,
      durationDays: 0,
      trackKm: true,
      startKm: carProfile.timingBeltKm ?? carProfile.currentKm ?? 150000,
      intervalKm: 120000,
      notifyEnabled: true,
      leadMonths: 3,
      leadDays: 0,
      notifyEmail: true,
      notifyWhatsapp: true,
      renewable: true,
      completed: false,
      renewalCount: 0,
      vehiclePlate: carProfile.plate?.trim().toUpperCase() || undefined,
      sourceCarDeadlineKey: 'timing_belt',
      notes: 'Ogni 5–6 anni / 100.000–160.000 km — Non serve se il motore ha la catena (salvo usura)',
    }),
  },
  {
    key: 'car_cinghia_servizi',
    group: 'Motore / Distribuzione',
    intervalBadge: '5–6 anni · 80–100k km',
    label: 'Cinghia dei servizi',
    description: 'Ogni 5–6 anni o 80.000–100.000 km — Spesso fatta insieme alla distribuzione',
    build: (todayIso, carProfile) => ({
      title: `Cinghia dei servizi (${carProfile.plate})`,
      category: 'auto_manutenzione',
      startDate: normalizeReminderDateIso(carProfile.timingBeltDate) || todayIso,
      durationYears: 5,
      durationMonths: 0,
      durationDays: 0,
      trackKm: true,
      startKm: carProfile.timingBeltKm ?? carProfile.currentKm ?? 150000,
      intervalKm: 90000,
      notifyEnabled: true,
      leadMonths: 2,
      leadDays: 0,
      notifyEmail: true,
      notifyWhatsapp: false,
      renewable: true,
      completed: false,
      renewalCount: 0,
      vehiclePlate: carProfile.plate?.trim().toUpperCase() || undefined,
      notes: 'Ogni 5–6 anni / 80.000–100.000 km — Spesso fatta insieme alla distribuzione',
    }),
  },

  // ==================== ELETTRONICA ====================
  {
    key: 'car_battery',
    group: 'Elettronica',
    intervalBadge: '3–5 anni',
    label: 'Batteria auto',
    description: 'Ogni 3–5 anni — Dura meno con tragitti brevi o Start&Stop · capacità %',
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
      vehiclePlate: carProfile.plate?.trim().toUpperCase() || undefined,
      sourceCarDeadlineKey: 'battery',
      capacityPct: 100,
      capacityCheckedDate: todayIso,
      notes: undefined,
    }),
  },

  // ==================== LIQUIDI ====================
  {
    key: 'car_liquido_freni',
    group: 'Liquidi',
    intervalBadge: 'Ogni 2 anni',
    label: 'Liquido freni',
    description: 'Ogni 2 anni — Assorbe umidità nel tempo perdendo efficacia',
    build: (todayIso, carProfile) => ({
      title: `Liquido freni (${carProfile.plate})`,
      category: 'auto_manutenzione',
      startDate: normalizeReminderDateIso(carProfile.brakeFluidDate) || todayIso,
      durationYears: 2,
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
      vehiclePlate: carProfile.plate?.trim().toUpperCase() || undefined,
      sourceCarDeadlineKey: 'brake_fluid',
      notes: 'Ogni 2 anni — Assorbe umidità nel tempo perdendo efficacia',
    }),
  },
  {
    key: 'car_liquido_refrigerante',
    group: 'Liquidi',
    intervalBadge: 'Ogni 4–5 anni',
    label: 'Liquido refrigerante',
    description: 'Ogni 4–5 anni — Controllo livello ad ogni tagliando',
    build: (todayIso, carProfile) => ({
      title: `Liquido refrigerante (${carProfile.plate})`,
      category: 'auto_manutenzione',
      startDate: normalizeReminderDateIso(carProfile.coolantDate) || todayIso,
      durationYears: 4,
      durationMonths: 0,
      durationDays: 0,
      notifyEnabled: true,
      leadMonths: 2,
      leadDays: 0,
      notifyEmail: true,
      notifyWhatsapp: false,
      renewable: true,
      completed: false,
      renewalCount: 0,
      vehiclePlate: carProfile.plate?.trim().toUpperCase() || undefined,
      sourceCarDeadlineKey: 'coolant',
      notes: 'Ogni 4–5 anni — Controllo livello ad ogni tagliando',
    }),
  },
  {
    key: 'car_olio_cambio',
    group: 'Liquidi',
    intervalBadge: '5–6 anni · 60–100k km',
    label: 'Olio cambio',
    description: 'Ogni 5–6 anni o 60.000–100.000 km — Più frequente su cambi automatici (60–80k km)',
    build: (todayIso, carProfile) => ({
      title: `Olio cambio (${carProfile.plate})`,
      category: 'auto_manutenzione',
      startDate: todayIso,
      durationYears: 5,
      durationMonths: 0,
      durationDays: 0,
      trackKm: true,
      startKm: carProfile.currentKm ?? 150000,
      intervalKm: 80000,
      notifyEnabled: true,
      leadMonths: 2,
      leadDays: 0,
      notifyEmail: true,
      notifyWhatsapp: false,
      renewable: true,
      completed: false,
      renewalCount: 0,
      vehiclePlate: carProfile.plate?.trim().toUpperCase() || undefined,
      notes: 'Ogni 5–6 anni / 60.000–100.000 km — Più frequente sui cambi automatici (60–80k km)',
    }),
  },
  {
    key: 'car_adblue',
    group: 'Liquidi',
    intervalBadge: '10–15k km (Diesel)',
    label: 'Additivo AdBlue (Diesel Euro 6)',
    description: 'Ogni 10.000–15.000 km (solo Diesel Euro 6) — Rabbocco su avviso computer di bordo',
    build: (todayIso, carProfile) => ({
      title: `Rabbocco Additivo AdBlue (${carProfile.plate})`,
      category: 'auto_manutenzione',
      startDate: todayIso,
      durationYears: 1,
      durationMonths: 0,
      durationDays: 0,
      trackKm: true,
      startKm: carProfile.currentKm ?? 150000,
      intervalKm: 12000,
      notifyEnabled: true,
      leadMonths: 1,
      leadDays: 0,
      notifyEmail: true,
      notifyWhatsapp: false,
      renewable: true,
      completed: false,
      renewalCount: 0,
      vehiclePlate: carProfile.plate?.trim().toUpperCase() || undefined,
      notes: 'Solo Diesel Euro 6 — Ogni 10.000–15.000 km (rabbocco su avviso computer di bordo)',
    }),
  },
  {
    key: 'car_clima_ac',
    group: 'Liquidi',
    intervalBadge: 'Ogni 2–3 anni',
    label: 'Gas climatizzatore (A/C)',
    description: 'Ogni 2–3 anni — Ricarica gas e igienizzazione circuito clima',
    build: (todayIso, carProfile) => ({
      title: `Ricarica Gas Climatizzatore A/C (${carProfile.plate})`,
      category: 'auto_manutenzione',
      startDate: todayIso,
      durationYears: 2,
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
      vehiclePlate: carProfile.plate?.trim().toUpperCase() || undefined,
      notes: 'Ogni 2–3 anni — Ricarica e igienizzazione circuito climatizzatore',
    }),
  },

  // ==================== FRENI ====================
  {
    key: 'car_pastiglie_freni',
    group: 'Freni',
    intervalBadge: '30–50k km',
    label: 'Pastiglie freni',
    description: 'Ogni 30.000–50.000 km — Variabile in base allo stile di guida (città/autostrada)',
    build: (todayIso, carProfile) => ({
      title: `Controllo / Cambio Pastiglie Freni (${carProfile.plate})`,
      category: 'auto_manutenzione',
      startDate: todayIso,
      durationYears: 3,
      durationMonths: 0,
      durationDays: 0,
      trackKm: true,
      startKm: carProfile.currentKm ?? 150000,
      intervalKm: 40000,
      notifyEnabled: true,
      leadMonths: 1,
      leadDays: 0,
      notifyEmail: true,
      notifyWhatsapp: false,
      renewable: true,
      completed: false,
      renewalCount: 0,
      vehiclePlate: carProfile.plate?.trim().toUpperCase() || undefined,
      notes: 'Ogni 30.000–50.000 km — Molto variabile in base allo stile di guida (città/autostrada)',
    }),
  },
  {
    key: 'car_dischi_freni',
    group: 'Freni',
    intervalBadge: '70–100k km',
    label: 'Dischi freno',
    description: 'Ogni 70.000–100.000 km — Circa ogni 2 cambi di pastiglie',
    build: (todayIso, carProfile) => ({
      title: `Dischi freno (${carProfile.plate})`,
      category: 'auto_manutenzione',
      startDate: todayIso,
      durationYears: 5,
      durationMonths: 0,
      durationDays: 0,
      trackKm: true,
      startKm: carProfile.currentKm ?? 150000,
      intervalKm: 80000,
      notifyEnabled: true,
      leadMonths: 2,
      leadDays: 0,
      notifyEmail: true,
      notifyWhatsapp: false,
      renewable: true,
      completed: false,
      renewalCount: 0,
      vehiclePlate: carProfile.plate?.trim().toUpperCase() || undefined,
      notes: 'Ogni 70.000–100.000 km — Circa ogni 2 cambi di pastiglie',
    }),
  },

  // ==================== PNEUMATICI ====================
  {
    key: 'car_gomme_sostituzione',
    group: 'Pneumatici',
    intervalBadge: '4–5 anni · 40–50k km',
    label: 'Sostituzione gomme',
    description: 'Ogni 4–5 anni o 40.000–50.000 km — Dopo 5 anni la mescola indurisce',
    build: (todayIso, carProfile) => ({
      title: `Sostituzione Gomme (${carProfile.plate})`,
      category: 'auto_manutenzione',
      startDate: todayIso,
      durationYears: 4,
      durationMonths: 0,
      durationDays: 0,
      trackKm: true,
      startKm: carProfile.currentKm ?? 150000,
      intervalKm: 45000,
      notifyEnabled: true,
      leadMonths: 2,
      leadDays: 0,
      notifyEmail: true,
      notifyWhatsapp: true,
      renewable: true,
      completed: false,
      renewalCount: 0,
      vehiclePlate: carProfile.plate?.trim().toUpperCase() || undefined,
      notes: 'Ogni 4–5 anni / 40.000–50.000 km — Anche con battistrada residuo, dopo 5 anni la mescola indurisce',
    }),
  },
  {
    key: 'car_gomme_stagionale',
    group: 'Pneumatici',
    intervalBadge: '15 apr / 15 nov',
    featured: true,
    label: 'Cambio gomme stagionale',
    description: '2 volte l’anno (15 apr / 15 nov) — Non necessario con 4 stagioni o catene',
    build: (todayIso, carProfile) => {
      const cycle = computeSeasonalTireCycle(todayIso);
      return {
        title: `Cambio Gomme Stagionale (${carProfile.plate})`,
        category: 'auto_manutenzione',
        startDate: cycle.startDate,
        durationYears: 0,
        durationMonths: cycle.durationMonths,
        durationDays: 0,
        notifyEnabled: true,
        leadMonths: 0,
        leadDays: 21,
        notifyEmail: true,
        notifyWhatsapp: true,
        renewable: true,
        completed: false,
        renewalCount: 0,
        vehiclePlate: carProfile.plate?.trim().toUpperCase() || undefined,
        notes: `2 volte l'anno (15 apr / 15 nov) — Prossimo: ${cycle.seasonLabel}. Non necessario con gomme 4 stagioni o catene a bordo`,
      };
    },
  },
  {
    key: 'car_gomme_inversione',
    group: 'Pneumatici',
    intervalBadge: '1 anno · 10–15k km',
    label: 'Inversione gomme (rotazione)',
    description: 'Ogni 1 anno o 10.000–15.000 km — Per consumo uniforme anteriore e posteriore',
    build: (todayIso, carProfile) => ({
      title: `Inversione / Rotazione Gomme (${carProfile.plate})`,
      category: 'auto_manutenzione',
      startDate: todayIso,
      durationYears: 1,
      durationMonths: 0,
      durationDays: 0,
      trackKm: true,
      startKm: carProfile.currentKm ?? 150000,
      intervalKm: 12000,
      notifyEnabled: true,
      leadMonths: 1,
      leadDays: 0,
      notifyEmail: true,
      notifyWhatsapp: false,
      renewable: true,
      completed: false,
      renewalCount: 0,
      vehiclePlate: carProfile.plate?.trim().toUpperCase() || undefined,
      notes: 'Ogni 1 anno / 10.000–15.000 km — Per consumare in modo uniforme anteriore e posteriore',
    }),
  },
  {
    key: 'car_convergenza',
    group: 'Pneumatici',
    intervalBadge: 'Ad ogni treno gomme',
    label: 'Convergenza ed equilibratura',
    description: 'Ad ogni cambio treno gomme — O dopo urti forti su buche/marciapiedi',
    build: (todayIso, carProfile) => ({
      title: `Convergenza ed Equilibratura (${carProfile.plate})`,
      category: 'auto_manutenzione',
      startDate: todayIso,
      durationYears: 2,
      durationMonths: 0,
      durationDays: 0,
      trackKm: true,
      startKm: carProfile.currentKm ?? 150000,
      intervalKm: 20000,
      notifyEnabled: true,
      leadMonths: 1,
      leadDays: 0,
      notifyEmail: true,
      notifyWhatsapp: false,
      renewable: true,
      completed: false,
      renewalCount: 0,
      vehiclePlate: carProfile.plate?.trim().toUpperCase() || undefined,
      notes: 'Ad ogni cambio treno gomme — O dopo urti forti su buche/marciapiedi',
    }),
  },

  // ==================== DOTAZIONI ====================
  {
    key: 'car_tergicristallo',
    group: 'Dotazioni',
    intervalBadge: 'Ogni 1–2 anni',
    label: 'Spazzole tergicristallo',
    description: 'Ogni 1–2 anni — Preferibilmente prima dell’autunno',
    build: (todayIso, carProfile) => ({
      title: `Spazzole tergicristallo (${carProfile.plate})`,
      category: 'auto_manutenzione',
      startDate: todayIso,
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
      vehiclePlate: carProfile.plate?.trim().toUpperCase() || undefined,
      notes: 'Ogni 1–2 anni — Preferibilmente prima dell’autunno',
    }),
  },
  {
    key: 'car_kit_gonfiaggio',
    group: 'Dotazioni',
    intervalBadge: 'Ogni 4–5 anni',
    label: 'Kit gonfiaggio (liquido sigillante)',
    description: 'Ogni 4–5 anni — Controllare la data di scadenza sul flacone',
    build: (todayIso, carProfile) => ({
      title: `Scadenza Kit Gonfiaggio / Sigillante (${carProfile.plate})`,
      category: 'auto_manutenzione',
      startDate: todayIso,
      durationYears: 4,
      durationMonths: 0,
      durationDays: 0,
      notifyEnabled: true,
      leadMonths: 2,
      leadDays: 0,
      notifyEmail: true,
      notifyWhatsapp: false,
      renewable: true,
      completed: false,
      renewalCount: 0,
      vehiclePlate: carProfile.plate?.trim().toUpperCase() || undefined,
      notes: 'Ogni 4–5 anni — Controllare la data di scadenza sul flacone del liquido sigillante',
    }),
  },

  // ==================== CASA & ACQUISTI ====================
  {
    key: 'amazon_return',
    group: 'Casa & Acquisti',
    intervalBadge: '2 anni',
    featured: true,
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
    group: 'Casa & Acquisti',
    intervalBadge: '30 anni',
    label: 'Mutuo Casa (30 anni)',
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
];

const PRESET_TITLE_MATCHERS: Record<string, RegExp> = {
  car_revisione: /\brevisione\b/i,
  car_bombola_gpl: /bombol[ae]\s*gpl|serbatoio\s*gpl/i,
  car_bombola_metano: /bombol[ae]\s*metano/i,
  car_patente: /\bpatente\b/i,
  car_filtro_olio: /filtro\s*olio/i,
  car_filtro_aria: /filtro\s*aria/i,
  car_filtro_abitacolo: /filtro\s*(abitacolo|antipolline)/i,
  car_filtro_carburante: /filtro\s*(carburante|gasolio|benzina)/i,
  car_candele: /\bcandele\b/i,
  car_distribuzione: /\bdistribuzione\b|pompa\s*acqua/i,
  car_cinghia_servizi: /cinghia.*servizi/i,
  car_liquido_freni: /liquido\s*freni|olio\s*freni/i,
  car_liquido_refrigerante: /refrigerante|antigelo|radiatore/i,
  car_olio_cambio: /olio\s*(del\s*)?cambio/i,
  car_adblue: /\badblue\b/i,
  car_clima_ac: /climatizzatore|ricarica\s*(a\/c|clima|gas)/i,
  car_pastiglie_freni: /pastiglie\s*fren/i,
  car_dischi_freni: /dischi\s*fren/i,
  car_gomme_sostituzione: /sostituzione\s*gomm|cambio\s*pneumatici/i,
  car_gomme_stagionale: /gomme\s*stagional/i,
  car_gomme_inversione: /inversione\s*gomm|rotazione\s*gomm/i,
  car_convergenza: /convergenza|equilibratura/i,
  car_tergicristallo: /tergicristall|spazzole/i,
  car_kit_gonfiaggio: /kit\s*gonfiaggio|sigillante/i,
};

const PRESET_TO_CAR_DEADLINE_KEY: Record<string, NonNullable<HomeReminderRecord['sourceCarDeadlineKey']>> = {
  car_bollo: 'bollo',
  car_insurance: 'insurance',
  car_revisione: 'revisione',
  car_bombola_gpl: 'lpg_tank',
  car_patente: 'license',
  car_oil: 'oil',
  car_candele: 'spark_plugs',
  car_distribuzione: 'timing_belt',
  car_battery: 'battery',
  car_liquido_freni: 'brake_fluid',
  car_liquido_refrigerante: 'coolant',
  car_gomme_sostituzione: 'tires',
};

export function isReminderPresetAlreadyPresent(
  presetKey: string,
  reminders: Pick<HomeReminderRecord, 'title' | 'category' | 'completed' | 'sourceCarDeadlineKey'>[]
): boolean {
  const activeReminders = reminders.filter((r) => !r.completed);
  if (presetKey === 'amazon_return') return false;
  const deadlineKey = PRESET_TO_CAR_DEADLINE_KEY[presetKey];
  if (deadlineKey && activeReminders.some((r) => r.sourceCarDeadlineKey === deadlineKey)) {
    return true;
  }
  if (presetKey === 'car_battery') {
    return activeReminders.some((r) => isCarBatteryReminder(r));
  }
  if (presetKey === 'car_insurance') {
    return activeReminders.some((r) => isCarInsuranceReminder(r));
  }
  if (presetKey === 'car_oil') {
    return activeReminders.some(
      (r) =>
        (r.category === 'auto_manutenzione' && /cambio\s*olio|\bolio\s*motore\b/i.test(r.title)) ||
        /cambio\s*olio/i.test(r.title)
    );
  }
  if (presetKey === 'car_bollo') {
    return activeReminders.some(
      (r) =>
        (r.category === 'auto_pagamento' && /\bbollo\b/i.test(r.title)) ||
        /\bbollo\s*auto\b/i.test(r.title)
    );
  }
  if (presetKey === 'mortgage_30y') {
    return activeReminders.some(
      (r) =>
        (r.category === 'casa_mutuo' && /\bmutuo\b/i.test(r.title)) ||
        /\bmutuo\b/i.test(r.title)
    );
  }
  const matcher = PRESET_TITLE_MATCHERS[presetKey];
  if (matcher) {
    return activeReminders.some((r) => matcher.test(r.title));
  }
  return false;
}

const FREQUENT_PRESET_PRIORITY: string[] = [
  'amazon_return',
  'car_gomme_stagionale',
  'car_bollo',
  'car_insurance',
  'car_oil',
  'car_revisione',
  'car_filtro_abitacolo',
  'car_gomme_inversione',
  'car_tergicristallo',
  'car_filtro_olio',
  'car_filtro_aria',
  'car_clima_ac',
  'car_liquido_freni',
  'car_battery',
  'car_pastiglie_freni',
  'car_convergenza',
  'car_filtro_carburante',
  'car_candele',
  'car_gomme_sostituzione',
];

const LONG_TERM_PRESET_KEYS = new Set([
  'car_bombola_gpl',
  'car_bombola_metano',
  'car_patente',
  'car_distribuzione',
  'car_cinghia_servizi',
  'car_olio_cambio',
  'car_dischi_freni',
  'mortgage_30y',
]);

export function getFeaturedReminderPresets(
  availablePresets: ReminderTemplatePreset[],
  limit = 6
): ReminderTemplatePreset[] {
  const rankMap = new Map<string, number>();
  FREQUENT_PRESET_PRIORITY.forEach((key, idx) => rankMap.set(key, idx));

  const frequentPool = availablePresets.filter((p) => !LONG_TERM_PRESET_KEYS.has(p.key));
  const pool = frequentPool.length > 0 ? frequentPool : availablePresets;

  return [...pool]
    .sort((a, b) => {
      const ra = rankMap.get(a.key) ?? 999;
      const rb = rankMap.get(b.key) ?? 999;
      return ra - rb;
    })
    .slice(0, limit);
}

export function getAvailableReminderPresets(
  reminders: Pick<HomeReminderRecord, 'title' | 'category' | 'completed' | 'sourceCarDeadlineKey'>[]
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
      const pct = formatReminderProgressPct(lifecycle, reminder.completed);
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
