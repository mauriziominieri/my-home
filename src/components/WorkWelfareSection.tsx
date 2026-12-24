import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Award,
  CalendarClock,
  Check,
  Copy,
  ExternalLink,
  Gift,
  GraduationCap,
  HeartPulse,
  Pencil,
  Plane,
  Plus,
  Search,
  Settings2,
  ShoppingBag,
  Smartphone,
  Sparkles,
  TrainFront,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import {
  WorkHolderId,
  WorkWelfareCategory,
  WorkWelfareConfig,
  WorkWelfareEntry,
  WorkWelfareEntryKind,
} from '../types/home';
import { isSafeHttpUrl } from '../utils/workHealthStore';
import {
  DEFAULT_BENEFITS_APP_NAME,
  DEFAULT_EPASSI_APP_NAME,
  DEFAULT_EPASSI_PORTAL_URL,
  WORK_WELFARE_CATEGORY_LABELS,
} from '../utils/workWelfareStore';

export interface WorkWelfareSectionProps {
  holder: WorkHolderId;
  companyName?: string;
  config: WorkWelfareConfig;
  entries: WorkWelfareEntry[];
  selectedYear: 'all' | number;
  readOnly?: boolean;
  compactMobile?: boolean;
  onSaveConfig?: (config: WorkWelfareConfig) => Promise<void>;
  onUpsertEntry?: (
    entry: Omit<WorkWelfareEntry, 'id'>,
    existingId?: string
  ) => Promise<void>;
  onDeleteEntry?: (entryId: string) => Promise<void>;
}

type WelfareFilter = 'all' | 'credito' | 'utilizzo';

const CREDIT_PRESETS: ReadonlyArray<{ title: string; category: WorkWelfareCategory }> = [
  { title: 'Welfare aziendale', category: 'welfare_aziendale' },
  { title: 'Premio di risultato', category: 'premio_risultato' },
  { title: 'Fringe benefit', category: 'buoni_acquisto' },
];

const USAGE_PRESETS: ReadonlyArray<{ title: string; category: WorkWelfareCategory }> = [
  { title: 'Buono acquisto', category: 'buoni_acquisto' },
  { title: 'Palestra / Sport', category: 'sport_benessere' },
  { title: 'Viaggio / Vacanza', category: 'viaggi' },
];

