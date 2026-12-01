import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Bell,
  BellOff,
  BellRing,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Gauge,
  LayoutGrid,
  List,
  Mail,
  MessageCircle,
  Pencil,
  Plus,
  RefreshCw,
  Repeat,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import {
  CarProfile,
  HomeReminderRecord,
  ReminderCategory,
  ReminderNotificationConfig,
} from '../types/home';
import { auth } from '../firebase';
import { resolveApiUrl } from '../utils/apiBase';
import {
  addDaysToIso,
  buildDailyReminderDigestText,
  computeLocalTargetMs,
  computeReminderLifecycle,
  formatIsoToItDate,
  formatTimeHHMM,
  normalizeReminderDateIso,
  normalizeTimeHHMM,
  REMINDER_CATEGORY_META,
  REMINDER_PRESETS,
  ReminderLifecycleInfo,
  ReminderTemplatePreset,
} from '../utils/remindersStore';
import { AccessUnlockBanner } from './AccessUnlockBanner';
import { RemindersMobileView } from './RemindersMobileView';
import { SwipeableSheet } from './SwipeableSheet';

interface RemindersViewProps {
  reminders: HomeReminderRecord[];
  notifyConfig: ReminderNotificationConfig;
  carProfile: CarProfile;
  todayIso: string;
  ownerUid?: string | null;
  readOnly?: boolean;
  isGmailConnected: boolean;
  sendingEmail: boolean;
  onSignIn?: () => void;
  onAddReminder: (reminder: Omit<HomeReminderRecord, 'id'>) => Promise<void>;
  onUpdateReminder: (id: string, reminder: Omit<HomeReminderRecord, 'id'>) => Promise<void>;
  onDeleteReminder: (id: string) => Promise<void>;
  onSaveNotifyConfig: (cfg: ReminderNotificationConfig) => Promise<void>;
  onSendDailyDigestEmail: (
    dueItems: { reminder: HomeReminderRecord; lifecycle: ReminderLifecycleInfo }[]
  ) => Promise<void>;
  onMarkNotifiedToday: (reminderIds: string[]) => Promise<void>;
}

function buildWhatsAppUrl(phoneRaw: string | undefined, text: string): string {
  const digits = (phoneRaw || '').replace(/[^\d]/g, '');
  const encoded = encodeURIComponent(text);
  return digits ? `https://wa.me/${digits}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

function toLocalIsoDate(dt: Date): string {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getBatteryCapacityMeta(capPct: number) {
  const clamped = Math.max(0, Math.min(100, Math.round(capPct)));
  if (clamped <= 40) {
    return {
      pct: clamped,
      statusLabel: 'Critica · da sostituire',
      shortLabel: 'Critica',
      textClass: 'text-rose-600 dark:text-rose-400',
      strokeClass: 'stroke-rose-500/75 dark:stroke-rose-400/75',
      fillStart: '#f43f5e',
      fillEnd: '#e11d48',
      terminalClass: 'fill-rose-500',
    };
  }
  if (clamped <= 65) {
    return {
      pct: clamped,
      statusLabel: 'Usura media · monitorare',
      shortLabel: 'Media',
      textClass: 'text-amber-600 dark:text-amber-300',
      strokeClass: 'stroke-amber-500/75 dark:stroke-amber-400/75',
      fillStart: '#f59e0b',
      fillEnd: '#d97706',
      terminalClass: 'fill-amber-500',
    };
  }
  return {
    pct: clamped,
    statusLabel: 'Salute buona',
    shortLabel: 'Buona',
    textClass: 'text-emerald-600 dark:text-emerald-300',
    strokeClass: 'stroke-emerald-500/75 dark:stroke-emerald-400/75',
    fillStart: '#10b981',
    fillEnd: '#059669',
    terminalClass: 'fill-emerald-500',
  };
}

export function BatteryCellVisual({
  percent,
  size = 'md',
}: {
  percent: number;
  size?: 'sm' | 'md';
}) {
  const uid = useId();
  const meta = getBatteryCapacityMeta(percent);
  const chamberTop = 13;
  const chamberHeight = 29;
  const fillH = Math.max(meta.pct > 0 ? 3 : 0, (chamberHeight * meta.pct) / 100);
  const fillY = chamberTop + chamberHeight - fillH;
  const dims = size === 'sm' ? 'w-9 h-7' : 'w-13 h-10';

  return (
    <svg viewBox="0 0 64 48" className={`${dims} shrink-0 select-none`} aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-grad`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={meta.fillStart} stopOpacity="0.95" />
          <stop offset="100%" stopColor={meta.fillEnd} stopOpacity="0.78" />
        </linearGradient>
        <clipPath id={`${uid}-clip`}>
          <rect x="8" y="13" width="48" height="29" rx="3.5" />
        </clipPath>
      </defs>

      <rect x="14" y="5.5" width="9" height="5" rx="1.5" className="fill-slate-400 dark:fill-slate-500" />
      <rect x="41" y="5.5" width="9" height="5" rx="1.5" className={meta.terminalClass} />

      <rect
        x="6"
        y="10.5"
        width="52"
        height="34"
        rx="5"
        className={`fill-slate-100 dark:fill-slate-950 ${meta.strokeClass}`}
        strokeWidth="2"
      />

      <g clipPath={`url(#${uid}-clip)`}>
        <rect x="8" y={fillY} width="48" height={fillH + 2} fill={`url(#${uid}-grad)`} />
        {meta.pct > 0 && meta.pct < 100 && (
          <line x1="8" y1={fillY} x2="56" y2={fillY} stroke="#ffffff" strokeOpacity="0.6" strokeWidth="1.2" />
        )}
        <line
          x1="20"
          y1="13"
          x2="20"
          y2="42"
          stroke="currentColor"
          strokeOpacity="0.14"
          strokeWidth="1"
          className="text-slate-900 dark:text-white"
        />
        <line
          x1="32"
          y1="13"
          x2="32"
          y2="42"
          stroke="currentColor"
          strokeOpacity="0.14"
          strokeWidth="1"
          className="text-slate-900 dark:text-white"
        />
        <line
          x1="44"
          y1="13"
          x2="44"
          y2="42"
          stroke="currentColor"
          strokeOpacity="0.14"
          strokeWidth="1"
          className="text-slate-900 dark:text-white"
        />
      </g>
    </svg>
  );
}

export type EnrichedReminderEntry = {
  reminder: HomeReminderRecord;
  lifecycle: ReminderLifecycleInfo;
};

export function RemindersView({
  reminders,
  notifyConfig,
  carProfile,
  todayIso,
  readOnly = false,
  isGmailConnected,
  sendingEmail,
  onSignIn,
  onAddReminder,
  onUpdateReminder,
  onDeleteReminder,
  onSaveNotifyConfig,
  onSendDailyDigestEmail,
  onMarkNotifiedToday,
}: RemindersViewProps) {
  const [filterCategory, setFilterCategory] = useState<
    'all' | ReminderCategory | 'in_scadenza' | 'rapidi' | 'completati'
  >('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>(() => {
    try {
      const saved = window.localStorage.getItem('myhome_reminders_view_mode_v1');
      if (saved === 'list' || saved === 'grid') return saved;
    } catch {
      // ignore storage issues
    }
    return 'list';
  });
  useEffect(() => {
    try {
      window.localStorage.setItem('myhome_reminders_view_mode_v1', viewMode);
    } catch {
      // ignore storage issues
    }
  }, [viewMode]);

  const [nowMs, setNowMs] = useState(() => Date.now());
  const hasActiveQuickReminders = useMemo(
    () => reminders.some((r) => r.isQuick && !r.completed),
    [reminders]
  );
  useEffect(() => {
    if (!hasActiveQuickReminders) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 15_000);
    return () => window.clearInterval(id);
  }, [hasActiveQuickReminders]);

  const notifiedQuickSessionRef = useRef<Set<string>>(new Set());

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<HomeReminderRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [mobileActionTarget, setMobileActionTarget] = useState<EnrichedReminderEntry | null>(null);

  const [notice, setNotice] = useState<{ tone: 'ok' | 'err' | 'info'; text: string } | null>(null);

  // Quick Reminder Creator states
  const [qTitle, setQTitle] = useState('');
  const [qNotes, setQNotes] = useState('');
  const [qPresetKey, setQPresetKey] = useState<
    '1h' | '3h' | '6h' | '12h' | 'tomorrow' | 'custom'
  >('tomorrow');
  const [qAlertStartDate, setQAlertStartDate] = useState(() => addDaysToIso(todayIso, 1));
  const [qDueTime, setQDueTime] = useState('09:00');
  const [qTargetAtMsOverride, setQTargetAtMsOverride] = useState<number | null>(null);
  const [qRepeatDaily, setQRepeatDaily] = useState(false);
  const [qNotifyEmail, setQNotifyEmail] = useState(false);
  const [qNotifyWhatsapp, setQNotifyWhatsapp] = useState(true);
  const [qSaving, setQSaving] = useState(false);

  const qTitleInputRef = useRef<HTMLInputElement | null>(null);
  const qNotesInputRef = useRef<HTMLInputElement | null>(null);
  const qDateInputRef = useRef<HTMLInputElement | null>(null);
  const qFocusedInputKindRef = useRef<'title' | 'notes' | null>(null);

  const [savingCfg, setSavingCfg] = useState(false);
  const [sendingWhatsappBot, setSendingWhatsappBot] = useState(false);
  const [verifyingWhatsappBot, setVerifyingWhatsappBot] = useState(false);

  // Form states
  const [fTitle, setFTitle] = useState('');
  const [fCategory, setFCategory] = useState<ReminderCategory>('auto_manutenzione');
  const [fStartDate, setFStartDate] = useState(todayIso);
  const [fDurationYears, setFDurationYears] = useState('1');
  const [fDurationMonths, setFDurationMonths] = useState('0');
  const [fDurationDays, setFDurationDays] = useState('0');
  const [fCustomEndDate, setFCustomEndDate] = useState('');
  const [fIsQuick, setFIsQuick] = useState(false);
  const [fDueTime, setFDueTime] = useState('');
  const [fAlertStartDate, setFAlertStartDate] = useState(() => addDaysToIso(todayIso, 1));
  const [fRepeatDaily, setFRepeatDaily] = useState(false);
  const [fTrackKm, setFTrackKm] = useState(false);
  const [fStartKm, setFStartKm] = useState(
    carProfile.currentKm !== undefined ? String(carProfile.currentKm) : '150000'
  );
  const [fIntervalKm, setFIntervalKm] = useState('15000');
  const [fNotifyEnabled, setFNotifyEnabled] = useState(true);
  const [fLeadMonths, setFLeadMonths] = useState('2');
  const [fLeadDays, setFLeadDays] = useState('0');
  const [fNotifyEmail, setFNotifyEmail] = useState(false);
  const [fNotifyWhatsapp, setFNotifyWhatsapp] = useState(true);
  const [fRenewable, setFRenewable] = useState(true);
  const [fCapacityPct, setFCapacityPct] = useState('');
  const [fCapacityCheckedDate, setFCapacityCheckedDate] = useState('');
  const [fNotes, setFNotes] = useState('');

  const enrichedReminders = useMemo<EnrichedReminderEntry[]>(() => {
    return reminders
      .map((r) => ({
        reminder: r,
        lifecycle: computeReminderLifecycle(r, todayIso, carProfile.currentKm, nowMs),
      }))
      .sort((a, b) => {
        if (a.reminder.completed !== b.reminder.completed) {
          return a.reminder.completed ? 1 : -1;
        }
        const aUrgent = a.lifecycle.isOverdue || Boolean(a.lifecycle.isQuickTriggered);
        const bUrgent = b.lifecycle.isOverdue || Boolean(b.lifecycle.isQuickTriggered);
        if (aUrgent !== bUrgent) {
          return aUrgent ? -1 : 1;
        }
        if (a.lifecycle.isInWarningWindow !== b.lifecycle.isInWarningWindow) {
          return a.lifecycle.isInWarningWindow ? -1 : 1;
        }
        if (a.reminder.isQuick && b.reminder.isQuick) {
          const aMs = a.reminder.targetAtMs ?? Number.MAX_SAFE_INTEGER;
          const bMs = b.reminder.targetAtMs ?? Number.MAX_SAFE_INTEGER;
          if (aMs !== bMs) return aMs - bMs;
        }
        return a.lifecycle.remainingDays - b.lifecycle.remainingDays;
      });
  }, [reminders, todayIso, carProfile.currentKm, nowMs]);

  const warningItems = useMemo(
    () => enrichedReminders.filter((x) => x.lifecycle.isInWarningWindow),
    [enrichedReminders]
  );

  const triggeredQuickItems = useMemo(
    () =>
      enrichedReminders.filter(
        (x) => x.reminder.isQuick && !x.reminder.completed && x.lifecycle.isQuickTriggered
      ),
    [enrichedReminders]
  );

  useEffect(() => {
    if (triggeredQuickItems.length === 0) return;
    for (const { reminder } of triggeredQuickItems) {
      if (notifiedQuickSessionRef.current.has(reminder.id)) continue;
      notifiedQuickSessionRef.current.add(reminder.id);
      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted' &&
        typeof reminder.targetAtMs === 'number' &&
        nowMs - reminder.targetAtMs < 30 * 60_000
      ) {
        try {
          new Notification(`Promemoria: ${reminder.title}`, {
            body: reminder.notes || (reminder.repeatDaily ? 'Promemoria giornaliero attivo' : 'Promemoria rapido scattato'),
            tag: `myhome-quick-${reminder.id}`,
          });
        } catch {
          // ignore Notification error in restricted contexts
        }
      }
    }
  }, [triggeredQuickItems, nowMs]);

  const dueTodayItems = useMemo(
    () => enrichedReminders.filter((x) => x.lifecycle.needsNotificationToday),
    [enrichedReminders]
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredItems = useMemo(() => {
    return enrichedReminders.filter(({ reminder, lifecycle }) => {
      if (
        filterCategory === 'in_scadenza' &&
        !(lifecycle.isInWarningWindow || lifecycle.isOverdue || lifecycle.isQuickTriggered)
      ) {
        return false;
      }
      if (filterCategory === 'rapidi' && (!reminder.isQuick || reminder.completed)) {
        return false;
      }
      if (filterCategory === 'completati' && !reminder.completed) {
        return false;
      }
      if (
        filterCategory !== 'all' &&
        filterCategory !== 'in_scadenza' &&
        filterCategory !== 'rapidi' &&
        filterCategory !== 'completati' &&
        (reminder.category !== filterCategory || reminder.completed)
      ) {
        return false;
      }
      if (normalizedQuery) {
        const catLabel = REMINDER_CATEGORY_META[reminder.category]?.label || '';
        const haystack = [
          reminder.title,
          reminder.notes,
          catLabel,
          reminder.isQuick ? 'promemoria rapido' : '',
          reminder.repeatDaily ? 'ripeti ogni giorno giornaliero' : '',
          formatIsoToItDate(lifecycle.dueDateIso),
          lifecycle.remainingHumanLabel,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(normalizedQuery)) return false;
      }
      return true;
    });
  }, [enrichedReminders, filterCategory, normalizedQuery]);

  const digestPayload = useMemo(() => {
    const items = dueTodayItems.length > 0 ? dueTodayItems : warningItems;
    return buildDailyReminderDigestText(items, carProfile);
  }, [dueTodayItems, warningItems, carProfile]);

  function applyPresetToForm(preset: ReminderTemplatePreset) {
    const built = preset.build(todayIso, carProfile);
    setFTitle(built.title);
    setFCategory(built.category);
    setFStartDate(built.startDate);
    setFDurationYears(String(built.durationYears ?? 0));
    setFDurationMonths(String(built.durationMonths ?? 0));
    setFDurationDays(String(built.durationDays ?? 0));
    setFCustomEndDate(built.customEndDate || '');
    setFIsQuick(Boolean(built.isQuick));
    setFDueTime(built.dueTime || '');
    setFAlertStartDate(built.alertStartDate || built.startDate || todayIso);
    setFRepeatDaily(Boolean(built.repeatDaily));
    setFTrackKm(Boolean(built.trackKm));
    setFStartKm(built.startKm !== undefined ? String(built.startKm) : '150000');
    setFIntervalKm(built.intervalKm !== undefined ? String(built.intervalKm) : '15000');
    setFNotifyEnabled(built.notifyEnabled);
    setFLeadMonths(String(built.leadMonths));
    setFLeadDays(String(built.leadDays));
    setFNotifyEmail(built.notifyEmail);
    setFNotifyWhatsapp(built.notifyWhatsapp);
    setFRenewable(built.renewable);
    setFCapacityPct(built.capacityPct !== undefined ? String(built.capacityPct) : '');
    setFCapacityCheckedDate(built.capacityCheckedDate || '');
    setFNotes(built.notes || '');
  }

  function openNewForm(preset?: ReminderTemplatePreset, prefillTitle?: string) {
    setEditingId(null);
    if (preset) {
      applyPresetToForm(preset);
    } else {
      setFTitle(prefillTitle || '');
      setFCategory('auto_manutenzione');
      setFStartDate(todayIso);
      setFDurationYears('1');
      setFDurationMonths('0');
      setFDurationDays('0');
      setFCustomEndDate('');
      setFIsQuick(false);
      setFDueTime('');
      setFAlertStartDate(addDaysToIso(todayIso, 1));
      setFRepeatDaily(false);
      setFTrackKm(false);
      setFStartKm(carProfile.currentKm !== undefined ? String(carProfile.currentKm) : '150000');
      setFIntervalKm('15000');
      setFNotifyEnabled(true);
      setFLeadMonths('2');
      setFLeadDays('0');
      setFNotifyEmail(false);
      setFNotifyWhatsapp(true);
      setFRenewable(true);
      setFCapacityPct('');
      setFCapacityCheckedDate('');
      setFNotes('');
    }
    setShowForm(true);
  }

  function openEditForm(item: HomeReminderRecord) {
    const isBattery = /\bbatteria\b/i.test(item.title);
    const fallbackCap = isBattery ? carProfile.batteryCapacityPct : undefined;
    const fallbackCapDate = isBattery
      ? normalizeReminderDateIso(carProfile.batteryCapacityDate)
      : '';
    setEditingId(item.id);
    setFTitle(item.title);
    setFCategory(item.category);
    setFStartDate(item.startDate);
    setFDurationYears(String(item.durationYears ?? 0));
    setFDurationMonths(String(item.durationMonths ?? 0));
    setFDurationDays(String(item.durationDays ?? 0));
    setFCustomEndDate(item.customEndDate || '');
    setFIsQuick(Boolean(item.isQuick));
    setFDueTime(item.dueTime || '');
    setFAlertStartDate(item.alertStartDate || item.customEndDate || item.startDate);
    setFRepeatDaily(Boolean(item.repeatDaily));
    setFTrackKm(Boolean(item.trackKm));
    setFStartKm(item.startKm !== undefined ? String(item.startKm) : '');
    setFIntervalKm(item.intervalKm !== undefined ? String(item.intervalKm) : '15000');
    setFNotifyEnabled(item.notifyEnabled);
    setFLeadMonths(String(item.leadMonths));
    setFLeadDays(String(item.leadDays));
    setFNotifyEmail(item.notifyEmail);
    setFNotifyWhatsapp(item.notifyWhatsapp);
    setFRenewable(item.renewable);
    setFCapacityPct(
      item.capacityPct !== undefined
        ? String(item.capacityPct)
        : fallbackCap !== undefined
          ? String(fallbackCap)
          : ''
    );
    setFCapacityCheckedDate(item.capacityCheckedDate || fallbackCapDate || '');
    setFNotes(item.notes || '');
    setShowForm(true);
  }

  function captureDesktopFocusedInputAndPreventBlur(e: React.SyntheticEvent) {
    const active = typeof document !== 'undefined' ? document.activeElement : null;
    if (active === qTitleInputRef.current) {
      qFocusedInputKindRef.current = 'title';
    } else if (active === qNotesInputRef.current) {
      qFocusedInputKindRef.current = 'notes';
    } else {
      qFocusedInputKindRef.current = null;
    }
    e.preventDefault();
  }

  function restoreDesktopKeyboardIfNeeded() {
    const kind = qFocusedInputKindRef.current;
    qFocusedInputKindRef.current = null;
    const target =
      kind === 'notes'
        ? qNotesInputRef.current
        : kind === 'title'
          ? qTitleInputRef.current
          : null;
    if (target && document.activeElement !== target) {
      target.focus({ preventScroll: true });
    }
  }

  const keepDesktopKeyboardProps = {
    onPointerDown: captureDesktopFocusedInputAndPreventBlur,
    onMouseDown: (e: React.MouseEvent) => e.preventDefault(),
  };

  function applyQuickHoursPreset(
    hours: number,
    presetKey: '1h' | '3h' | '6h' | '12h'
  ) {
    const cleanHours = Math.max(1, Math.min(720, Math.round(hours)));
    const targetDt = new Date(Date.now() + cleanHours * 3_600_000);
    setQPresetKey(presetKey);
    setQAlertStartDate(toLocalIsoDate(targetDt));
    setQDueTime(formatTimeHHMM(targetDt));
    setQTargetAtMsOverride(targetDt.getTime());
    restoreDesktopKeyboardIfNeeded();
  }

  function applyQuickTomorrowPreset() {
    const tomorrowIso = addDaysToIso(todayIso, 1);
    setQPresetKey('tomorrow');
    setQAlertStartDate(tomorrowIso);
    setQDueTime((prev) => (prev && qPresetKey === 'tomorrow' ? prev : '09:00'));
    setQTargetAtMsOverride(null);
    restoreDesktopKeyboardIfNeeded();
  }

  async function handleAddQuickReminderDirect(payload: Omit<HomeReminderRecord, 'id'>) {
    if (readOnly) return;
    setNotice(null);
    await onAddReminder(payload);
    setNowMs(Date.now());
    const startIso = normalizeReminderDateIso(payload.alertStartDate) || todayIso;
    setNotice({
      tone: 'ok',
      text: `Promemoria rapido "${payload.title}" salvato (${
        startIso === todayIso ? 'parte oggi' : `parte dal ${formatIsoToItDate(startIso)}`
      }${payload.dueTime ? ` alle ${payload.dueTime}` : ''}${
        payload.repeatDaily ? ' · ripete ogni giorno' : ''
      }).`,
    });
  }

  async function handleRestoreReminderSnapshot(snapshot: HomeReminderRecord) {
    if (readOnly) return;
    const { id, ...rest } = snapshot;
    await onUpdateReminder(id, rest);
    setNowMs(Date.now());
    setNotice({
      tone: 'info',
      text: `Modifica annullata per "${snapshot.title}".`,
    });
  }

  async function handleSubmitQuickReminder(e: React.FormEvent) {
    e.preventDefault();
    if (!qTitle.trim() || readOnly) return;
    const now = Date.now();
    const alertStartIso = normalizeReminderDateIso(qAlertStartDate) || todayIso;
    const normTime = normalizeTimeHHMM(qDueTime) || undefined;
    const computedTargetMs =
      qTargetAtMsOverride && qTargetAtMsOverride > now - 60_000
        ? qTargetAtMsOverride
        : computeLocalTargetMs(alertStartIso, normTime || '09:00');

    const payload: Omit<HomeReminderRecord, 'id'> = {
      title: qTitle.trim().slice(0, 80),
      category: 'altro',
      startDate: todayIso,
      durationYears: 0,
      durationMonths: 0,
      durationDays: 0,
      customEndDate: alertStartIso,
      isQuick: true,
      dueTime: normTime,
      targetAtMs: computedTargetMs,
      createdAtMs: now,
      alertStartDate: alertStartIso,
      repeatDaily: qRepeatDaily,
      notifyEnabled: true,
      leadMonths: 0,
      leadDays: 0,
      notifyEmail: qNotifyEmail,
      notifyWhatsapp: qNotifyWhatsapp,
      renewable: false,
      completed: false,
      renewalCount: 0,
      notes: qNotes.trim().slice(0, 240) || undefined,
    };

    setQSaving(true);
    setNotice(null);
    try {
      await onAddReminder(payload);
      setNowMs(Date.now());
      setQTitle('');
      setQNotes('');
      if (qPresetKey === '1h' || qPresetKey === '3h' || qPresetKey === '6h' || qPresetKey === '12h') {
        const hrs = qPresetKey === '1h' ? 1 : qPresetKey === '3h' ? 3 : qPresetKey === '6h' ? 6 : 12;
        applyQuickHoursPreset(hrs, qPresetKey);
      } else if (qPresetKey === 'tomorrow') {
        setQAlertStartDate(addDaysToIso(todayIso, 1));
        setQTargetAtMsOverride(null);
      }
      setNotice({
        tone: 'ok',
        text: `Promemoria rapido "${payload.title}" salvato (${
          alertStartIso === todayIso ? 'parte oggi' : `parte dal ${formatIsoToItDate(alertStartIso)}`
        }${normTime ? ` alle ${normTime}` : ''}${qRepeatDaily ? ' · ripete ogni giorno' : ''}).`,
      });
    } finally {
      setQSaving(false);
    }
  }

  async function handleCompleteQuickToday(item: HomeReminderRecord) {
    if (readOnly) return;
    const { id, ...rest } = item;
    const tomorrowIso = addDaysToIso(todayIso, 1);
    const nextTargetMs = computeLocalTargetMs(tomorrowIso, item.dueTime || '09:00');
    await onUpdateReminder(id, {
      ...rest,
      alertStartDate: tomorrowIso,
      customEndDate: tomorrowIso,
      targetAtMs: nextTargetMs,
      lastNotifiedDate: todayIso,
      renewalCount: (item.renewalCount || 0) + 1,
    });
    setNowMs(Date.now());
    setNotice({
      tone: 'ok',
      text: `"${item.title}" segnato fatto per oggi. Prossimo avviso domani (${formatIsoToItDate(
        tomorrowIso
      )}).`,
    });
  }

  async function handleSnoozeQuickOneHour(item: HomeReminderRecord) {
    if (readOnly) return;
    const { id, ...rest } = item;
    const nextDt = new Date(Date.now() + 3_600_000);
    const nextIso = toLocalIsoDate(nextDt);
    const nextTime = formatTimeHHMM(nextDt);
    await onUpdateReminder(id, {
      ...rest,
      alertStartDate: nextIso,
      customEndDate: nextIso,
      dueTime: nextTime,
      targetAtMs: nextDt.getTime(),
      lastNotifiedDate: undefined,
    });
    notifiedQuickSessionRef.current.delete(id);
    setNowMs(Date.now());
    setNotice({
      tone: 'info',
      text: `"${item.title}" rimandato di 1 ora (alle ${nextTime}).`,
    });
  }

  async function handleQuickAddPreset(preset: ReminderTemplatePreset) {
    if (readOnly) return;
    setNotice(null);
    const payload = preset.build(todayIso, carProfile);
    await onAddReminder(payload);
    setNotice({
      tone: 'ok',
      text: `Promemoria "${payload.title}" creato con i parametri consigliati. Puoi modificarlo in qualsiasi momento.`,
    });
  }

  async function handleSubmitForm(e: React.FormEvent) {
    e.preventDefault();
    if (!fTitle.trim() || readOnly) return;
    const normStart = normalizeReminderDateIso(fStartDate) || todayIso;
    const normCustomEnd = normalizeReminderDateIso(fCustomEndDate) || undefined;
    const normAlertStart = normalizeReminderDateIso(fAlertStartDate) || todayIso;
    const normDueTime = normalizeTimeHHMM(fDueTime) || undefined;
    const existing = editingId ? reminders.find((r) => r.id === editingId) : undefined;
    const payload: Omit<HomeReminderRecord, 'id'> = fIsQuick
      ? {
          title: fTitle.trim(),
          category: fCategory,
          startDate: normStart,
          durationYears: 0,
          durationMonths: 0,
          durationDays: 0,
          customEndDate: normAlertStart,
          isQuick: true,
          dueTime: normDueTime,
          targetAtMs: computeLocalTargetMs(normAlertStart, normDueTime || '09:00'),
          createdAtMs: existing?.createdAtMs ?? Date.now(),
          alertStartDate: normAlertStart,
          repeatDaily: fRepeatDaily,
          notifyEnabled: fNotifyEnabled,
          leadMonths: 0,
          leadDays: 0,
          notifyEmail: fNotifyEnabled && fNotifyEmail,
          notifyWhatsapp: fNotifyEnabled && fNotifyWhatsapp,
          renewable: false,
          completed: existing?.completed ?? false,
          completedDate: existing?.completedDate,
          renewalCount: existing?.renewalCount ?? 0,
          lastNotifiedDate: existing?.lastNotifiedDate,
          notes: fNotes.trim() || undefined,
        }
      : {
          title: fTitle.trim(),
          category: fCategory,
          startDate: normStart,
          durationYears: Math.max(0, Number(fDurationYears) || 0),
          durationMonths: Math.max(0, Number(fDurationMonths) || 0),
          durationDays: Math.max(0, Number(fDurationDays) || 0),
          customEndDate: normCustomEnd,
          trackKm: fTrackKm,
          startKm: fTrackKm && fStartKm.trim() ? Number(fStartKm) : undefined,
          intervalKm: fTrackKm && fIntervalKm.trim() ? Number(fIntervalKm) : undefined,
          notifyEnabled: fNotifyEnabled,
          leadMonths: Math.max(0, Number(fLeadMonths) || 0),
          leadDays: Math.max(0, Number(fLeadDays) || 0),
          notifyEmail: fNotifyEnabled && fNotifyEmail,
          notifyWhatsapp: fNotifyEnabled && fNotifyWhatsapp,
          renewable: fRenewable,
          completed: existing?.completed ?? false,
          completedDate: existing?.completedDate,
          renewalCount: existing?.renewalCount ?? 0,
          lastNotifiedDate: existing?.lastNotifiedDate,
          capacityPct: (() => {
            const clean = fCapacityPct.trim().replace(',', '.');
            if (!clean) return undefined;
            const n = Number(clean);
            return Number.isFinite(n) ? Math.min(100, Math.max(0, Math.round(n * 10) / 10)) : undefined;
          })(),
          capacityCheckedDate: normalizeReminderDateIso(fCapacityCheckedDate) || undefined,
          notes: fNotes.trim() || undefined,
        };

    setSaving(true);
    try {
      if (editingId) {
        await onUpdateReminder(editingId, payload);
      } else {
        await onAddReminder(payload);
      }
      setShowForm(false);
      setEditingId(null);
    } finally {
      setSaving(false);
    }
  }

  async function handleRenewCycle(item: HomeReminderRecord) {
    if (readOnly) return;
    const { id, ...rest } = item;
    await onUpdateReminder(id, {
      ...rest,
      startDate: todayIso,
      startKm: item.trackKm ? (carProfile.currentKm ?? item.startKm) : item.startKm,
      completed: false,
      completedDate: undefined,
      lastNotifiedDate: undefined,
      capacityPct: undefined,
      capacityCheckedDate: undefined,
      renewalCount: (item.renewalCount || 0) + 1,
    });
    setNotice({
      tone: 'ok',
      text: `"${item.title}" rinnovato da oggi (${formatIsoToItDate(todayIso)}): nuovo ciclo avviato.`,
    });
  }

  async function handleToggleCompleted(item: HomeReminderRecord) {
    if (readOnly) return;
    const { id, ...rest } = item;
    const nextDone = !item.completed;
    await onUpdateReminder(id, {
      ...rest,
      completed: nextDone,
      completedDate: nextDone ? todayIso : undefined,
    });
    setNotice({
      tone: 'ok',
      text: nextDone
        ? `"${item.title}" segnato come completato: gli avvisi sono stati fermati.`
        : `"${item.title}" riaperto.`,
    });
  }

  async function confirmDelete() {
    if (!pendingDelete || readOnly) return;
    setDeleting(true);
    try {
      await onDeleteReminder(pendingDelete.id);
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  async function handleSendEmailNow() {
    const targets = dueTodayItems.length > 0 ? dueTodayItems : warningItems;
    if (targets.length === 0) return;
    setNotice(null);
    try {
      await onSendDailyDigestEmail(targets);
      setNotice({
        tone: 'ok',
        text: `Email promemoria inviata a ${notifyConfig.defaultEmail} per ${targets.length} ${
          targets.length === 1 ? 'scadenza' : 'scadenze'
        } e segnata per oggi.`,
      });
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Errore invio email tramite Gmail.',
      });
    }
  }

  async function callCallMeBotEndpoint(params: {
    phoneRaw: string;
    apiKeyRaw: string;
    mode: 'send' | 'test';
    text?: string;
  }): Promise<{
    ok: boolean;
    status: 'ok' | 'paused' | 'error';
    httpStatus?: number;
    resumeUrl?: string;
    resumePhone?: string;
    message: string;
    usedFallbackNoCors?: boolean;
  }> {
    const phoneDigits = params.phoneRaw.replace(/[^\d]/g, '');
    const apiKey = params.apiKeyRaw.trim();
    const apiUrl = resolveApiUrl('/api/whatsapp/callmebot');

    if (apiUrl && auth.currentUser) {
      try {
        const token = await auth.currentUser.getIdToken();
        const resp = await fetch(apiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            phone: phoneDigits,
            apiKey,
            mode: params.mode,
            text: params.text,
          }),
        });
        const data = (await resp.json().catch(() => null)) as {
          ok?: boolean;
          status?: 'ok' | 'paused' | 'error';
          httpStatus?: number;
          resumeUrl?: string;
          resumePhone?: string;
          message?: string;
        } | null;

        if (resp.ok && data) {
          const status =
            data.status === 'ok' || data.status === 'paused' || data.status === 'error'
              ? data.status
              : data.ok
                ? 'ok'
                : 'error';
          return {
            ok: Boolean(data.ok) && status === 'ok',
            status,
            httpStatus: data.httpStatus,
            resumeUrl: data.resumeUrl,
            resumePhone: data.resumePhone,
            message:
              data.message ||
              (status === 'ok'
                ? 'Bot WhatsApp CallMeBot attivo.'
                : 'Errore risposta CallMeBot.'),
          };
        }
        if (resp.status === 400 && data?.message) {
          return {
            ok: false,
            status: 'error',
            httpStatus: resp.status,
            message: String(data.message),
          };
        }
        if (resp.status === 401 || resp.status === 403) {
          return {
            ok: false,
            status: 'error',
            httpStatus: resp.status,
            message: 'Sessione Google non autorizzata per verificare CallMeBot dal server.',
          };
        }
      } catch {
        // Fallback below if backend is unreachable
      }
    }

    if (params.mode === 'test') {
      return {
        ok: false,
        status: 'error',
        httpStatus: 0,
        message:
          'Verifica automatica HTTP 208 non disponibile senza server backend collegato. Dopo aver inviato "resume" su WhatsApp puoi premere "Segna già risolto".',
      };
    }

    const fallbackText = (params.text || '').slice(0, 1400);
    const url = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(
      phoneDigits
    )}&text=${encodeURIComponent(fallbackText)}&apikey=${encodeURIComponent(apiKey)}`;
    await fetch(url, { mode: 'no-cors' });
    return {
      ok: true,
      status: 'ok',
      message: `Richiesta WhatsApp inviata al bot CallMeBot (+${phoneDigits}).`,
      usedFallbackNoCors: true,
    };
  }

  async function persistCallMeBotCheckResult(
    result: {
      status: 'ok' | 'paused' | 'error';
      httpStatus?: number;
      resumeUrl?: string;
      resumePhone?: string;
      message: string;
    },
    overridePhone?: string,
    overrideKey?: string
  ) {
    if (readOnly) return;
    await onSaveNotifyConfig({
      ...notifyConfig,
      ...(overridePhone !== undefined ? { whatsappPhone: overridePhone.trim() } : {}),
      ...(overrideKey !== undefined ? { callmebotApiKey: overrideKey.trim() || undefined } : {}),
      whatsappBotStatus: result.status,
      whatsappBotStatusMessage: result.message.slice(0, 300),
      whatsappBotLastCheckedAt: Date.now(),
      whatsappBotResumeUrl: result.status === 'ok' ? undefined : result.resumeUrl,
      whatsappBotResumePhone: result.status === 'ok' ? undefined : result.resumePhone,
      whatsappBotLastErrorHttp:
        result.status === 'ok'
          ? undefined
          : typeof result.httpStatus === 'number'
            ? result.httpStatus
            : undefined,
    });
  }

  async function handleSendCallMeBotWhatsapp() {
    const phoneDigits = notifyConfig.whatsappPhone.replace(/[^\d]/g, '');
    const apiKey = (notifyConfig.callmebotApiKey || '').trim();
    const targets = dueTodayItems.length > 0 ? dueTodayItems : warningItems;
    if (!phoneDigits || !apiKey || targets.length === 0) return;
    setSendingWhatsappBot(true);
    setNotice(null);
    try {
      const result = await callCallMeBotEndpoint({
        phoneRaw: phoneDigits,
        apiKeyRaw: apiKey,
        mode: 'send',
        text: digestPayload.body.slice(0, 1400),
      });
      if (!result.usedFallbackNoCors) {
        await persistCallMeBotCheckResult(result);
      }
      if (result.ok) {
        await onMarkNotifiedToday(targets.map((t) => t.reminder.id));
        setNotice({
          tone: 'ok',
          text: `${result.message} Avvisi segnati per oggi.`,
        });
      } else {
        setNotice({
          tone: 'err',
          text: result.message,
        });
      }
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Impossibile contattare CallMeBot WhatsApp.',
      });
    } finally {
      setSendingWhatsappBot(false);
    }
  }

  async function handleVerifyWhatsappBot(overridePhone?: string, overrideKey?: string) {
    const rawPhone = overridePhone !== undefined ? overridePhone : notifyConfig.whatsappPhone;
    const rawKey = overrideKey !== undefined ? overrideKey : notifyConfig.callmebotApiKey || '';
    if (!rawPhone.replace(/[^\d]/g, '') || !rawKey.trim()) {
      setNotice({
        tone: 'err',
        text: 'Numero WhatsApp o API Key CallMeBot mancanti nella configurazione.',
      });
      return;
    }
    setVerifyingWhatsappBot(true);
    setNotice(null);
    try {
      const result = await callCallMeBotEndpoint({
        phoneRaw: rawPhone,
        apiKeyRaw: rawKey,
        mode: 'test',
      });
      if (result.httpStatus !== 0 || result.status === 'ok' || result.status === 'paused') {
        await persistCallMeBotCheckResult(result, overridePhone, overrideKey);
      }
      setNotice({
        tone: result.ok ? 'ok' : 'err',
        text: result.message,
      });
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Errore durante la verifica di CallMeBot.',
      });
    } finally {
      setVerifyingWhatsappBot(false);
    }
  }

  async function handleClearWhatsappBotAlert() {
    if (readOnly) return;
    setSavingCfg(true);
    try {
      await onSaveNotifyConfig({
        ...notifyConfig,
        whatsappBotStatus: 'ok',
        whatsappBotStatusMessage: 'Segnato come riattivato manualmente.',
        whatsappBotLastCheckedAt: Date.now(),
        whatsappBotResumeUrl: undefined,
        whatsappBotResumePhone: undefined,
        whatsappBotLastErrorHttp: undefined,
      });
      setNotice({
        tone: 'ok',
        text: 'Avviso pausa WhatsApp rimosso.',
      });
    } finally {
      setSavingCfg(false);
    }
  }

  function buildSingleReminderWhatsappText(entry: EnrichedReminderEntry): string {
    const { reminder, lifecycle } = entry;
    if (reminder.isQuick) {
      const lines = [
        `*My Home — Promemoria rapido${reminder.repeatDaily ? ' (ogni giorno)' : ''}*`,
        `${reminder.title}`,
        `${lifecycle.remainingHumanLabel} · Avvio avviso: ${formatIsoToItDate(
          lifecycle.alertStartIso || lifecycle.dueDateIso
        )}${reminder.dueTime ? ` alle ${reminder.dueTime}` : ''}`,
      ];
      if (reminder.notes) lines.push(`Note: ${reminder.notes}`);
      return lines.join('\n');
    }
    const status = lifecycle.isOverdue ? 'SCADUTO' : lifecycle.isInWarningWindow ? 'IN SCADENZA' : 'ATTIVO';
    const pct = Math.round(lifecycle.effectiveProgressPct);
    const lines = [
      `*My Home — Promemoria (${status})*`,
      `${reminder.title}`,
      `Scadenza: ${formatIsoToItDate(lifecycle.dueDateIso)} · ${lifecycle.remainingHumanLabel} (${pct}%)`,
    ];
    if (lifecycle.kmProgressPct !== undefined && reminder.intervalKm) {
      lines.push(
        `Km: ${lifecycle.kmElapsed?.toLocaleString('it-IT')}/${reminder.intervalKm.toLocaleString('it-IT')} km`
      );
    }
    if (reminder.notes) lines.push(`Note: ${reminder.notes}`);
    return lines.join('\n');
  }

  const activeCount = useMemo(() => reminders.filter((r) => !r.completed).length, [reminders]);
  const lifeOnlyCount = useMemo(
    () => reminders.filter((r) => !r.notifyEnabled && !r.completed).length,
    [reminders]
  );
  const quickActiveCount = useMemo(
    () => reminders.filter((r) => r.isQuick && !r.completed).length,
    [reminders]
  );
  const completedCount = useMemo(() => reminders.filter((r) => r.completed).length, [reminders]);

  const filterTabs: { id: typeof filterCategory; label: string; count?: number }[] = [
    { id: 'all', label: 'Tutti', count: reminders.length },
    { id: 'in_scadenza', label: 'In scadenza', count: warningItems.length },
    { id: 'rapidi', label: 'Rapidi', count: quickActiveCount },
    { id: 'auto_manutenzione', label: 'Manutenzione Auto' },
    { id: 'auto_pagamento', label: 'Pagamenti Auto' },
    { id: 'reso_garanzia', label: 'Resi / Garanzie' },
    { id: 'casa_mutuo', label: 'Mutuo & Casa' },
    { id: 'completati', label: 'Completati', count: completedCount },
  ];

  return (
    <div>
      {/* DEDICATED ONE-HAND SMARTPHONE VIEW (< 768px) */}
      <RemindersMobileView
        reminders={reminders}
        enrichedReminders={enrichedReminders}
        warningItems={warningItems}
        dueTodayItems={dueTodayItems}
        triggeredQuickItems={triggeredQuickItems}
        digestBody={digestPayload.body}
        notifyConfig={notifyConfig}
        carProfile={carProfile}
        todayIso={todayIso}
        readOnly={readOnly}
        isGmailConnected={isGmailConnected}
        sendingEmail={sendingEmail}
        sendingWhatsappBot={sendingWhatsappBot}
        verifyingWhatsappBot={verifyingWhatsappBot}
        savingCfg={savingCfg}
        notice={notice}
        onDismissNotice={() => setNotice(null)}
        filterCategory={filterCategory}
        onChangeFilterCategory={setFilterCategory}
        onSignIn={onSignIn}
        onOpenNewForm={openNewForm}
        onOpenEditForm={openEditForm}
        onOpenActionsSheet={(entry) => setMobileActionTarget(entry)}
        onAddQuickReminder={handleAddQuickReminderDirect}
        onQuickAddPreset={handleQuickAddPreset}
        onCompleteQuickToday={handleCompleteQuickToday}
        onSnoozeQuickOneHour={handleSnoozeQuickOneHour}
        onRenewCycle={handleRenewCycle}
        onToggleCompleted={handleToggleCompleted}
        onRestoreReminderSnapshot={handleRestoreReminderSnapshot}
        onSendEmailNow={handleSendEmailNow}
        onSendCallMeBotWhatsapp={handleSendCallMeBotWhatsapp}
        onVerifyWhatsappBot={() => handleVerifyWhatsappBot()}
        onClearWhatsappBotAlert={handleClearWhatsappBotAlert}
        onMarkNotifiedToday={onMarkNotifiedToday}
      />

      {/* DESKTOP VIEW (>= 768px) */}
      <div className="hidden md:block space-y-5">
      {/* ==================== HEADER & PRIMARY TOUCH ACTIONS ==================== */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="space-y-0.5">
          <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <BellRing className="w-5 h-5 text-brand-600 dark:text-brand-400 shrink-0" />
            <span>Promemoria &amp; Barre di Vita</span>
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Scadenze auto, resi e piani a lungo termine con avvisi Email e WhatsApp.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!readOnly && (
            <button
              type="button"
              onClick={() => openNewForm()}
              className="flex-1 sm:flex-initial min-h-[44px] md:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white dark:text-slate-950 bg-brand-600 hover:bg-brand-700 dark:bg-brand-400 dark:hover:bg-brand-300 rounded-xl transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Nuovo promemoria</span>
            </button>
          )}
        </div>
      </div>

      <AccessUnlockBanner
        isSignedIn={!readOnly}
        onSignIn={onSignIn}
        pageName="Promemoria & Scadenze"
        unlockedFeatures={[
          'Crea promemoria personalizzati con barra della vita che avanza ogni giorno',
          'Invia riepiloghi giornalieri via Gmail o WhatsApp quando sei nella finestra di avviso',
          'Segna come rinnovato o completato per far ripartire subito il nuovo ciclo',
        ]}
      />

      {notice && (
        <div
          role={notice.tone === 'err' ? 'alert' : 'status'}
          className={`rounded-2xl border px-4 py-3 text-xs flex items-center justify-between gap-3 ${
            notice.tone === 'err'
              ? 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30 text-rose-800 dark:text-rose-200'
              : notice.tone === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/35 text-emerald-800 dark:text-emerald-200'
                : 'bg-sky-50 dark:bg-sky-500/10 border-sky-200 dark:border-sky-500/30 text-sky-800 dark:text-sky-200'
          }`}
        >
          <span className="leading-relaxed">{notice.text}</span>
          <button
            type="button"
            aria-label="Chiudi avviso"
            onClick={() => setNotice(null)}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center opacity-70 hover:opacity-100 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ==================== CALLMEBOT WHATSAPP PAUSED / ERROR RECOVERY BANNER ==================== */}
      {(notifyConfig.whatsappBotStatus === 'paused' ||
        notifyConfig.whatsappBotStatus === 'error') && (
        <section
          role="alert"
          className="rounded-2xl border border-rose-300 dark:border-rose-500/45 bg-rose-50/95 dark:bg-rose-950/35 p-4 space-y-3"
        >
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-start sm:items-center gap-2 text-xs font-bold text-rose-900 dark:text-rose-100">
                <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5 sm:mt-0" />
                <span>
                  {notifyConfig.whatsappBotStatus === 'paused'
                    ? `Bot WhatsApp CallMeBot in pausa (HTTP ${notifyConfig.whatsappBotLastErrorHttp || 208})`
                    : 'Problema invio notifiche WhatsApp (CallMeBot)'}
                </span>
              </div>
              <p className="text-xs text-rose-800/95 dark:text-rose-200/90 leading-relaxed">
                {notifyConfig.whatsappBotStatus === 'paused'
                  ? `CallMeBot ha sospeso temporaneamente l'invio verso il tuo numero (${notifyConfig.whatsappBotResumePhone || '+34 644 99 26 98'}). Prima invia "resume" nella chat WhatsApp del bot, poi verifica qui sotto per riattivare e togliere l'avviso.`
                  : notifyConfig.whatsappBotStatusMessage ||
                    'Verifica numero WhatsApp e API Key CallMeBot salvati.'}
              </p>
              {notifyConfig.whatsappBotLastCheckedAt && (
                <div className="text-[11px] font-mono text-rose-700/80 dark:text-rose-300/80">
                  Ultimo rilevamento:{' '}
                  {new Date(notifyConfig.whatsappBotLastCheckedAt).toLocaleString('it-IT')}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {notifyConfig.whatsappBotStatus === 'paused' && (
                <a
                  href={notifyConfig.whatsappBotResumeUrl || 'https://wa.me/34644992698?text=Resume'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[42px] md:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>1. Invia &quot;resume&quot; su WA</span>
                  <ExternalLink className="w-3 h-3 opacity-85 shrink-0" />
                </a>
              )}

              {!readOnly && (
                <button
                  type="button"
                  disabled={verifyingWhatsappBot}
                  onClick={() => void handleVerifyWhatsappBot()}
                  className="min-h-[42px] md:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 dark:bg-rose-500 dark:hover:bg-rose-400 dark:text-slate-950 rounded-xl transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 shrink-0 ${verifyingWhatsappBot ? 'animate-spin' : ''}`}
                  />
                  <span>
                    {verifyingWhatsappBot
                      ? 'Verifica in corso...'
                      : notifyConfig.whatsappBotStatus === 'paused'
                        ? '2. Verifica e riattiva'
                        : 'Verifica bot WA'}
                  </span>
                </button>
              )}

              {!readOnly && (
                <button
                  type="button"
                  disabled={savingCfg}
                  onClick={() => void handleClearWhatsappBotAlert()}
                  className="min-h-[42px] md:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-800 dark:text-rose-200 bg-white/80 dark:bg-slate-900/80 border border-rose-200 dark:border-rose-500/35 hover:bg-white dark:hover:bg-slate-800 rounded-xl transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>Segna già risolto</span>
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* ==================== LIVE TRIGGERED QUICK REMINDERS BANNER ==================== */}
      {triggeredQuickItems.length > 0 && (
        <section
          role="status"
          className="rounded-2xl border border-amber-300 dark:border-amber-500/45 bg-amber-50/90 dark:bg-amber-950/30 p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-900 dark:text-amber-100">
              <Zap className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>
                {triggeredQuickItems.length}{' '}
                {triggeredQuickItems.length === 1
                  ? 'promemoria rapido attivo adesso'
                  : 'promemoria rapidi attivi adesso'}
              </span>
            </div>
          </div>
          <div className="divide-y divide-amber-200/80 dark:divide-amber-500/20">
            {triggeredQuickItems.map(({ reminder, lifecycle }) => (
              <div
                key={`trig-${reminder.id}`}
                className="py-2 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                    {reminder.title}
                  </div>
                  <div className="text-[11px] text-amber-800 dark:text-amber-200/90 font-mono tabular-nums">
                    {lifecycle.remainingHumanLabel}
                    {reminder.notes ? ` · ${reminder.notes}` : ''}
                  </div>
                </div>
                {!readOnly && (
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {reminder.repeatDaily ? (
                      <button
                        type="button"
                        onClick={() => void handleCompleteQuickToday(reminder)}
                        className="min-h-[40px] md:min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white dark:text-slate-950 bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-400 dark:hover:bg-emerald-300 rounded-xl transition-colors"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Fatto oggi</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleToggleCompleted(reminder)}
                        className="min-h-[40px] md:min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white dark:text-slate-950 bg-sky-600 hover:bg-sky-700 dark:bg-sky-400 dark:hover:bg-sky-300 rounded-xl transition-colors"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Completa</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleSnoozeQuickOneHour(reminder)}
                      className="min-h-[40px] md:min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>+1 ora</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ==================== DAILY NOTIFICATIONS BANNER ==================== */}
      {warningItems.length > 0 && (
        <section
          className={`rounded-2xl border p-4 space-y-3 ${
            dueTodayItems.length > 0
              ? 'bg-amber-50/90 dark:bg-amber-950/25 border-amber-300 dark:border-amber-500/40'
              : 'bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-500/35'
          }`}
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-start sm:items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
                <BellRing
                  className={`w-4 h-4 shrink-0 mt-0.5 sm:mt-0 ${
                    dueTodayItems.length > 0
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                />
                <span>
                  {dueTodayItems.length > 0
                    ? `${dueTodayItems.length} ${
                        dueTodayItems.length === 1 ? 'promemoria richiede' : 'promemoria richiedono'
                      } la notifica di oggi (${formatIsoToItDate(todayIso)})`
                    : `Avviso di oggi gestito per ${warningItems.length} promemoria`}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {warningItems
                  .map((w) => `${w.reminder.title} (${w.lifecycle.remainingHumanLabel})`)
                  .join(' · ')}
              </p>
            </div>

            {!readOnly && (
              <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={sendingEmail}
                  onClick={() => void handleSendEmailNow()}
                  className="min-h-[44px] md:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-400 dark:text-slate-950 rounded-xl transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  <Mail className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {sendingEmail
                      ? 'Invio...'
                      : isGmailConnected
                        ? 'Email Gmail'
                        : 'Connetti Gmail'}
                  </span>
                </button>

                <a
                  href={buildWhatsAppUrl(notifyConfig.whatsappPhone, digestPayload.body)}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => {
                    if (dueTodayItems.length > 0) {
                      void onMarkNotifiedToday(dueTodayItems.map((d) => d.reminder.id));
                    }
                  }}
                  className="min-h-[44px] md:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>WhatsApp</span>
                </a>

                {notifyConfig.callmebotApiKey &&
                  notifyConfig.whatsappPhone &&
                  dueTodayItems.length > 0 && (
                    <button
                      type="button"
                      disabled={sendingWhatsappBot}
                      onClick={() => void handleSendCallMeBotWhatsapp()}
                      className="min-h-[44px] md:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-800 dark:text-emerald-200 bg-emerald-100 dark:bg-emerald-500/20 hover:bg-emerald-200 rounded-xl border border-emerald-300 dark:border-emerald-500/35 whitespace-nowrap"
                    >
                      <Send className="w-3.5 h-3.5 shrink-0" />
                      <span>{sendingWhatsappBot ? 'Invio...' : 'Bot WA'}</span>
                    </button>
                  )}

                {dueTodayItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => void onMarkNotifiedToday(dueTodayItems.map((d) => d.reminder.id))}
                    className="col-span-2 sm:col-span-1 min-h-[44px] md:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors whitespace-nowrap"
                  >
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    <span>Segna avvisati oggi</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {/* ==================== PROMEMORIA RAPIDO CREATOR ==================== */}
      {!readOnly && (
        <form
          onSubmit={handleSubmitQuickReminder}
          className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-brand-600 dark:text-brand-400 shrink-0" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Promemoria rapido
              </h2>
            </div>
            <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
              <span>
                {qAlertStartDate === todayIso
                  ? 'Parte oggi'
                  : `Dal ${formatIsoToItDate(qAlertStartDate)}`}
                {qDueTime ? ` · ${qDueTime}` : ''}
                {qRepeatDaily ? ' · ogni giorno' : ' · singolo'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
            <input
              ref={qTitleInputRef}
              type="text"
              required
              maxLength={80}
              value={qTitle}
              onChange={(e) => setQTitle(e.target.value)}
              placeholder="Cosa ricordare? (es. Spegnere forno, Chiamare medico, Pillola...)"
              aria-label="Titolo promemoria rapido"
              className="md:col-span-7 w-full h-11 md:h-9 px-3 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-brand-500"
            />
            <input
              ref={qNotesInputRef}
              type="text"
              maxLength={240}
              value={qNotes}
              onChange={(e) => setQNotes(e.target.value)}
              placeholder="Nota opzionale (dettagli, luogo, importo...)"
              aria-label="Nota opzionale promemoria rapido"
              className="md:col-span-5 w-full h-11 md:h-9 px-3 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-brand-500"
            />
          </div>

          {/* Tasti rapidi: 1, 3, 6, 12, Domani, Data */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { key: '1h', hours: 1, label: '1h' },
                { key: '3h', hours: 3, label: '3h' },
                { key: '6h', hours: 6, label: '6h' },
                { key: '12h', hours: 12, label: '12h' },
              ] as const
            ).map((btn) => {
              const active = qPresetKey === btn.key;
              return (
                <button
                  key={btn.key}
                  type="button"
                  {...keepDesktopKeyboardProps}
                  onClick={() => applyQuickHoursPreset(btn.hours, btn.key)}
                  className={`min-h-[40px] md:min-h-[34px] px-3 py-1.5 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-950 dark:border-white'
                      : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {btn.label}
                </button>
              );
            })}

            <button
              type="button"
              {...keepDesktopKeyboardProps}
              onClick={applyQuickTomorrowPreset}
              className={`min-h-[40px] md:min-h-[34px] px-3 py-1.5 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap ${
                qPresetKey === 'tomorrow'
                  ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-950 dark:border-white'
                  : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              Domani
            </button>

            <button
              type="button"
              onClick={() => {
                setQPresetKey('custom');
                setQTargetAtMsOverride(null);
                qDateInputRef.current?.focus();
                try {
                  qDateInputRef.current?.showPicker?.();
                } catch {
                  // ignore unsupported showPicker
                }
              }}
              className={`min-h-[40px] md:min-h-[34px] px-2.5 py-1.5 text-xs font-semibold rounded-xl border inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                qPresetKey === 'custom'
                  ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200 border-sky-300 dark:border-sky-500/40'
                  : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Data</span>
            </button>
          </div>

          {/* Data di partenza avviso, Ora, Ripeti ogni giorno, Canali e Salva */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-2.5 pt-1 border-t border-slate-100 dark:border-slate-800/80">
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-end gap-2">
              <label className="space-y-1 block">
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400 flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  <span>Data partenza avviso</span>
                </span>
                <input
                  ref={qDateInputRef}
                  type="date"
                  required
                  value={normalizeReminderDateIso(qAlertStartDate) || todayIso}
                  onChange={(e) => {
                    setQAlertStartDate(e.target.value);
                    setQPresetKey('custom');
                    setQTargetAtMsOverride(null);
                  }}
                  className="w-full sm:w-auto h-11 md:h-9 px-2.5 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl font-mono text-slate-900 dark:text-slate-100 dark:[color-scheme:dark]"
                />
              </label>

              <label className="space-y-1 block">
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400 flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  <span>Ora (opz.)</span>
                </span>
                <input
                  type="time"
                  value={qDueTime}
                  onChange={(e) => {
                    setQDueTime(e.target.value);
                    setQTargetAtMsOverride(null);
                  }}
                  className="w-full sm:w-auto h-11 md:h-9 px-2.5 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl font-mono text-slate-900 dark:text-slate-100 dark:[color-scheme:dark]"
                />
              </label>

              <button
                type="button"
                aria-pressed={qRepeatDaily}
                {...keepDesktopKeyboardProps}
                onClick={() => {
                  setQRepeatDaily((prev) => !prev);
                  restoreDesktopKeyboardIfNeeded();
                }}
                className={`col-span-2 sm:col-span-1 min-h-[44px] md:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap ${
                  qRepeatDaily
                    ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-500/40'
                    : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Repeat className="w-3.5 h-3.5 shrink-0" />
                <span>{qRepeatDaily ? 'Ripeti ogni giorno: SÌ' : 'Ripeti ogni giorno: NO'}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2">
              <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 px-1">
                <button
                  type="button"
                  aria-pressed={qNotifyEmail}
                  {...keepDesktopKeyboardProps}
                  onClick={() => {
                    setQNotifyEmail((prev) => !prev);
                    restoreDesktopKeyboardIfNeeded();
                  }}
                  className={`min-h-[36px] px-2.5 rounded-xl border inline-flex items-center gap-1.5 font-semibold transition-colors ${
                    qNotifyEmail
                      ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200 border-sky-300 dark:border-sky-500/40'
                      : 'bg-slate-50 dark:bg-slate-950 text-slate-400 dark:text-slate-500 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Email</span>
                </button>
                <button
                  type="button"
                  aria-pressed={qNotifyWhatsapp}
                  {...keepDesktopKeyboardProps}
                  onClick={() => {
                    setQNotifyWhatsapp((prev) => !prev);
                    restoreDesktopKeyboardIfNeeded();
                  }}
                  className={`min-h-[36px] px-2.5 rounded-xl border inline-flex items-center gap-1.5 font-semibold transition-colors ${
                    qNotifyWhatsapp
                      ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-500/40'
                      : 'bg-slate-50 dark:bg-slate-950 text-slate-400 dark:text-slate-500 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>WA</span>
                </button>
              </div>

              <button
                type="submit"
                disabled={qSaving || !qTitle.trim()}
                className="flex-1 sm:flex-initial min-h-[44px] md:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white dark:text-slate-950 bg-brand-600 hover:bg-brand-700 dark:bg-brand-400 dark:hover:bg-brand-300 rounded-xl transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>{qSaving ? 'Salvataggio...' : 'Salva rapido'}</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* ==================== KPI SUMMARY STRIP ==================== */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Promemoria attivi
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
            {activeCount}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
            {lifeOnlyCount} solo barra vita
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            In finestra avviso
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-300 mt-0.5">
            {warningItems.length}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate tabular-nums">
            {dueTodayItems.length} da notificare oggi
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Odometro collegato
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-sky-700 dark:text-sky-300 mt-0.5">
            {(carProfile.currentKm || 150000).toLocaleString('it-IT')} km
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
            {carProfile.brand} · {carProfile.plate}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Completati
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300 mt-0.5">
            {completedCount}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
            Archivio senza avvisi
          </div>
        </div>
      </div>

      {/* ==================== QUICK PRESETS STRIP ==================== */}
      {!readOnly && (
        <section className="space-y-2">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <h2 className="text-xs font-semibold text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400 shrink-0" />
              <span>Modelli pronti · aggiungi in 1 tocco o personalizza</span>
            </h2>
          </div>
          <div className="flex md:flex-wrap items-center gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden -mx-1 px-1 pb-0.5">
            {REMINDER_PRESETS.map((preset) => (
              <div
                key={preset.key}
                className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 overflow-hidden shrink-0"
              >
                <button
                  type="button"
                  onClick={() => void handleQuickAddPreset(preset)}
                  title={preset.description}
                  className="min-h-[42px] md:min-h-[34px] px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>{preset.label}</span>
                </button>
                <button
                  type="button"
                  onClick={() => openNewForm(preset)}
                  title="Personalizza prima di salvare"
                  aria-label={`Personalizza ${preset.label}`}
                  className="min-w-[44px] min-h-[44px] md:min-w-[32px] md:min-h-[34px] flex items-center justify-center text-slate-400 hover:text-sky-600 dark:hover:text-sky-300 border-l border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ==================== SWIPEABLE TABS + SEARCH + DESKTOP SWITCHER ==================== */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden -mx-1 px-1 py-0.5 md:p-1 md:rounded-xl md:bg-slate-100/90 md:dark:bg-slate-900 md:border md:border-slate-200/80 md:dark:border-slate-800">
          {filterTabs.map((tab) => {
            const active = filterCategory === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterCategory(tab.id)}
                className={`min-h-[42px] md:min-h-[34px] inline-flex items-center gap-1.5 px-3.5 md:px-3 py-1.5 text-xs font-semibold rounded-xl md:rounded-lg transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 md:bg-white md:text-slate-900 md:dark:bg-slate-800 md:dark:text-slate-100 md:shadow-xs'
                    : 'bg-white dark:bg-slate-900 md:bg-transparent md:dark:bg-transparent text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 md:border-0 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>
                  {tab.label}
                  {tab.count !== undefined ? ` · ${tab.count}` : ''}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="relative flex-1 lg:w-64">
            <Search className="w-4 h-4 md:w-3.5 md:h-3.5 text-slate-400 dark:text-slate-500 absolute left-3.5 md:left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cerca promemoria, note..."
              className="w-full h-11 md:h-9 pl-10 md:pl-8 pr-10 md:pr-8 text-base md:text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl md:rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-brand-500"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Svuota ricerca"
                onClick={() => setSearchQuery('')}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 md:w-7 md:h-7 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4 md:w-3.5 md:h-3.5" />
              </button>
            )}
          </div>

          <div className="hidden md:inline-flex items-center p-1 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-100/90 dark:bg-slate-900 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              title="Vista a elenco compatto"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                viewMode === 'list'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Elenco</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              title="Vista a schede / griglia"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                viewMode === 'grid'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Griglia</span>
            </button>
          </div>
        </div>
      </div>

      {/* ==================== REMINDERS LIST / MOBILE CARDS / GRID ==================== */}
      {filteredItems.length === 0 ? (
        <div className="bg-white dark:bg-slate-900/75 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-3">
          <Bell className="w-8 h-8 text-slate-400 mx-auto" />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              {normalizedQuery ? 'Nessun risultato per la ricerca.' : 'Nessun promemoria in questa vista.'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              {normalizedQuery
                ? 'Prova con un termine diverso oppure azzera il filtro di ricerca.'
                : 'Usa i Modelli pronti qui sopra oppure tocca Nuovo promemoria per monitorare una scadenza.'}
            </p>
          </div>
          {!readOnly && !normalizedQuery && (
            <button
              type="button"
              onClick={() => openNewForm()}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white dark:text-slate-950 bg-brand-600 hover:bg-brand-700 dark:bg-brand-400 dark:hover:bg-brand-300 rounded-xl transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Nuovo promemoria</span>
            </button>
          )}
        </div>
      ) : (
        <>
          {/* DESKTOP VIEWS (>= 768px): LIST OR GRID */}
          <div>
            {viewMode === 'list' ? (
              <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden divide-y divide-slate-200 dark:divide-slate-800">
                {filteredItems.map(({ reminder, lifecycle }) => {
                  const catMeta =
                    REMINDER_CATEGORY_META[reminder.category] || REMINDER_CATEGORY_META.altro;
                  const pctRounded = Math.round(lifecycle.effectiveProgressPct * 10) / 10;
                  const isBattery = /\bbatteria\b/i.test(reminder.title);
                  const capPct =
                    typeof reminder.capacityPct === 'number'
                      ? reminder.capacityPct
                      : isBattery && typeof carProfile.batteryCapacityPct === 'number'
                        ? carProfile.batteryCapacityPct
                        : undefined;
                  const capDate =
                    reminder.capacityCheckedDate ||
                    (isBattery ? normalizeReminderDateIso(carProfile.batteryCapacityDate) : '');
                  const capMeta = capPct !== undefined ? getBatteryCapacityMeta(capPct) : null;

                  const barColor = reminder.completed
                    ? 'bg-emerald-500'
                    : !reminder.notifyEnabled
                      ? 'bg-indigo-500'
                      : lifecycle.isOverdue
                        ? 'bg-rose-500'
                        : lifecycle.isInWarningWindow
                          ? 'bg-amber-500'
                          : 'bg-emerald-500';

                  const remainingColor = reminder.completed
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : lifecycle.isOverdue
                      ? 'text-rose-600 dark:text-rose-300'
                      : lifecycle.isInWarningWindow
                        ? 'text-amber-700 dark:text-amber-300'
                        : 'text-slate-700 dark:text-slate-300';

                  return (
                    <div
                      key={reminder.id}
                      className={`px-4 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/35 transition-colors ${
                        reminder.completed ? 'opacity-75' : ''
                      }`}
                    >
                      <div className="min-w-0 lg:flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="font-semibold text-slate-700 dark:text-slate-300">
                            {reminder.isQuick ? 'Rapido' : catMeta.shortLabel}
                          </span>
                          <span aria-hidden="true">·</span>
                          {reminder.isQuick ? (
                            <span className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-300">
                              {reminder.repeatDaily ? (
                                <>
                                  <Repeat className="w-3 h-3" />
                                  Ogni giorno
                                </>
                              ) : (
                                <>
                                  <Zap className="w-3 h-3" />
                                  Avviso singolo
                                </>
                              )}
                            </span>
                          ) : reminder.notifyEnabled ? (
                            <span className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-300">
                              <Bell className="w-3 h-3" />
                              Avviso {reminder.leadMonths > 0 ? `${reminder.leadMonths}m` : ''}
                              {reminder.leadMonths > 0 && reminder.leadDays > 0 ? ' ' : ''}
                              {reminder.leadDays > 0 ? `${reminder.leadDays}g` : ''} prima
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-indigo-700 dark:text-indigo-300">
                              <BellOff className="w-3 h-3" />
                              Solo barra vita
                            </span>
                          )}
                          {(reminder.renewalCount || 0) > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                Rinnovato {reminder.renewalCount}x
                              </span>
                            </>
                          )}
                          {reminder.notifyEnabled &&
                            (reminder.notifyEmail || reminder.notifyWhatsapp) && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1.5">
                                  {reminder.notifyEmail && (
                                    <span className="inline-flex items-center gap-0.5">
                                      <Mail className="w-3 h-3 text-sky-600 dark:text-sky-400" />
                                      Email
                                    </span>
                                  )}
                                  {reminder.notifyWhatsapp && (
                                    <span className="inline-flex items-center gap-0.5">
                                      <MessageCircle className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                                      WA
                                    </span>
                                  )}
                                </span>
                              </>
                            )}
                        </div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                          {reminder.title}
                        </h3>
                        {reminder.notes && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {reminder.notes}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap sm:flex-nowrap items-center gap-4 lg:gap-5 shrink-0">
                        {capPct !== undefined && capMeta && (
                          <div className="flex items-center gap-2 shrink-0 pr-1">
                            <BatteryCellVisual percent={capPct} size="sm" />
                            <div className="leading-tight tabular-nums">
                              <div className="flex items-baseline gap-1.5">
                                <span className={`font-mono font-bold text-sm ${capMeta.textClass}`}>
                                  {capPct}%
                                </span>
                                <span className={`text-[11px] font-semibold ${capMeta.textClass}`}>
                                  {capMeta.shortLabel}
                                </span>
                              </div>
                              <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                                Capacità{capDate ? ` · ${formatIsoToItDate(capDate)}` : ''}
                              </div>
                            </div>
                          </div>
                        )}

                        {lifecycle.kmProgressPct !== undefined && reminder.intervalKm && (
                          <div className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
                            <Gauge className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                            <span>
                              {lifecycle.kmElapsed?.toLocaleString('it-IT')}/
                              {reminder.intervalKm.toLocaleString('it-IT')} km
                            </span>
                          </div>
                        )}

                        <div className="w-56 space-y-1 tabular-nums">
                          <div className="flex items-center justify-between text-[11px] gap-2">
                            <span className={`font-semibold truncate ${remainingColor}`}>
                              {lifecycle.remainingHumanLabel}
                            </span>
                            <span className="font-mono text-slate-500 dark:text-slate-400 shrink-0">
                              {pctRounded.toFixed(0)}%
                            </span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full transition-all duration-300 ${barColor}`}
                              style={{
                                width: `${Math.max(pctRounded > 0 ? 2 : 0, Math.min(100, pctRounded))}%`,
                              }}
                            />
                          </div>
                          <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 dark:text-slate-400">
                            <span>{formatIsoToItDate(lifecycle.startDateIso)}</span>
                            <span>
                              {reminder.isQuick
                                ? `Dal ${formatIsoToItDate(lifecycle.alertStartIso || lifecycle.dueDateIso)}`
                                : `→ ${formatIsoToItDate(lifecycle.dueDateIso)}`}
                            </span>
                          </div>
                        </div>
                      </div>

                      {!readOnly && (
                        <div className="flex items-center justify-end gap-1.5 shrink-0">
                          {reminder.isQuick && reminder.repeatDaily && !reminder.completed && (
                            <button
                              type="button"
                              onClick={() => void handleCompleteQuickToday(reminder)}
                              title="Segna fatto oggi e ripeti domani"
                              className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-white dark:text-slate-950 bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-400 dark:hover:bg-emerald-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
                            >
                              <Check className="w-3 h-3" />
                              <span>Fatto oggi</span>
                            </button>
                          )}
                          {reminder.isQuick && !reminder.completed && lifecycle.isQuickTriggered && (
                            <button
                              type="button"
                              onClick={() => void handleSnoozeQuickOneHour(reminder)}
                              title="Rimanda di 1 ora"
                              className="min-h-[34px] inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
                            >
                              <Clock className="w-3 h-3" />
                              <span>+1h</span>
                            </button>
                          )}
                          {reminder.renewable && (
                            <button
                              type="button"
                              onClick={() => void handleRenewCycle(reminder)}
                              title="Segna effettuato oggi e avvia nuovo ciclo"
                              className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-white dark:text-slate-950 bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-400 dark:hover:bg-emerald-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
                            >
                              <RefreshCw className="w-3 h-3" />
                              <span>Rinnovato oggi</span>
                            </button>
                          )}
                          {(!reminder.renewable || reminder.completed) && (
                            <button
                              type="button"
                              onClick={() => void handleToggleCompleted(reminder)}
                              className={`min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                                reminder.completed
                                  ? 'text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700'
                                  : reminder.isQuick && reminder.repeatDaily
                                    ? 'text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700'
                                    : 'text-white dark:text-slate-950 bg-sky-600 hover:bg-sky-700 dark:bg-sky-400 dark:hover:bg-sky-300'
                              }`}
                            >
                              {reminder.completed ? (
                                <>
                                  <RotateCcw className="w-3 h-3" />
                                  <span>Riapri</span>
                                </>
                              ) : (
                                <>
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>{reminder.isQuick && reminder.repeatDaily ? 'Stop' : 'Completa'}</span>
                                </>
                              )}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditForm(reminder)}
                            className="min-w-[34px] min-h-[34px] flex items-center justify-center text-slate-500 hover:text-sky-600 dark:hover:text-sky-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                            aria-label="Modifica promemoria"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDelete(reminder)}
                            className="min-w-[34px] min-h-[34px] flex items-center justify-center text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                            aria-label="Elimina promemoria"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {filteredItems.map(({ reminder, lifecycle }) => {
                  const catMeta =
                    REMINDER_CATEGORY_META[reminder.category] || REMINDER_CATEGORY_META.altro;
                  const pctRounded = Math.round(lifecycle.effectiveProgressPct * 10) / 10;
                  const isBattery = /\bbatteria\b/i.test(reminder.title);
                  const capPct =
                    typeof reminder.capacityPct === 'number'
                      ? reminder.capacityPct
                      : isBattery && typeof carProfile.batteryCapacityPct === 'number'
                        ? carProfile.batteryCapacityPct
                        : undefined;
                  const capDate =
                    reminder.capacityCheckedDate ||
                    (isBattery ? normalizeReminderDateIso(carProfile.batteryCapacityDate) : '');
                  const capMeta = capPct !== undefined ? getBatteryCapacityMeta(capPct) : null;

                  const barColor = reminder.completed
                    ? 'bg-emerald-500'
                    : !reminder.notifyEnabled
                      ? 'bg-indigo-500'
                      : lifecycle.isOverdue
                        ? 'bg-rose-500'
                        : lifecycle.isInWarningWindow
                          ? 'bg-amber-500'
                          : 'bg-emerald-500';

                  const cardBorder = reminder.completed
                    ? 'border-slate-200 dark:border-slate-800 opacity-80'
                    : lifecycle.isOverdue
                      ? 'border-rose-300 dark:border-rose-500/45'
                      : lifecycle.isInWarningWindow
                        ? 'border-amber-300 dark:border-amber-500/45'
                        : 'border-slate-200 dark:border-slate-800';

                  return (
                    <article
                      key={reminder.id}
                      className={`bg-white dark:bg-slate-900/80 border ${cardBorder} rounded-2xl p-4 space-y-3`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            <span className="font-semibold text-slate-700 dark:text-slate-300">
                              {reminder.isQuick ? 'Rapido' : catMeta.shortLabel}
                            </span>
                            <span aria-hidden="true">·</span>
                            {reminder.isQuick ? (
                              <span className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-300 font-medium">
                                {reminder.repeatDaily ? (
                                  <>
                                    <Repeat className="w-3 h-3" />
                                    Ogni giorno
                                  </>
                                ) : (
                                  <>
                                    <Zap className="w-3 h-3" />
                                    Avviso singolo
                                  </>
                                )}
                              </span>
                            ) : reminder.notifyEnabled ? (
                              <span className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-300 font-medium">
                                <Bell className="w-3 h-3" />
                                Avviso {reminder.leadMonths > 0 ? `${reminder.leadMonths} mesi` : ''}{' '}
                                {reminder.leadDays > 0 ? `${reminder.leadDays} gg` : ''} prima
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-indigo-700 dark:text-indigo-300 font-medium">
                                <BellOff className="w-3 h-3" />
                                Solo barra vita (no notifiche)
                              </span>
                            )}
                            {(reminder.renewalCount || 0) > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">
                                  Rinnovato {reminder.renewalCount}x
                                </span>
                              </>
                            )}
                          </div>
                          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                            {reminder.title}
                          </h3>
                        </div>

                        {!readOnly && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => openEditForm(reminder)}
                              className="min-w-[34px] min-h-[34px] flex items-center justify-center text-slate-500 hover:text-sky-600 dark:hover:text-sky-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                              aria-label="Modifica promemoria"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDelete(reminder)}
                              className="min-w-[34px] min-h-[34px] flex items-center justify-center text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                              aria-label="Elimina promemoria"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      {capPct !== undefined && capMeta ? (
                        <div className="flex flex-col sm:flex-row sm:items-center gap-4 pt-1">
                          <div className="flex items-center gap-3 sm:pr-4 sm:border-r sm:border-slate-200 dark:sm:border-slate-800 shrink-0">
                            <BatteryCellVisual percent={capPct} size="md" />
                            <div className="tabular-nums space-y-0.5">
                              <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                                Capacità residua
                              </div>
                              <div className="flex items-baseline gap-2">
                                <span className={`text-xl font-bold font-mono leading-none ${capMeta.textClass}`}>
                                  {capPct}%
                                </span>
                                <span className={`text-[11px] font-semibold ${capMeta.textClass}`}>
                                  {capMeta.statusLabel}
                                </span>
                              </div>
                              {capDate && (
                                <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                                  Misurata il {formatIsoToItDate(capDate)}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex-1 min-w-0 space-y-1.5">
                            <div className="flex flex-wrap items-center justify-between text-xs tabular-nums gap-x-2 gap-y-0.5">
                              <span className="font-medium text-slate-700 dark:text-slate-300 shrink-0">
                                Vita: <strong className="font-mono">{pctRounded.toFixed(1).replace('.', ',')}%</strong>
                              </span>
                              <span
                                className={`font-semibold text-right whitespace-nowrap ${
                                  reminder.completed
                                    ? 'text-emerald-700 dark:text-emerald-300'
                                    : lifecycle.isOverdue
                                      ? 'text-rose-600 dark:text-rose-300'
                                      : lifecycle.isInWarningWindow
                                        ? 'text-amber-700 dark:text-amber-300'
                                        : 'text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                {lifecycle.remainingHumanLabel}
                              </span>
                            </div>

                            <div className="h-2.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                              <div
                                className={`h-full transition-all duration-300 ${barColor}`}
                                style={{
                                  width: `${Math.max(pctRounded > 0 ? 2 : 0, Math.min(100, pctRounded))}%`,
                                }}
                              />
                            </div>

                            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                              <span>{formatIsoToItDate(lifecycle.startDateIso)}</span>
                              <span>{lifecycle.durationLabel}</span>
                              <span>{formatIsoToItDate(lifecycle.dueDateIso)}</span>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between text-xs tabular-nums gap-x-2 gap-y-0.5">
                            <span className="font-medium text-slate-700 dark:text-slate-300 shrink-0">
                              Vita trascorsa:{' '}
                              <strong className="font-mono">{pctRounded.toFixed(1).replace('.', ',')}%</strong>
                            </span>
                            <span
                              className={`font-semibold text-right whitespace-nowrap ${
                                reminder.completed
                                  ? 'text-emerald-700 dark:text-emerald-300'
                                  : lifecycle.isOverdue
                                    ? 'text-rose-600 dark:text-rose-300'
                                    : lifecycle.isInWarningWindow
                                      ? 'text-amber-700 dark:text-amber-300'
                                      : 'text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {lifecycle.remainingHumanLabel}
                            </span>
                          </div>

                          <div className="h-3 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full transition-all duration-300 ${barColor}`}
                              style={{
                                width: `${Math.max(pctRounded > 0 ? 2 : 0, Math.min(100, pctRounded))}%`,
                              }}
                            />
                          </div>

                          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                            <span>
                              {reminder.isQuick
                                ? `Creato: ${formatIsoToItDate(lifecycle.startDateIso)}`
                                : `Inizio: ${formatIsoToItDate(lifecycle.startDateIso)}`}
                            </span>
                            <span>{lifecycle.durationLabel}</span>
                            <span>
                              {reminder.isQuick
                                ? `Parte: ${formatIsoToItDate(lifecycle.alertStartIso || lifecycle.dueDateIso)}`
                                : `Scadenza: ${formatIsoToItDate(lifecycle.dueDateIso)}`}
                            </span>
                          </div>
                        </div>
                      )}

                      {lifecycle.kmProgressPct !== undefined && reminder.intervalKm && (
                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 space-y-1">
                          <div className="flex items-center justify-between text-[11px] tabular-nums">
                            <span className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-300">
                              <Gauge className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                              Percorrenza olio/intervento:
                            </span>
                            <span className="font-mono text-slate-900 dark:text-slate-100">
                              {lifecycle.kmElapsed?.toLocaleString('it-IT')} /{' '}
                              {reminder.intervalKm.toLocaleString('it-IT')} km
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full ${lifecycle.kmProgressPct >= 90 ? 'bg-rose-500' : 'bg-sky-500'}`}
                              style={{ width: `${Math.min(100, lifecycle.kmProgressPct)}%` }}
                            />
                          </div>
                        </div>
                      )}

                      {reminder.notes && (
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                          {reminder.notes}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800 text-[11px]">
                        <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                          {reminder.notifyEnabled && (
                            <>
                              {reminder.notifyEmail && (
                                <span className="inline-flex items-center gap-1">
                                  <Mail className="w-3 h-3 text-sky-600 dark:text-sky-400" />
                                  Email
                                </span>
                              )}
                              {reminder.notifyWhatsapp && (
                                <span className="inline-flex items-center gap-1">
                                  <MessageCircle className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                                  WhatsApp
                                </span>
                              )}
                              {reminder.lastNotifiedDate && (
                                <span className="font-mono">
                                  · Ultimo avviso: {formatIsoToItDate(reminder.lastNotifiedDate)}
                                </span>
                              )}
                            </>
                          )}
                        </div>

                        {!readOnly && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {reminder.isQuick && reminder.repeatDaily && !reminder.completed && (
                              <button
                                type="button"
                                onClick={() => void handleCompleteQuickToday(reminder)}
                                className="min-h-[42px] md:min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1.5 font-semibold text-white dark:text-slate-950 bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-400 dark:hover:bg-emerald-300 rounded-lg transition-colors whitespace-nowrap"
                              >
                                <Check className="w-3 h-3" />
                                Fatto oggi
                              </button>
                            )}
                            {reminder.isQuick && !reminder.completed && lifecycle.isQuickTriggered && (
                              <button
                                type="button"
                                onClick={() => void handleSnoozeQuickOneHour(reminder)}
                                className="min-h-[42px] md:min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1.5 font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
                              >
                                <Clock className="w-3 h-3" />
                                +1 ora
                              </button>
                            )}
                            {reminder.renewable && (
                              <button
                                type="button"
                                onClick={() => void handleRenewCycle(reminder)}
                                className="min-h-[42px] md:min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1.5 font-semibold text-white dark:text-slate-950 bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-400 dark:hover:bg-emerald-300 rounded-lg transition-colors whitespace-nowrap"
                              >
                                <RefreshCw className="w-3 h-3" />
                                Effettuato oggi (nuovo ciclo)
                              </button>
                            )}
                            {(!reminder.renewable || reminder.completed) && (
                              <button
                                type="button"
                                onClick={() => void handleToggleCompleted(reminder)}
                                className={`min-h-[42px] md:min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1.5 font-semibold rounded-lg transition-colors whitespace-nowrap ${
                                  reminder.completed
                                    ? 'text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200'
                                    : reminder.isQuick && reminder.repeatDaily
                                      ? 'text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200'
                                      : 'text-white dark:text-slate-950 bg-sky-600 hover:bg-sky-700 dark:bg-sky-400 dark:hover:bg-sky-300'
                                }`}
                              >
                                {reminder.completed ? (
                                  <>
                                    <RotateCcw className="w-3 h-3" />
                                    Riapri
                                  </>
                                ) : (
                                  <>
                                    <CheckCircle2 className="w-3 h-3" />
                                    {reminder.isQuick && reminder.repeatDaily
                                      ? 'Ferma ripetizione'
                                      : 'Segna completato'}
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}

      </div>

      {/* ==================== PORTALED MODALS & BOTTOM SHEETS (ABOVE MOBILE DOCK) ==================== */}
      {(mobileActionTarget || (showForm && !readOnly) || pendingDelete) &&
        (() => {
          const modalsPortalNode = (
            <>
              {/* ==================== MOBILE QUICK ACTION BOTTOM SHEET ==================== */}
              {mobileActionTarget && (
                <SwipeableSheet
                  mobileBreakpoint="md"
                  onDismiss={() => setMobileActionTarget(null)}
                  backdropClassName="md:hidden fixed inset-0 z-[85] flex items-end justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs animate-sheet-backdrop-in"
                  sheetClassName="w-full bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 rounded-t-3xl shadow-2xl pb-[max(1.5rem,env(safe-area-inset-bottom))] max-h-[min(88dvh,100%)] overflow-y-auto animate-sheet-slide-up"
                  ariaLabel={mobileActionTarget.reminder.title}
                >
            <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto my-3" />

            <div className="px-5 pb-3 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {mobileActionTarget.reminder.isQuick
                    ? 'Promemoria rapido'
                    : REMINDER_CATEGORY_META[mobileActionTarget.reminder.category]?.shortLabel || 'Promemoria'}
                  {' · '}
                  {mobileActionTarget.lifecycle.durationLabel}
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                  {mobileActionTarget.reminder.title}
                </h3>
                <div className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                  {mobileActionTarget.lifecycle.remainingHumanLabel} ·{' '}
                  {mobileActionTarget.reminder.isQuick
                    ? `Avvio ${formatIsoToItDate(
                        mobileActionTarget.lifecycle.alertStartIso ||
                          mobileActionTarget.lifecycle.dueDateIso
                      )}`
                    : `Scade ${formatIsoToItDate(mobileActionTarget.lifecycle.dueDateIso)}`}
                </div>
              </div>
              <button
                type="button"
                aria-label="Chiudi menu azioni"
                onClick={() => setMobileActionTarget(null)}
                className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 space-y-2">
              {!readOnly &&
                mobileActionTarget.reminder.isQuick &&
                mobileActionTarget.reminder.repeatDaily &&
                !mobileActionTarget.reminder.completed && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = mobileActionTarget.reminder;
                      setMobileActionTarget(null);
                      void handleCompleteQuickToday(target);
                    }}
                    className="w-full min-h-[48px] flex items-center gap-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950 text-white text-sm font-semibold"
                  >
                    <Check className="w-4 h-4 shrink-0" />
                    <span>Fatto oggi (ripete domani)</span>
                  </button>
                )}

              {!readOnly &&
                mobileActionTarget.reminder.isQuick &&
                !mobileActionTarget.reminder.completed && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = mobileActionTarget.reminder;
                      setMobileActionTarget(null);
                      void handleSnoozeQuickOneHour(target);
                    }}
                    className="w-full min-h-[48px] flex items-center gap-3 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 text-sm font-medium"
                  >
                    <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span>Rimanda di 1 ora</span>
                  </button>
                )}

              {!readOnly && mobileActionTarget.reminder.renewable && (
                <button
                  type="button"
                  onClick={() => {
                    const target = mobileActionTarget.reminder;
                    setMobileActionTarget(null);
                    void handleRenewCycle(target);
                  }}
                  className="w-full min-h-[48px] flex items-center gap-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950 text-white text-sm font-semibold"
                >
                  <RefreshCw className="w-4 h-4 shrink-0" />
                  <span>Effettuato oggi (nuovo ciclo)</span>
                </button>
              )}

              {!readOnly && (
                <button
                  type="button"
                  onClick={() => {
                    const target = mobileActionTarget.reminder;
                    setMobileActionTarget(null);
                    void handleToggleCompleted(target);
                  }}
                  className="w-full min-h-[48px] flex items-center gap-3 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 text-sm font-medium"
                >
                  {mobileActionTarget.reminder.completed ? (
                    <>
                      <RotateCcw className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                      <span>Riapri promemoria</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                      <span>
                        {mobileActionTarget.reminder.isQuick &&
                        mobileActionTarget.reminder.repeatDaily
                          ? 'Ferma ripetizione e completa'
                          : 'Segna come completato'}
                      </span>
                    </>
                  )}
                </button>
              )}

              <a
                href={buildWhatsAppUrl(
                  notifyConfig.whatsappPhone,
                  buildSingleReminderWhatsappText(mobileActionTarget)
                )}
                target="_blank"
                rel="noreferrer"
                onClick={() => setMobileActionTarget(null)}
                className="w-full min-h-[48px] flex items-center gap-3 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 text-sm font-medium"
              >
                <MessageCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Condividi su WhatsApp</span>
              </a>

              {!readOnly && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const target = mobileActionTarget.reminder;
                      setMobileActionTarget(null);
                      openEditForm(target);
                    }}
                    className="w-full min-h-[48px] flex items-center gap-3 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 text-sm font-medium"
                  >
                    <Pencil className="w-4 h-4 text-slate-600 dark:text-slate-300 shrink-0" />
                    <span>Modifica date, notifiche o note</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const target = mobileActionTarget.reminder;
                      setMobileActionTarget(null);
                      setPendingDelete(target);
                    }}
                    className="w-full min-h-[48px] flex items-center gap-3 px-4 rounded-2xl bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 text-sm font-semibold"
                  >
                    <Trash2 className="w-4 h-4 shrink-0" />
                    <span>Elimina promemoria</span>
                  </button>
                </>
              )}
            </div>
                </SwipeableSheet>
      )}

      {/* ==================== MODAL / BOTTOM SHEET: ADD / EDIT REMINDER ==================== */}
      {showForm && !readOnly && (
        <SwipeableSheet
          asForm
          mobileBreakpoint="md"
          disabled={saving}
          onSubmit={handleSubmitForm}
          onDismiss={() => setShowForm(false)}
          backdropClassName="fixed inset-0 z-[85] flex items-end md:items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs md:p-4 animate-sheet-backdrop-in"
          sheetClassName="w-full md:max-w-3xl bg-white dark:bg-slate-900 border-t md:border border-slate-200 dark:border-slate-700 rounded-t-3xl md:rounded-2xl shadow-2xl flex flex-col max-h-[min(92vh,100%)] overflow-hidden animate-sheet-slide-up"
          ariaLabel={editingId ? 'Modifica promemoria' : 'Nuovo promemoria'}
        >
            <div className="md:hidden w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-3 shrink-0" />

            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
              <h3 className="text-base md:text-sm font-bold text-slate-900 dark:text-slate-100">
                {editingId ? 'Modifica promemoria' : 'Nuovo promemoria'}
              </h3>
              <button
                type="button"
                aria-label="Chiudi modulo"
                onClick={() => setShowForm(false)}
                className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4 overflow-y-auto text-xs">
              {!editingId && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Compila rapidamente da un modello:
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden pb-0.5">
                    {REMINDER_PRESETS.map((preset) => (
                      <button
                        key={`modal-${preset.key}`}
                        type="button"
                        onClick={() => applyPresetToForm(preset)}
                        className="min-h-[40px] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl whitespace-nowrap shrink-0 transition-colors"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 sm:col-span-2 block">
                  <span className="text-slate-600 dark:text-slate-400 font-medium">
                    Titolo promemoria *
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    placeholder="Es. Batteria Auto / Restituzione iPhone / Mutuo Casa"
                    value={fTitle}
                    onChange={(e) => setFTitle(e.target.value)}
                    className="w-full h-11 md:h-9 px-3 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100"
                  />
                </label>

                <label className="space-y-1 block">
                  <span className="text-slate-600 dark:text-slate-400 font-medium">Categoria</span>
                  <select
                    value={fCategory}
                    onChange={(e) => setFCategory(e.target.value as ReminderCategory)}
                    className="w-full h-11 md:h-9 px-3 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 dark:[color-scheme:dark]"
                  >
                    {(Object.keys(REMINDER_CATEGORY_META) as ReminderCategory[]).map((cat) => (
                      <option key={cat} value={cat}>
                        {REMINDER_CATEGORY_META[cat].label}
                      </option>
                    ))}
                  </select>
                </label>

                {fIsQuick ? (
                  <label className="space-y-1 block">
                    <span className="text-slate-600 dark:text-slate-400 font-medium">
                      Data partenza avviso *
                    </span>
                    <input
                      type="date"
                      required
                      value={normalizeReminderDateIso(fAlertStartDate) || todayIso}
                      onChange={(e) => setFAlertStartDate(e.target.value)}
                      className="w-full h-11 md:h-9 px-3 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl font-mono text-slate-900 dark:text-slate-100 dark:[color-scheme:dark]"
                    />
                  </label>
                ) : (
                  <label className="space-y-1 block">
                    <span className="text-slate-600 dark:text-slate-400 font-medium">
                      Data inizio / ultimo cambio *
                    </span>
                    <input
                      type="date"
                      required
                      value={normalizeReminderDateIso(fStartDate) || todayIso}
                      onChange={(e) => setFStartDate(e.target.value)}
                      className="w-full h-11 md:h-9 px-3 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl font-mono text-slate-900 dark:text-slate-100 dark:[color-scheme:dark]"
                    />
                  </label>
                )}
              </div>

              {fIsQuick ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5">
                  <label className="space-y-1 block">
                    <span className="text-slate-600 dark:text-slate-400 font-medium">
                      Ora avviso (opzionale)
                    </span>
                    <input
                      type="time"
                      value={fDueTime}
                      onChange={(e) => setFDueTime(e.target.value)}
                      className="w-full h-11 md:h-9 px-3 text-base md:text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl font-mono text-slate-900 dark:text-slate-100 dark:[color-scheme:dark]"
                    />
                  </label>

                  <div className="space-y-2 flex flex-col justify-center">
                    <label className="flex items-center gap-2.5 min-h-[36px] font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={fRepeatDaily}
                        onChange={(e) => setFRepeatDaily(e.target.checked)}
                        className="w-4 h-4 rounded accent-emerald-600 shrink-0"
                      />
                      <span>Ripeti ogni giorno dalla data di partenza</span>
                    </label>
                    <div className="flex items-center gap-4">
                      <label className="flex items-center gap-2 min-h-[32px] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={fNotifyEmail}
                          onChange={(e) => setFNotifyEmail(e.target.checked)}
                          className="w-4 h-4 rounded accent-sky-600"
                        />
                        <span className="text-slate-700 dark:text-slate-300">Avviso Email</span>
                      </label>
                      <label className="flex items-center gap-2 min-h-[32px] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={fNotifyWhatsapp}
                          onChange={(e) => setFNotifyWhatsapp(e.target.checked)}
                          className="w-4 h-4 rounded accent-emerald-600"
                        />
                        <span className="text-slate-700 dark:text-slate-300">Avviso WhatsApp</span>
                      </label>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                    <label className="space-y-1 block">
                      <span className="text-slate-600 dark:text-slate-400 font-medium">Anni</span>
                      <input
                        type="number"
                        min="0"
                        max="60"
                        value={fDurationYears}
                        onChange={(e) => setFDurationYears(e.target.value)}
                        className="w-full h-11 md:h-9 px-3 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl font-mono text-slate-900 dark:text-slate-100"
                      />
                    </label>

                    <label className="space-y-1 block">
                      <span className="text-slate-600 dark:text-slate-400 font-medium">+ Mesi</span>
                      <input
                        type="number"
                        min="0"
                        max="11"
                        value={fDurationMonths}
                        onChange={(e) => setFDurationMonths(e.target.value)}
                        className="w-full h-11 md:h-9 px-3 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl font-mono text-slate-900 dark:text-slate-100"
                      />
                    </label>

                    <label className="space-y-1 block">
                      <span className="text-slate-600 dark:text-slate-400 font-medium">+ Giorni</span>
                      <input
                        type="number"
                        min="0"
                        max="365"
                        value={fDurationDays}
                        onChange={(e) => setFDurationDays(e.target.value)}
                        className="w-full h-11 md:h-9 px-3 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl font-mono text-slate-900 dark:text-slate-100"
                      />
                    </label>

                    <label className="space-y-1 col-span-3 sm:col-span-1 block">
                      <span className="text-slate-600 dark:text-slate-400 font-medium">
                        Scadenza fissa (opz.)
                      </span>
                      <input
                        type="date"
                        value={normalizeReminderDateIso(fCustomEndDate)}
                        onChange={(e) => setFCustomEndDate(e.target.value)}
                        className="w-full h-11 md:h-9 px-3 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl font-mono text-slate-900 dark:text-slate-100 dark:[color-scheme:dark]"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                    {/* Notification Preferences */}
                    <div className="space-y-3 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5">
                      <label className="flex items-center gap-2.5 min-h-[36px] font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={fNotifyEnabled}
                          onChange={(e) => setFNotifyEnabled(e.target.checked)}
                          className="w-4 h-4 rounded accent-brand-600 shrink-0"
                        />
                        <span>Attiva notifiche prima della scadenza</span>
                      </label>

                      {fNotifyEnabled && (
                        <div className="grid grid-cols-2 gap-2.5">
                          <label className="space-y-1 block">
                            <span className="text-slate-600 dark:text-slate-400">Mesi prima</span>
                            <input
                              type="number"
                              min="0"
                              max="24"
                              value={fLeadMonths}
                              onChange={(e) => setFLeadMonths(e.target.value)}
                              className="w-full h-11 md:h-9 px-3 text-base md:text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl font-mono text-slate-900 dark:text-slate-100"
                            />
                          </label>
                          <label className="space-y-1 block">
                            <span className="text-slate-600 dark:text-slate-400">+ Giorni prima</span>
                            <input
                              type="number"
                              min="0"
                              max="90"
                              value={fLeadDays}
                              onChange={(e) => setFLeadDays(e.target.value)}
                              className="w-full h-11 md:h-9 px-3 text-base md:text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl font-mono text-slate-900 dark:text-slate-100"
                            />
                          </label>
                          <label className="flex items-center gap-2 min-h-[40px] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={fNotifyEmail}
                              onChange={(e) => setFNotifyEmail(e.target.checked)}
                              className="w-4 h-4 rounded accent-sky-600"
                            />
                            <span className="text-slate-700 dark:text-slate-300">Avviso Email</span>
                          </label>
                          <label className="flex items-center gap-2 min-h-[40px] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={fNotifyWhatsapp}
                              onChange={(e) => setFNotifyWhatsapp(e.target.checked)}
                              className="w-4 h-4 rounded accent-emerald-600"
                            />
                            <span className="text-slate-700 dark:text-slate-300">Avviso WhatsApp</span>
                          </label>
                        </div>
                      )}
                    </div>

                    {/* Renewal, KM, Battery Capacity, Notes */}
                    <div className="space-y-3 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5">
                      <div className="space-y-1.5">
                        <label className="flex items-center gap-2.5 min-h-[36px] font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={fRenewable}
                            onChange={(e) => setFRenewable(e.target.checked)}
                            className="w-4 h-4 rounded accent-emerald-600 shrink-0"
                          />
                          <span>Ciclo rinnovabile (riparte al cambio)</span>
                        </label>
                        <label className="flex items-center gap-2.5 min-h-[36px] font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={fTrackKm}
                            onChange={(e) => setFTrackKm(e.target.checked)}
                            className="w-4 h-4 rounded accent-sky-600 shrink-0"
                          />
                          <span>Controlla anche i chilometri auto</span>
                        </label>
                      </div>

                      {fTrackKm && (
                        <div className="grid grid-cols-2 gap-2.5">
                          <label className="space-y-1 block">
                            <span className="text-slate-600 dark:text-slate-400">Km ultimo cambio</span>
                            <input
                              type="number"
                              value={fStartKm}
                              onChange={(e) => setFStartKm(e.target.value)}
                              className="w-full h-11 md:h-9 px-3 text-base md:text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl font-mono text-slate-900 dark:text-slate-100"
                            />
                          </label>
                          <label className="space-y-1 block">
                            <span className="text-slate-600 dark:text-slate-400">Intervallo km</span>
                            <input
                              type="number"
                              value={fIntervalKm}
                              onChange={(e) => setFIntervalKm(e.target.value)}
                              className="w-full h-11 md:h-9 px-3 text-base md:text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl font-mono text-slate-900 dark:text-slate-100"
                            />
                          </label>
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-2.5">
                        <label className="space-y-1 block">
                          <span className="text-slate-600 dark:text-slate-400">Capacità % (opz.)</span>
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="0.5"
                            placeholder="Es. 36"
                            value={fCapacityPct}
                            onChange={(e) => setFCapacityPct(e.target.value)}
                            className="w-full h-11 md:h-9 px-3 text-base md:text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl font-mono text-slate-900 dark:text-slate-100"
                          />
                        </label>
                        <label className="space-y-1 block">
                          <span className="text-slate-600 dark:text-slate-400">Data misura</span>
                          <input
                            type="date"
                            value={normalizeReminderDateIso(fCapacityCheckedDate)}
                            onChange={(e) => setFCapacityCheckedDate(e.target.value)}
                            className="w-full h-11 md:h-9 px-3 text-base md:text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl font-mono text-slate-900 dark:text-slate-100 dark:[color-scheme:dark]"
                          />
                        </label>
                      </div>
                    </div>
                  </div>
                </>
              )}

              <label className="block space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Note (opz.)</span>
                <input
                  type="text"
                  maxLength={240}
                  placeholder="Dettagli, modello ricambio, importo rata, condizioni..."
                  value={fNotes}
                  onChange={(e) => setFNotes(e.target.value)}
                  className="w-full h-11 md:h-9 px-3 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100"
                />
              </label>
            </div>

            <div className="px-4 sm:px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] md:pb-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5 bg-white dark:bg-slate-900 shrink-0">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="flex-1 sm:flex-initial min-h-[48px] md:min-h-[40px] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors"
              >
                Annulla
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 sm:flex-initial min-h-[48px] md:min-h-[40px] px-5 py-2 text-xs font-semibold text-white dark:text-slate-950 bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-400 dark:hover:bg-emerald-300 rounded-xl transition-colors disabled:opacity-50"
              >
                {saving ? 'Salvataggio...' : editingId ? 'Salva modifiche' : 'Crea promemoria'}
              </button>
            </div>
        </SwipeableSheet>
      )}

      {/* ==================== MODAL / BOTTOM SHEET: ELIMINA PROMEMORIA ==================== */}
      {pendingDelete && (
        <SwipeableSheet
          mobileBreakpoint="md"
          disabled={deleting}
          onDismiss={() => setPendingDelete(null)}
          backdropClassName="fixed inset-0 z-[90] flex items-end md:items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs md:p-4 animate-sheet-backdrop-in"
          sheetClassName="w-full md:max-w-md bg-white dark:bg-slate-900 border-t md:border border-slate-200 dark:border-slate-700 rounded-t-3xl md:rounded-2xl shadow-2xl p-5 space-y-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:pb-5 animate-sheet-slide-up"
          ariaLabel={`Eliminare ${pendingDelete.title}`}
        >
            <div className="md:hidden w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto -mt-1 mb-1" />
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-rose-100 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base md:text-sm font-bold text-slate-900 dark:text-slate-100">
                  Eliminare &quot;{pendingDelete.title}&quot;?
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Il promemoria e la relativa barra di vita verranno rimossi dall&apos;archivio.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setPendingDelete(null)}
                className="flex-1 md:flex-initial min-h-[48px] md:min-h-[40px] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl"
              >
                Annulla
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void confirmDelete()}
                className="flex-1 md:flex-initial min-h-[48px] md:min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-xl disabled:opacity-50"
              >
                {deleting ? 'Eliminazione...' : 'Elimina'}
              </button>
            </div>
        </SwipeableSheet>
      )}
            </>
          );
          return typeof document !== 'undefined'
            ? createPortal(modalsPortalNode, document.body)
            : modalsPortalNode;
        })()}
    </div>
  );
}