function formatEur(val: number, decimals = 2): string {
  return new Intl.NumberFormat('it-IT', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(val);
}

function formatDateIt(iso?: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '—';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function parseInputMoney(raw: string): number {
  const cleaned = raw.trim().replace(/\./g, '').replace(',', '.');
  if (!cleaned) return 0;
  const num = Number(cleaned);
  return Number.isFinite(num) && num >= 0 ? Math.round(num * 100) / 100 : 0;
}

function parseOptionalInputMoney(raw: string): number | undefined {
  const cleaned = raw.trim().replace(/\./g, '').replace(',', '.');
  if (!cleaned) return undefined;
  const num = Number(cleaned);
  return Number.isFinite(num) && num >= 0 ? Math.round(num * 100) / 100 : undefined;
}

function formatInputMoney(val?: number): string {
  if (typeof val !== 'number' || !Number.isFinite(val) || val <= 0) return '';
  return String(Math.round(val * 100) / 100).replace('.', ',');
}

function daysUntilIso(iso?: string): number | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const [y, m, d] = iso.split('-').map(Number);
  const targetUtc = Date.UTC(y, m - 1, d);
  return Math.round((targetUtc - todayUtc) / 86_400_000);
}

function getCategoryIcon(cat: WorkWelfareCategory, className = 'w-4 h-4') {
  switch (cat) {
    case 'welfare_aziendale':
      return <Gift className={className} />;
    case 'premio_risultato':
      return <Award className={className} />;
    case 'buoni_acquisto':
      return <ShoppingBag className={className} />;
    case 'sanita':
      return <HeartPulse className={className} />;
    case 'istruzione':
      return <GraduationCap className={className} />;
    case 'trasporti':
      return <TrainFront className={className} />;
    case 'viaggi':
      return <Plane className={className} />;
    case 'sport_benessere':
      return <Sparkles className={className} />;
    default:
      return <Wallet className={className} />;
  }
}

export const WorkWelfareSection: React.FC<WorkWelfareSectionProps> = ({
  holder,
  companyName,
  config,
  entries,
  selectedYear,
  readOnly = false,
  compactMobile = false,
  onSaveConfig,
  onUpsertEntry,
  onDeleteEntry,
}) => {
  const [filter, setFilter] = useState<WelfareFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  // Entry modal state
  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [editingEntryId, setEditingEntryId] = useState<string | undefined>(undefined);
  const [formKind, setFormKind] = useState<WorkWelfareEntryKind>('credito');
  const [formTitle, setFormTitle] = useState('');
  const [formDate, setFormDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [formExpiryDate, setFormExpiryDate] = useState('');
  const [formCategory, setFormCategory] = useState<WorkWelfareCategory>('welfare_aziendale');
  const [formAmount, setFormAmount] = useState('');
  const [formAppName, setFormAppName] = useState(config.welfareAppName || DEFAULT_EPASSI_APP_NAME);
  const [formNotes, setFormNotes] = useState('');

  // Config modal state
  const [configModalOpen, setConfigModalOpen] = useState(false);
  const [cfgCompany, setCfgCompany] = useState('');
  const [cfgWelfareApp, setCfgWelfareApp] = useState('');
  const [cfgWelfareUrl, setCfgWelfareUrl] = useState('');
  const [cfgAnnualTarget, setCfgAnnualTarget] = useState('');
  const [cfgNotes, setCfgNotes] = useState('');

  const effectiveCompany = config.companyName || companyName || '';
  const welfareApp = config.welfareAppName || DEFAULT_EPASSI_APP_NAME;
  const welfarePortalUrl = isSafeHttpUrl(config.welfarePortalUrl)
    ? config.welfarePortalUrl!
    : DEFAULT_EPASSI_PORTAL_URL;

  const yearEntries = useMemo(() => {
    const base =
      selectedYear === 'all'
        ? entries
        : entries.filter((e) => e.date.startsWith(`${selectedYear}-`));
    return [...base].sort((a, b) => {
      if (b.date !== a.date) return b.date.localeCompare(a.date);
      return (b.updatedAtMs ?? 0) - (a.updatedAtMs ?? 0);
    });
  }, [entries, selectedYear]);

  const totals = useMemo(() => {
    let credits = 0;
    let usages = 0;
    let expiringSoonCount = 0;
    for (const e of yearEntries) {
      if (e.kind === 'credito') {
        credits += e.amountEur;
        const dLeft = daysUntilIso(e.expiryDate);
        if (dLeft !== null && dLeft >= 0 && dLeft <= 60) {
          expiringSoonCount += 1;
        }
      } else {
        usages += e.amountEur;
      }
    }
    const allCredits = entries
      .filter((e) => e.kind === 'credito')
      .reduce((sum, e) => sum + e.amountEur, 0);
    const allUsages = entries
      .filter((e) => e.kind === 'utilizzo')
      .reduce((sum, e) => sum + e.amountEur, 0);
    return {
      credits: Math.round(credits * 100) / 100,
      usages: Math.round(usages * 100) / 100,
      balance: Math.round((credits - usages) * 100) / 100,
      allTimeBalance: Math.round((allCredits - allUsages) * 100) / 100,
      expiringSoonCount,
      creditCount: yearEntries.filter((e) => e.kind === 'credito').length,
      usageCount: yearEntries.filter((e) => e.kind === 'utilizzo').length,
    };
  }, [yearEntries, entries]);

  const visibleEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return yearEntries.filter((e) => {
      if (filter !== 'all' && e.kind !== filter) return false;
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        WORK_WELFARE_CATEGORY_LABELS[e.category].toLowerCase().includes(q) ||
        (e.appName || '').toLowerCase().includes(q) ||
        (e.notes || '').toLowerCase().includes(q)
      );
    });
  }, [yearEntries, filter, searchQuery]);

  const annualProgressPct =
    config.annualTargetEur && config.annualTargetEur > 0
      ? Math.min(100, Math.round((totals.credits / config.annualTargetEur) * 100))
      : null;

  function handleCopy(key: string, value: string) {
    if (!navigator.clipboard?.writeText) return;
    void navigator.clipboard.writeText(value).then(() => {
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1800);
    });
  }

  function openNewEntryModal(kind: WorkWelfareEntryKind = 'credito') {
    setFeedbackError(null);
    setEditingEntryId(undefined);
    setFormKind(kind);
    setFormTitle(kind === 'credito' ? '' : '');
    setFormDate(new Date().toISOString().slice(0, 10));
    setFormExpiryDate('');
    setFormCategory(kind === 'credito' ? 'welfare_aziendale' : 'buoni_acquisto');
    setFormAmount('');
    setFormAppName(welfareApp);
    setFormNotes('');
    setEntryModalOpen(true);
  }

  function openEditEntryModal(entry: WorkWelfareEntry) {
    setFeedbackError(null);
    setEditingEntryId(entry.id);
    setFormKind(entry.kind);
    setFormTitle(entry.title);
    setFormDate(entry.date);
    setFormExpiryDate(entry.expiryDate || '');
    setFormCategory(entry.category);
    setFormAmount(formatInputMoney(entry.amountEur));
    setFormAppName(entry.appName || welfareApp);
    setFormNotes(entry.notes || '');
    setEntryModalOpen(true);
  }

  function openConfigModal() {
    setFeedbackError(null);
    setCfgCompany(effectiveCompany);
    setCfgWelfareApp(welfareApp);
    setCfgWelfareUrl(config.welfarePortalUrl || DEFAULT_EPASSI_PORTAL_URL);
    setCfgAnnualTarget(formatInputMoney(config.annualTargetEur));
    setCfgNotes(config.notes || '');
    setConfigModalOpen(true);
  }

  async function handleSubmitEntry(e: React.FormEvent) {
    e.preventDefault();
    if (!onUpsertEntry || readOnly) return;
    const cleanTitle = formTitle.trim();
    const amountEur = parseInputMoney(formAmount);
    if (!cleanTitle) {
      setFeedbackError('Inserisci una descrizione.');
      return;
    }
    if (amountEur <= 0) {
      setFeedbackError('Inserisci un importo maggiore di 0 €.');
      return;
    }
    setSaving(true);
    setFeedbackError(null);
    try {
      await onUpsertEntry(
        {
          holder,
          date: formDate || new Date().toISOString().slice(0, 10),
          expiryDate: formExpiryDate || undefined,
          kind: formKind,
          title: cleanTitle,
          category: formCategory,
          amountEur,
          appName: formAppName.trim() || welfareApp,
          notes: formNotes.trim() || undefined,
        },
        editingEntryId
      );
      setEntryModalOpen(false);
    } catch {
      setFeedbackError('Salvataggio non riuscito. Riprova.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmitConfig(e: React.FormEvent) {
    e.preventDefault();
    if (!onSaveConfig || readOnly) return;
    setSaving(true);
    setFeedbackError(null);
    try {
      await onSaveConfig({
        holder,
        companyName: cfgCompany.trim(),
        welfareAppName: cfgWelfareApp.trim() || DEFAULT_EPASSI_APP_NAME,
        welfarePortalUrl: isSafeHttpUrl(cfgWelfareUrl)
          ? cfgWelfareUrl.trim()
          : DEFAULT_EPASSI_PORTAL_URL,
        discountsAppName: config.discountsAppName || DEFAULT_BENEFITS_APP_NAME,
        discountsPortalUrl: isSafeHttpUrl(config.discountsPortalUrl)
          ? config.discountsPortalUrl
          : undefined,
        annualTargetEur: parseOptionalInputMoney(cfgAnnualTarget),
        notes: cfgNotes.trim() || undefined,
      });
      setConfigModalOpen(false);
    } catch {
      setFeedbackError('Salvataggio impostazioni non riuscito.');
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete(entryId: string) {
    if (!onDeleteEntry || readOnly) return;
    setSaving(true);
    setFeedbackError(null);
    try {
      await onDeleteEntry(entryId);
      setPendingDeleteId(null);
    } catch {
      setFeedbackError('Eliminazione non riuscita. Riprova.');
    } finally {
      setSaving(false);
    }
  }

  const periodLabel = selectedYear === 'all' ? 'Storico totale' : `Anno ${selectedYear}`;

  return (
    <div className={compactMobile ? 'space-y-3' : 'space-y-4'}>
      {/* Hero Summary & iPhone Apps Card */}
      <div className="rounded-2xl border border-violet-200/80 dark:border-violet-500/30 bg-gradient-to-br from-violet-50/85 via-white to-indigo-50/60 dark:from-violet-950/35 dark:via-slate-900 dark:to-indigo-950/25 p-3.5 sm:p-4 space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-violet-600/12 dark:bg-violet-500/20 text-violet-700 dark:text-violet-300 border border-violet-500/20 flex items-center justify-center shrink-0">
              <Gift className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-[15px] font-bold text-slate-900 dark:text-slate-100 leading-tight">
                Welfare Aziendale
              </h3>
              <p className="text-[11.5px] text-slate-600 dark:text-slate-300 truncate mt-0.5">
                {effectiveCompany ? `${effectiveCompany} · ` : ''}
                {periodLabel}
              </p>
            </div>
          </div>

          {!readOnly && (
            <div className="flex items-center gap-1.5 shrink-0">
              {onSaveConfig && (
                <button
                  type="button"
                  onClick={openConfigModal}
                  aria-label="Impostazioni welfare e app"
                  className="min-h-[36px] px-2.5 rounded-xl border border-slate-200/90 dark:border-slate-700 bg-white/90 dark:bg-slate-800/85 text-slate-700 dark:text-slate-200 hover:border-violet-400 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Settings2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">App</span>
                </button>
              )}
              {onUpsertEntry && (
                <button
                  type="button"
                  onClick={() => openNewEntryModal('credito')}
                  className="min-h-[36px] px-3 rounded-xl bg-violet-600 hover:bg-violet-700 dark:bg-violet-500 dark:hover:bg-violet-400 text-white dark:text-stone-950 text-xs font-bold inline-flex items-center gap-1.5 shadow-xs active:scale-[0.97] transition-all cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>Accredito</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Dedicated iPhone App: Epassi Italia (welfare) */}
        <div className="rounded-xl border border-violet-200/90 dark:border-violet-500/30 bg-white/90 dark:bg-slate-900/75 p-3 flex items-start justify-between gap-2.5 min-w-0">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-violet-100 dark:bg-violet-500/20 text-violet-700 dark:text-violet-300 flex items-center justify-center shrink-0 mt-0.5">
              <Smartphone className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[12.5px] font-bold text-slate-900 dark:text-slate-100">
                  {welfareApp}
                </span>
                <span className="px-1.5 py-0.5 rounded-md bg-violet-100/90 dark:bg-violet-500/20 text-violet-700 dark:text-violet-300 text-[9.5px] font-bold uppercase tracking-wide leading-none">
                  Welfare
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                App iPhone per gestire il credito welfare caricato dall’azienda, buoni e rimborsi.
              </p>
            </div>
          </div>
          <div className="flex flex-col items-end gap-1 shrink-0">
            <a
              href={welfarePortalUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Apri portale ${welfareApp}`}
              title={`Apri ${welfareApp}`}
              className="w-8 h-8 rounded-lg border border-violet-200/80 dark:border-violet-500/35 bg-violet-50/80 dark:bg-violet-500/15 text-violet-700 dark:text-violet-300 inline-flex items-center justify-center hover:bg-violet-100 dark:hover:bg-violet-500/25 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <button
              type="button"
              onClick={() => handleCopy('welfareApp', welfareApp)}
              aria-label={`Copia nome app ${welfareApp}`}
              title="Copia nome app"
              className="w-8 h-7 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 inline-flex items-center justify-center hover:text-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer"
            >
              {copiedKey === 'welfareApp' ? (
                <Check className="w-3 h-3 text-emerald-600" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
            </button>
          </div>
        </div>

        {/* Optional Annual Target Progress */}
        {annualProgressPct !== null && config.annualTargetEur !== undefined && (
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-600 dark:text-slate-300">
              <span>Obiettivo annuo welfare</span>
              <span className="font-mono tabular-nums font-bold text-violet-700 dark:text-violet-300">
                {formatEur(totals.credits, 0)} / {formatEur(config.annualTargetEur, 0)} ({annualProgressPct}%)
              </span>
            </div>
            <div className="h-2 rounded-full bg-violet-200/65 dark:bg-violet-950/80 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-violet-500 to-indigo-500 transition-all duration-300"
                style={{ width: `${annualProgressPct}%` }}
              />
            </div>
          </div>
        )}

        {config.notes?.trim() && (
          <p className="text-[11.5px] leading-relaxed text-slate-600 dark:text-slate-300">
            {config.notes}
          </p>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-500/30 bg-emerald-50/60 dark:bg-emerald-950/25 p-3">
          <div className="text-[10.5px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
            Ricevuto
          </div>
          <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-emerald-800 dark:text-emerald-200 mt-0.5">
            {formatEur(totals.credits, 2)}
          </div>
          <div className="text-[10.5px] text-emerald-700/80 dark:text-emerald-300/80 mt-0.5">
            {totals.creditCount} {totals.creditCount === 1 ? 'accredito' : 'accrediti'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/75 dark:bg-slate-800/45 p-3">
          <div className="text-[10.5px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Utilizzato
          </div>
          <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-slate-800 dark:text-slate-100 mt-0.5">
            {formatEur(totals.usages, 2)}
          </div>
          <div className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-0.5">
            {totals.usageCount} {totals.usageCount === 1 ? 'spesa' : 'spese'}
          </div>
        </div>

        <div className="col-span-2 sm:col-span-1 rounded-xl border border-violet-200/85 dark:border-violet-500/35 bg-violet-50/65 dark:bg-violet-950/25 p-3">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10.5px] font-bold uppercase tracking-wide text-violet-700 dark:text-violet-300">
              Saldo {selectedYear === 'all' ? 'totale' : selectedYear}
            </span>
            {totals.expiringSoonCount > 0 && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-200 text-[9.5px] font-bold leading-none">
                <CalendarClock className="w-2.5 h-2.5" />
                {totals.expiringSoonCount} in scad.
              </span>
            )}
          </div>
          <div
            className={`text-lg sm:text-xl font-bold font-mono tabular-nums mt-0.5 ${
              totals.balance < 0
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-violet-800 dark:text-violet-200'
            }`}
          >
            {formatEur(totals.balance, 2)}
          </div>
          <div className="text-[10.5px] text-violet-700/80 dark:text-violet-300/80 mt-0.5">
            {selectedYear !== 'all'
              ? `Saldo complessivo: ${formatEur(totals.allTimeBalance, 2)}`
              : `Gestito su ${welfareApp}`}
          </div>
        </div>
      </div>

      {/* Filters & Ledger */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800/80 p-1 text-xs gap-0.5">
            {(
              [
                { id: 'all', label: `Tutti (${yearEntries.length})` },
                { id: 'credito', label: `Accrediti (${totals.creditCount})` },
                { id: 'utilizzo', label: `Utilizzi (${totals.usageCount})` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id)}
                className={`min-h-[34px] px-2.5 rounded-lg font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  filter === opt.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 flex-1 min-w-[180px] sm:max-w-[260px]">
            <label className="relative flex-1 min-w-0">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cerca movimento..."
                aria-label="Cerca movimento welfare"
                className="w-full h-[36px] pl-8 pr-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500/35 focus:border-violet-500"
              />
            </label>
            {!readOnly && onUpsertEntry && (
              <button
                type="button"
                onClick={() => openNewEntryModal('utilizzo')}
                title="Registra un utilizzo dal saldo welfare"
                className="min-h-[36px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-violet-400 whitespace-nowrap inline-flex items-center gap-1 transition-colors cursor-pointer"
              >
                <ArrowUpRight className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span className="hidden sm:inline">Utilizzo</span>
              </button>
            )}
          </div>
        </div>

        {visibleEntries.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/30 px-4 py-7 text-center space-y-2.5">
            <div className="w-10 h-10 mx-auto rounded-xl bg-violet-100 dark:bg-violet-500/20 text-violet-600 dark:text-violet-300 flex items-center justify-center">
              <Gift className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                {yearEntries.length === 0
                  ? 'Nessun accredito welfare registrato'
                  : 'Nessun movimento corrisponde ai filtri'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                {yearEntries.length === 0
                  ? `Carica qui ogni volta che l’azienda ti accredita soldi welfare su ${welfareApp}, così tieni sempre sott’occhio il totale e il saldo.`
                  : 'Prova a cambiare filtro o testo di ricerca.'}
              </p>
            </div>
            {!readOnly && onUpsertEntry && yearEntries.length === 0 && (
              <button
                type="button"
                onClick={() => openNewEntryModal('credito')}
                className="min-h-[38px] px-4 rounded-xl bg-violet-600 hover:bg-violet-700 dark:bg-violet-500 dark:hover:bg-violet-400 text-white dark:text-stone-950 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Carica primo accredito</span>
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-200/80 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            {visibleEntries.map((entry) => {
              const isCredit = entry.kind === 'credito';
              const dLeft = isCredit ? daysUntilIso(entry.expiryDate) : null;
              const isExpiringSoon = dLeft !== null && dLeft >= 0 && dLeft <= 60;
              const isExpired = dLeft !== null && dLeft < 0;
              const confirmDel = pendingDeleteId === entry.id;

              return (
                <div
                  key={entry.id}
                  className="p-3 sm:px-4 sm:py-3 flex flex-col gap-2 hover:bg-slate-50/70 dark:hover:bg-slate-800/35 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                          isCredit
                            ? 'bg-emerald-100/90 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                            : 'bg-amber-100/90 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {getCategoryIcon(entry.category, 'w-4 h-4')}
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[13px] font-bold text-slate-900 dark:text-slate-100 break-words">
                            {entry.title}
                          </span>
                          <span
                            className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold leading-none ${
                              isCredit
                                ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200'
                                : 'bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-200'
                            }`}
                          >
                            {isCredit ? (
                              <ArrowDownLeft className="w-2.5 h-2.5" />
                            ) : (
                              <ArrowUpRight className="w-2.5 h-2.5" />
                            )}
                            {isCredit ? 'Accredito' : 'Utilizzo'}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="font-mono tabular-nums">{formatDateIt(entry.date)}</span>
                          <span>· {WORK_WELFARE_CATEGORY_LABELS[entry.category]}</span>
                          {entry.appName && <span>· {entry.appName}</span>}
                          {entry.expiryDate && (
                            <span
                              className={`font-semibold ${
                                isExpired
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : isExpiringSoon
                                    ? 'text-amber-700 dark:text-amber-300'
                                    : ''
                              }`}
                            >
                              · Scad. {formatDateIt(entry.expiryDate)}
                            </span>
                          )}
                        </div>
                        {entry.notes && (
                          <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug pt-0.5">
                            {entry.notes}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <span
                        className={`text-sm font-bold font-mono tabular-nums whitespace-nowrap ${
                          isCredit
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : 'text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {isCredit ? '+' : '−'}
                        {formatEur(entry.amountEur, 2)}
                      </span>
                      {!readOnly && (
                        <div className="flex items-center gap-1">
                          {onUpsertEntry && (
                            <button
                              type="button"
                              onClick={() => openEditEntryModal(entry)}
                              aria-label={`Modifica ${entry.title}`}
                              className="w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-violet-700 dark:hover:text-violet-300 hover:border-violet-300 inline-flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                          )}
                          {onDeleteEntry && (
                            <button
                              type="button"
                              onClick={() => setPendingDeleteId(confirmDel ? null : entry.id)}
                              aria-label={`Elimina ${entry.title}`}
                              className="w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-300 inline-flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {confirmDel && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 dark:border-rose-500/35 bg-rose-50/85 dark:bg-rose-950/35 px-3 py-2 text-xs">
                      <span className="font-semibold text-rose-800 dark:text-rose-200">
                        Eliminare questo movimento?
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPendingDeleteId(null)}
                          className="min-h-[30px] px-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          Annulla
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void handleConfirmDelete(entry.id)}
                          className="min-h-[30px] px-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold disabled:opacity-50 cursor-pointer"
                        >
                          Elimina
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add/Edit Entry Modal */}
      {entryModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-xs p-0 sm:p-4"
            onClick={() => !saving && setEntryModalOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={editingEntryId ? 'Modifica movimento welfare' : 'Nuovo movimento welfare'}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl"
            >
              <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs">
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {editingEntryId
                    ? 'Modifica movimento'
                    : formKind === 'credito'
                      ? 'Nuovo accredito welfare'
                      : 'Registra utilizzo welfare'}
                </h3>
                <button
                  type="button"
                  onClick={() => setEntryModalOpen(false)}
                  aria-label="Chiudi"
                  className="w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-300 inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSubmitEntry} className="p-4 space-y-3.5">
                {/* Kind toggle */}
                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setFormKind('credito');
                      if (formCategory === 'buoni_acquisto') setFormCategory('welfare_aziendale');
                    }}
                    className={`min-h-[38px] rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      formKind === 'credito'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <ArrowDownLeft className="w-3.5 h-3.5" />
                    Accredito (+)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFormKind('utilizzo');
                      if (formCategory === 'welfare_aziendale') setFormCategory('buoni_acquisto');
                    }}
                    className={`min-h-[38px] rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      formKind === 'utilizzo'
                        ? 'bg-amber-500 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <ArrowUpRight className="w-3.5 h-3.5" />
                    Utilizzo (−)
                  </button>
                </div>

                {/* Quick presets */}
                {!editingEntryId && (
                  <div className="flex flex-wrap gap-1.5">
                    {(formKind === 'credito' ? CREDIT_PRESETS : USAGE_PRESETS).map((preset) => (
                      <button
                        key={preset.title}
                        type="button"
                        onClick={() => {
                          setFormTitle(preset.title);
                          setFormCategory(preset.category);
                        }}
                        className="min-h-[30px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-violet-400 cursor-pointer"
                      >
                        {preset.title}
                      </button>
                    ))}
                  </div>
                )}

                <label className="block space-y-1">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    Descrizione
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder={
                      formKind === 'credito'
                        ? 'Es. Accredito welfare 2027'
                        : 'Es. Buono Amazon / Palestra'
                    }
                    className="w-full h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500/35 focus:border-violet-500"
                  />
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      Importo (€)
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      required
                      value={formAmount}
                      onChange={(e) => setFormAmount(e.target.value)}
                      placeholder="Es. 500,00"
                      className="w-full h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500/35 focus:border-violet-500"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      Data
                    </span>
                    <input
                      type="date"
                      required
                      value={formDate}
                      onChange={(e) => setFormDate(e.target.value)}
                      className="w-full h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 text-sm tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500/35 focus:border-violet-500"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      Categoria
                    </span>
                    <select
                      value={formCategory}
                      onChange={(e) => setFormCategory(e.target.value as WorkWelfareCategory)}
                      className="w-full h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500/35 focus:border-violet-500"
                    >
                      {(Object.keys(WORK_WELFARE_CATEGORY_LABELS) as WorkWelfareCategory[]).map(
                        (cat) => (
                          <option key={cat} value={cat}>
                            {WORK_WELFARE_CATEGORY_LABELS[cat]}
                          </option>
                        )
                      )}
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      Scadenza (opz.)
                    </span>
                    <input
                      type="date"
                      value={formExpiryDate}
                      onChange={(e) => setFormExpiryDate(e.target.value)}
                      className="w-full h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 text-sm tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500/35 focus:border-violet-500"
                    />
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    App / Piattaforma
                  </span>
                  <input
                    type="text"
                    maxLength={60}
                    value={formAppName}
                    onChange={(e) => setFormAppName(e.target.value)}
                    placeholder={DEFAULT_EPASSI_APP_NAME}
                    className="w-full h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500/35 focus:border-violet-500"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    Note (opz.)
                  </span>
                  <textarea
                    rows={3}
                    maxLength={240}
                    value={formNotes}
                    onChange={(e) => setFormNotes(e.target.value)}
                    placeholder="Dettagli, regole di spesa o scadenza..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500/35 focus:border-violet-500 resize-y"
                  />
                </label>

                {feedbackError && (
                  <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                    {feedbackError}
                  </p>
                )}

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEntryModalOpen(false)}
                    className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    Annulla
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="min-h-[42px] px-5 rounded-xl bg-violet-600 hover:bg-violet-700 dark:bg-violet-500 dark:hover:bg-violet-400 text-white dark:text-stone-950 text-xs font-bold disabled:opacity-50 cursor-pointer"
                  >
                    {saving ? 'Salvataggio...' : editingEntryId ? 'Aggiorna' : 'Salva'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Config Modal for Epassi Italia */}
      {configModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-xs p-0 sm:p-4"
            onClick={() => !saving && setConfigModalOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Impostazioni Welfare Epassi Italia"
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl"
            >
              <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs">
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Impostazioni Welfare
                </h3>
                <button
                  type="button"
                  onClick={() => setConfigModalOpen(false)}
                  aria-label="Chiudi"
                  className="w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-300 inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSubmitConfig} className="p-4 space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      Azienda
                    </span>
                    <input
                      type="text"
                      maxLength={60}
                      value={cfgCompany}
                      onChange={(e) => setCfgCompany(e.target.value)}
                      placeholder="Es. Nome azienda"
                      className="w-full h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500/35 focus:border-violet-500"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      Budget annuo atteso (€)
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={cfgAnnualTarget}
                      onChange={(e) => setCfgAnnualTarget(e.target.value)}
                      placeholder="Opzionale"
                      className="w-full h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500/35 focus:border-violet-500"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      App Welfare (iPhone)
                    </span>
                    <input
                      type="text"
                      maxLength={60}
                      value={cfgWelfareApp}
                      onChange={(e) => setCfgWelfareApp(e.target.value)}
                      placeholder={DEFAULT_EPASSI_APP_NAME}
                      className="w-full h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500/35 focus:border-violet-500"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      Portale Welfare (URL)
                    </span>
                    <input
                      type="url"
                      maxLength={240}
                      value={cfgWelfareUrl}
                      onChange={(e) => setCfgWelfareUrl(e.target.value)}
                      placeholder={DEFAULT_EPASSI_PORTAL_URL}
                      className="w-full h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500/35 focus:border-violet-500"
                    />
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    Note (opz.)
                  </span>
                  <textarea
                    rows={3}
                    maxLength={240}
                    value={cfgNotes}
                    onChange={(e) => setCfgNotes(e.target.value)}
                    placeholder="Es. regole di rinnovo, scadenza annuale..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500/35 focus:border-violet-500 resize-y"
                  />
                </label>

                {feedbackError && (
                  <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                    {feedbackError}
                  </p>
                )}

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setConfigModalOpen(false)}
                    className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    Annulla
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="min-h-[42px] px-5 rounded-xl bg-violet-600 hover:bg-violet-700 dark:bg-violet-500 dark:hover:bg-violet-400 text-white dark:text-stone-950 text-xs font-bold disabled:opacity-50 cursor-pointer"
                  >
                    {saving ? 'Salvataggio...' : 'Salva'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
