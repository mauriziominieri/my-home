import React, { useMemo, useRef, useState } from 'react';
import {
  Building2,
  CalendarClock,
  ChevronDown,
  ChevronRight,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  FileText,
  HelpCircle,
  Landmark,
  Link2,
  Pencil,
  Plus,
  Receipt,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import { HomeDocumentCategory, HomeDocumentRecord } from '../types/home';
import { DOCUMENT_CATEGORIES, VaultFileMeta } from '../utils/documentVault';
import {
  buildRecurringStatusSummaries,
  CustomRecurringDocDefinition,
  extractMonthAndYearFromDoc,
  isCedolinoDocument,
  ITALIAN_MONTHS,
  RecurringCadence,
  RecurringDocOverride,
  RecurringDocumentsConfig,
  resolveRecurringTemplates,
  ResolvedRecurringTemplate,
  sanitizePortalHttpUrl,
} from '../utils/recurringDocuments';
import { SwipeableSheet } from './SwipeableSheet';

interface RecurringDocumentsSectionProps {
  documents: HomeDocumentRecord[];
  config: RecurringDocumentsConfig;
  vaultMeta: Record<string, VaultFileMeta>;
  readOnly?: boolean;
  onSaveConfig: (next: RecurringDocumentsConfig) => Promise<void>;
  onUploadForTemplate: (template: ResolvedRecurringTemplate, file: File | null) => void;
  onPreviewDocument: (doc: HomeDocumentRecord) => void;
  onDownloadDocument: (doc: HomeDocumentRecord) => void;
  onEditDocument: (doc: HomeDocumentRecord) => void;
  unencryptedSensitiveDocIds?: Set<string>;
}

type CadenceFilter = 'all' | RecurringCadence;

function getTemplateIcon(id: string) {
  switch (id) {
    case 'giacenza_poste':
    case 'giacenza_banca':
      return Landmark;
    case 'isee_inps':
      return FileCheck2;
    case 'cedolino':
      return Receipt;
    case 'cu_cud':
    case 'modello_730':
      return FileText;
    case 'anpr_certificati':
      return Building2;
    default:
      return CalendarClock;
  }
}

function getTemplateIconClasses(id: string): { box: string; icon: string } {
  switch (id) {
    case 'giacenza_poste':
      return {
        box: 'bg-amber-500/10 dark:bg-amber-400/10',
        icon: 'text-amber-600 dark:text-amber-400',
      };
    case 'isee_inps':
      return {
        box: 'bg-indigo-500/10 dark:bg-indigo-400/10',
        icon: 'text-indigo-600 dark:text-indigo-400',
      };
    case 'giacenza_banca':
      return {
        box: 'bg-sky-500/10 dark:bg-sky-400/10',
        icon: 'text-sky-600 dark:text-sky-400',
      };
    case 'cedolino':
      return {
        box: 'bg-emerald-500/10 dark:bg-emerald-400/10',
        icon: 'text-emerald-600 dark:text-emerald-400',
      };
    case 'cu_cud':
    case 'modello_730':
      return {
        box: 'bg-teal-500/10 dark:bg-teal-400/10',
        icon: 'text-teal-600 dark:text-teal-400',
      };
    default:
      return {
        box: 'bg-slate-200/70 dark:bg-slate-800',
        icon: 'text-slate-600 dark:text-slate-300',
      };
  }
}

export function RecurringDocumentsSection({
  documents,
  config,
  vaultMeta,
  readOnly = false,
  onSaveConfig,
  onUploadForTemplate,
  onPreviewDocument,
  onDownloadDocument,
  onEditDocument,
  unencryptedSensitiveDocIds,
}: RecurringDocumentsSectionProps) {
  const [cadenceFilter, setCadenceFilter] = useState<CadenceFilter>('all');
  const [expandedGuides, setExpandedGuides] = useState<Record<string, boolean>>({});
  const [expandedHistory, setExpandedHistory] = useState<Record<string, boolean>>({});
  const [expandedMonthlyYears, setExpandedMonthlyYears] = useState<Record<string, boolean>>({});
  const [savingConfig, setSavingConfig] = useState(false);
  const [configError, setConfigError] = useState<string | null>(null);

  // Customize existing template modal
  const [editingTemplate, setEditingTemplate] = useState<ResolvedRecurringTemplate | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCadence, setEditCadence] = useState<RecurringCadence>('annuale');
  const [editProvider, setEditProvider] = useState('');
  const [editPortalLabel, setEditPortalLabel] = useState('');
  const [editPortalUrl, setEditPortalUrl] = useState('');
  const [editSecondaryLabel, setEditSecondaryLabel] = useState('');
  const [editSecondaryUrl, setEditSecondaryUrl] = useState('');
  const [editStepsText, setEditStepsText] = useState('');

  // Add new custom recurring type modal
  const [showNewCustomModal, setShowNewCustomModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCadence, setNewCadence] = useState<RecurringCadence>('annuale');
  const [newProvider, setNewProvider] = useState('');
  const [newCategory, setNewCategory] = useState<HomeDocumentCategory>('Identità & Fisco');
  const [newPortalLabel, setNewPortalLabel] = useState('');
  const [newPortalUrl, setNewPortalUrl] = useState('');
  const [newStepsText, setNewStepsText] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingUploadTemplateRef = useRef<ResolvedRecurringTemplate | null>(null);

  const templates = useMemo(
    () => resolveRecurringTemplates(config, false),
    [config]
  );

  const summaries = useMemo(
    () => buildRecurringStatusSummaries(templates, documents),
    [templates, documents]
  );

  const filteredSummaries = useMemo(() => {
    if (cadenceFilter === 'all') return summaries;
    return summaries.filter((s) => s.template.cadence === cadenceFilter);
  }, [summaries, cadenceFilter]);

  const stats = useMemo(() => {
    const tracked = summaries.filter((s) => s.template.cadence !== 'richiesta');
    const upToDate = tracked.filter((s) => s.state === 'aggiornato').length;
    const dueOrMissing = tracked.length - upToDate;
    const totalArchived = summaries.reduce((acc, s) => acc + s.matchedDocs.length, 0);
    return {
      trackedCount: tracked.length,
      upToDate,
      dueOrMissing,
      totalArchived,
    };
  }, [summaries]);

  function openCustomizeModal(tpl: ResolvedRecurringTemplate) {
    setConfigError(null);
    setEditingTemplate(tpl);
    setEditTitle(tpl.title);
    setEditCadence(tpl.cadence);
    setEditProvider(tpl.provider);
    setEditPortalLabel(tpl.portalLabel);
    setEditPortalUrl(tpl.portalUrl);
    setEditSecondaryLabel(tpl.secondaryPortalLabel || '');
    setEditSecondaryUrl(tpl.secondaryPortalUrl || '');
    setEditStepsText(tpl.steps.join('\n'));
  }

  function openNewCustom() {
    setConfigError(null);
    setNewTitle('');
    setNewCadence('annuale');
    setNewProvider('');
    setNewCategory('Identità & Fisco');
    setNewPortalLabel('');
    setNewPortalUrl('');
    setNewStepsText('');
    setShowNewCustomModal(true);
  }

  async function handleSaveCustomize(e: React.FormEvent) {
    e.preventDefault();
    if (!editingTemplate || readOnly) return;
    const rawUrl = editPortalUrl.trim();
    const cleanUrl = rawUrl ? sanitizePortalHttpUrl(rawUrl) : '';
    if (rawUrl && !cleanUrl) {
      setConfigError('Inserisci un URL valido per il portale (es. https://www.poste.it/...).');
      return;
    }
    const rawSecUrl = editSecondaryUrl.trim();
    const cleanSecUrl = rawSecUrl ? sanitizePortalHttpUrl(rawSecUrl) : '';
    if (rawSecUrl && !cleanSecUrl) {
      setConfigError('Inserisci un URL valido per il secondo link (es. https://...).');
      return;
    }

    setSavingConfig(true);
    setConfigError(null);
    try {
      const nextOverrides: Record<string, RecurringDocOverride> = {
        ...(config.overrides || {}),
      };
      let nextCustomTypes = [...(config.customTypes || [])];

      if (editingTemplate.isBuiltIn) {
        nextOverrides[editingTemplate.id] = {
          ...(nextOverrides[editingTemplate.id] || {}),
          provider: editProvider.trim() || undefined,
          portalLabel: editPortalLabel.trim() || undefined,
          portalUrl: cleanUrl,
          secondaryPortalLabel: editSecondaryLabel.trim() || undefined,
          secondaryPortalUrl: cleanSecUrl,
          stepsText: editStepsText.trim(),
        };
      } else {
        nextCustomTypes = nextCustomTypes.map((c) =>
          c.id === editingTemplate.id
            ? {
                ...c,
                title: editTitle.trim() || c.title,
                cadence: editCadence,
                provider: editProvider.trim() || c.provider,
                portalLabel: editPortalLabel.trim() || undefined,
                portalUrl: cleanUrl,
                stepsText: editStepsText.trim() || undefined,
              }
            : c
        );
        delete nextOverrides[editingTemplate.id];
      }

      await onSaveConfig({
        overrides: nextOverrides,
        customTypes: nextCustomTypes,
      });
      setEditingTemplate(null);
    } catch (err) {
      setConfigError(
        err instanceof Error ? err.message : 'Errore nel salvataggio della configurazione.'
      );
    } finally {
      setSavingConfig(false);
    }
  }

  async function handleResetTemplateToDefault() {
    if (!editingTemplate || !editingTemplate.isBuiltIn || readOnly) return;
    setSavingConfig(true);
    setConfigError(null);
    try {
      const nextOverrides = { ...(config.overrides || {}) };
      delete nextOverrides[editingTemplate.id];
      await onSaveConfig({
        overrides: nextOverrides,
        customTypes: config.customTypes || [],
      });
      setEditingTemplate(null);
    } catch (err) {
      setConfigError(
        err instanceof Error ? err.message : 'Errore nel ripristino dei valori predefiniti.'
      );
    } finally {
      setSavingConfig(false);
    }
  }

  async function handleDeleteCustomTemplate() {
    if (!editingTemplate || editingTemplate.isBuiltIn || readOnly) return;
    setSavingConfig(true);
    setConfigError(null);
    try {
      const nextOverrides = { ...(config.overrides || {}) };
      delete nextOverrides[editingTemplate.id];
      const nextCustomTypes = (config.customTypes || []).filter(
        (c) => c.id !== editingTemplate.id
      );
      await onSaveConfig({
        overrides: nextOverrides,
        customTypes: nextCustomTypes,
      });
      setEditingTemplate(null);
    } catch (err) {
      setConfigError(
        err instanceof Error ? err.message : 'Errore durante l’eliminazione.'
      );
    } finally {
      setSavingConfig(false);
    }
  }

  async function handleCreateCustomTemplate(e: React.FormEvent) {
    e.preventDefault();
    if (readOnly) return;
    const cleanTitle = newTitle.trim();
    if (!cleanTitle) return;
    const rawUrl = newPortalUrl.trim();
    const cleanUrl = rawUrl ? sanitizePortalHttpUrl(rawUrl) : '';
    if (rawUrl && !cleanUrl) {
      setConfigError('Inserisci un URL valido per il portale (es. https://...).');
      return;
    }

    setSavingConfig(true);
    setConfigError(null);
    try {
      const customDef: CustomRecurringDocDefinition = {
        id: `custom_${Date.now().toString(36)}`,
        title: cleanTitle.slice(0, 80),
        cadence: newCadence,
        provider: (newProvider.trim() || 'Portale Personale').slice(0, 80),
        category: newCategory,
        portalLabel: newPortalLabel.trim().slice(0, 60) || undefined,
        portalUrl: cleanUrl,
        stepsText: newStepsText.trim().slice(0, 600) || undefined,
      };
      await onSaveConfig({
        overrides: config.overrides || {},
        customTypes: [...(config.customTypes || []), customDef],
      });
      setShowNewCustomModal(false);
    } catch (err) {
      setConfigError(
        err instanceof Error ? err.message : 'Errore nel salvataggio della nuova voce.'
      );
    } finally {
      setSavingConfig(false);
    }
  }

  function triggerQuickUpload(tpl: ResolvedRecurringTemplate) {
    pendingUploadTemplateRef.current = tpl;
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    } else {
      onUploadForTemplate(tpl, null);
    }
  }

  return (
    <div id="documents-domain-section-periodici">
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.txt,.csv,.json"
        onChange={(e) => {
          const file = e.target.files?.[0] || null;
          const tpl = pendingUploadTemplateRef.current;
          pendingUploadTemplateRef.current = null;
          if (tpl && file) {
            onUploadForTemplate(tpl, file);
          }
          if (fileInputRef.current) fileInputRef.current.value = '';
        }}
        className="hidden"
      />

      {/* Compact Control & Summary Strip */}
      <div className="px-4 py-3 bg-slate-50/75 dark:bg-slate-900/50 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
          <span>
            <strong className="font-semibold text-emerald-700 dark:text-emerald-400">
              {stats.upToDate}/{stats.trackedCount}
            </strong>{' '}
            aggiornati
          </span>
          {stats.dueOrMissing > 0 && (
            <>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                ·
              </span>
              <span className="font-medium text-amber-700 dark:text-amber-400">
                {stats.dueOrMissing} da produrre
              </span>
            </>
          )}
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
            ·
          </span>
          <span className="text-slate-500 dark:text-slate-400">
            {stats.totalArchived} {stats.totalArchived === 1 ? 'copia salvata' : 'copie salvate'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 w-full sm:w-auto justify-between sm:justify-end">
          <div className="flex items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden min-w-0">
            {(
              [
                { id: 'all', label: 'Tutti' },
                { id: 'annuale', label: 'Annuali' },
                { id: 'mensile', label: 'Mensili' },
                { id: 'richiesta', label: 'Su richiesta' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCadenceFilter(tab.id)}
                className={`min-h-[38px] md:min-h-0 px-3 md:px-2.5 py-1.5 md:py-1 text-xs font-semibold rounded-xl md:rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  cadenceFilter === tab.id
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                    : 'bg-white dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700/80 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {!readOnly && (
            <button
              type="button"
              onClick={openNewCustom}
              className="min-h-[38px] md:min-h-0 inline-flex items-center gap-1 px-3 md:px-2.5 py-1.5 md:py-1 text-xs font-semibold rounded-xl md:rounded-lg bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:hover:bg-slate-200 dark:text-slate-950 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nuovo</span>
            </button>
          )}
        </div>
      </div>

      {/* Cards Grid */}
      <div className="p-3.5 md:p-4 bg-slate-50/40 dark:bg-slate-950/30 grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        {filteredSummaries.map(({ template: tpl, matchedDocs, state, statusLabel }) => {
          const Icon = getTemplateIcon(tpl.id);
          const iconColors = getTemplateIconClasses(tpl.id);
          const hasPrimaryUrl = Boolean(tpl.portalUrl);
          const hasSecondaryUrl = Boolean(tpl.secondaryPortalUrl && tpl.secondaryPortalLabel);
          const guideOpen = Boolean(expandedGuides[tpl.id]);
          const historyOpen = Boolean(expandedHistory[tpl.id]);
          const visibleDocs = historyOpen ? matchedDocs : matchedDocs.slice(0, 2);

          const statusClass =
            state === 'aggiornato'
              ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
              : state === 'da_produrre' || state === 'mancante'
                ? 'text-amber-700 dark:text-amber-400 font-semibold'
                : 'text-slate-500 dark:text-slate-400 font-medium';

          return (
            <article
              key={tpl.id}
              className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 flex flex-col gap-3"
            >
              {/* Header: Icon + Title + Unboxed Metadata & Status */}
              <div className="flex items-start gap-3">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${iconColors.box}`}
                >
                  <Icon className={`w-4.5 h-4.5 ${iconColors.icon}`} />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                    <h3 className="text-[15px] md:text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                      {tpl.title}
                    </h3>
                    <span className={`text-xs whitespace-nowrap tabular-nums ${statusClass}`}>
                      {statusLabel}
                    </span>
                  </div>

                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                    {tpl.subtitle}
                  </p>

                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums">
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {tpl.provider}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{tpl.cadenceLabel}</span>
                    {tpl.recommendedWhen !== tpl.cadenceLabel && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{tpl.recommendedWhen}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>
                      {matchedDocs.length === 0
                        ? '0 salvati'
                        : `${matchedDocs.length} ${matchedDocs.length === 1 ? 'salvato' : 'salvati'}`}
                    </span>
                  </div>
                </div>
              </div>

              {/* Direct Portal Actions + Quick Upload */}
              <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
                {tpl.id === 'cedolino' && !hasPrimaryUrl ? (
                  <>
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() => triggerQuickUpload(tpl)}
                        className="col-span-2 sm:col-span-1 min-h-[44px] md:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 md:py-1.5 text-xs font-semibold rounded-xl bg-brand-600 hover:bg-brand-700 text-white dark:bg-brand-400 dark:hover:bg-brand-300 dark:text-slate-950 transition-colors whitespace-nowrap truncate"
                      >
                        <Upload className="w-3.5 h-3.5 shrink-0" />
                        <span>Carica PDF cedolino</span>
                      </button>
                    )}
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() => openCustomizeModal(tpl)}
                        className="min-h-[44px] md:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-2 md:py-1.5 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-100 transition-colors whitespace-nowrap truncate"
                      >
                        <Link2 className="w-3.5 h-3.5 shrink-0 text-slate-500 dark:text-slate-400" />
                        <span className="truncate">Link portale</span>
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    {hasPrimaryUrl ? (
                      <a
                        href={tpl.portalUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="col-span-2 sm:col-span-1 min-h-[44px] md:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 md:py-1.5 text-xs font-semibold rounded-xl bg-brand-600 hover:bg-brand-700 text-white dark:bg-brand-400 dark:hover:bg-brand-300 dark:text-slate-950 transition-colors whitespace-nowrap truncate"
                      >
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{tpl.portalLabel}</span>
                      </a>
                    ) : !readOnly ? (
                      <button
                        type="button"
                        onClick={() => openCustomizeModal(tpl)}
                        className="col-span-2 sm:col-span-1 min-h-[44px] md:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 md:py-1.5 text-xs font-semibold rounded-xl bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:hover:bg-slate-200 dark:text-slate-950 transition-colors whitespace-nowrap truncate"
                      >
                        <Link2 className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Imposta link portale</span>
                      </button>
                    ) : null}

                    {hasSecondaryUrl && (
                      <a
                        href={tpl.secondaryPortalUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="col-span-2 sm:col-span-1 min-h-[44px] md:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-2 md:py-1.5 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-100 transition-colors whitespace-nowrap truncate"
                      >
                        <ExternalLink className="w-3.5 h-3.5 shrink-0 text-slate-500 dark:text-slate-400" />
                        <span className="truncate">{tpl.secondaryPortalLabel}</span>
                      </a>
                    )}

                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() => triggerQuickUpload(tpl)}
                        className="min-h-[44px] md:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-2 md:py-1.5 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap truncate"
                      >
                        <Upload className="w-3.5 h-3.5 shrink-0 text-brand-600 dark:text-brand-400" />
                        <span>Carica PDF</span>
                      </button>
                    )}
                  </>
                )}

                {!readOnly && tpl.id !== 'cedolino' && (
                  <button
                    type="button"
                    onClick={() => onUploadForTemplate(tpl, null)}
                    title="Compila o incolla link senza file"
                    className="min-h-[44px] md:min-h-[36px] inline-flex items-center justify-center gap-1 px-3 py-2 md:py-1.5 text-xs font-medium rounded-xl bg-slate-50 sm:bg-transparent dark:bg-slate-800/60 sm:dark:bg-transparent text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap truncate"
                  >
                    <Plus className="w-3.5 h-3.5 shrink-0" />
                    <span>Scheda</span>
                  </button>
                )}
              </div>

              {/* Utility Row: Dove cliccare toggle + Personalizza */}
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800/80">
                <button
                  type="button"
                  onClick={() =>
                    setExpandedGuides((prev) => ({ ...prev, [tpl.id]: !prev[tpl.id] }))
                  }
                  aria-expanded={guideOpen}
                  className="min-h-[40px] md:min-h-0 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 dark:text-brand-300 hover:underline py-1"
                >
                  <HelpCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>Dove cliccare</span>
                  {guideOpen ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                </button>

                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => openCustomizeModal(tpl)}
                    className="min-h-[40px] md:min-h-0 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <Pencil className="w-3.5 h-3.5 md:w-3 md:h-3" />
                    <span>Personalizza</span>
                  </button>
                )}
              </div>

              {/* Expandable Step-by-Step Guide */}
              {guideOpen && (
                <ol className="bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 rounded-xl px-3.5 py-2.5 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                  {tpl.steps.map((step, idx) => (
                    <li key={`${tpl.id}-step-${idx}`} className="flex items-start gap-2 leading-relaxed">
                      <span className="font-mono text-[11px] font-bold text-brand-600 dark:text-brand-400 shrink-0 mt-0.5 tabular-nums">
                        {idx + 1}.
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              )}

              {/* Archived Documents Matched to This Template */}
              {matchedDocs.length > 0 && tpl.cadence === 'mensile' && (() => {
                const yearMap = new Map<string, { label: string; sortYear: number; items: { doc: HomeDocumentRecord; month: number | null }[] }>();
                for (const doc of matchedDocs) {
                  const { year, month } = extractMonthAndYearFromDoc(doc);
                  const yearKey = year ? String(year) : 'altro';
                  const entry = yearMap.get(yearKey) || {
                    label: year ? String(year) : 'Senza anno',
                    sortYear: year || 0,
                    items: [],
                  };
                  entry.items.push({ doc, month });
                  yearMap.set(yearKey, entry);
                }
                const yearGroups = Array.from(yearMap.entries()).sort(
                  (a, b) => b[1].sortYear - a[1].sortYear
                );

                return (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 space-y-2">
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                      <span>Archivio per anno e mese</span>
                      <span className="tabular-nums font-normal">
                        {matchedDocs.length} {matchedDocs.length === 1 ? 'mensilità' : 'mensilità'}
                      </span>
                    </div>

                    <div className="space-y-2">
                      {yearGroups.map(([yearKey, group], yearIdx) => {
                        const stateKey = `${tpl.id}:${yearKey}`;
                        const isYearOpen = expandedMonthlyYears[stateKey] ?? yearIdx === 0;
                        const sortedItems = [...group.items].sort((a, b) => {
                          const ma = a.month ?? 0;
                          const mb = b.month ?? 0;
                          if (ma !== mb) return mb - ma;
                          return extractMonthAndYearFromDoc(b.doc).sortMs - extractMonthAndYearFromDoc(a.doc).sortMs;
                        });

                        return (
                          <div
                            key={stateKey}
                            className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 overflow-hidden"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedMonthlyYears((prev) => ({
                                  ...prev,
                                  [stateKey]: !(prev[stateKey] ?? yearIdx === 0),
                                }))
                              }
                              aria-expanded={isYearOpen}
                              className="w-full min-h-[40px] md:min-h-0 px-3 py-2 flex items-center justify-between gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100/70 dark:hover:bg-slate-900/70 transition-colors"
                            >
                              <span className="flex items-center gap-1.5 tabular-nums">
                                {isYearOpen ? (
                                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                ) : (
                                  <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                )}
                                <span>Anno {group.label}</span>
                              </span>
                              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                                {sortedItems.length} {sortedItems.length === 1 ? 'mese' : 'mesi'}
                              </span>
                            </button>

                            {isYearOpen && (
                              <div className="divide-y divide-slate-100 dark:divide-slate-800/80 border-t border-slate-200/70 dark:border-slate-800">
                                {sortedItems.map(({ doc, month }) => {
                                  const localFile = doc.attachmentKey
                                    ? vaultMeta[doc.attachmentKey]
                                    : undefined;
                                  const canOpen = Boolean(
                                    (!readOnly && (localFile || doc.fileName || doc.attachmentKey)) ||
                                      doc.cloudUrl
                                  );
                                  const monthLabel = month ? ITALIAN_MONTHS[month - 1] : null;
                                  const isCedolino = tpl.id === 'cedolino' || isCedolinoDocument(doc);
                                  return (
                                    <div
                                      key={doc.id}
                                      className="px-3 py-2.5 flex items-center justify-between gap-2 text-xs"
                                    >
                                      <button
                                        type="button"
                                        onClick={() =>
                                          canOpen ? onPreviewDocument(doc) : onEditDocument(doc)
                                        }
                                        className="min-w-0 flex-1 text-left hover:text-brand-700 dark:hover:text-brand-300 transition-colors"
                                      >
                                        <div className="text-[13px] md:text-xs font-semibold text-slate-800 dark:text-slate-100 truncate flex items-center gap-1.5">
                                          {monthLabel && (
                                            <span className="text-[11px] font-semibold text-brand-700 dark:text-brand-300 shrink-0">
                                              {monthLabel}
                                            </span>
                                          )}
                                          {monthLabel && <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>}
                                          <span className="truncate">{doc.title}</span>
                                          {doc.encrypted || localFile?.encrypted ? (
                                            <ShieldCheck
                                              aria-label="Protetto E2EE"
                                              className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
                                            />
                                          ) : (localFile || doc.attachmentKey) &&
                                            unencryptedSensitiveDocIds?.has(doc.id) ? (
                                            <Unlock
                                              aria-label="Non cifrato"
                                              className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0"
                                            />
                                          ) : null}
                                        </div>
                                        <div className="text-xs md:text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                                          {[
                                            doc.provider && doc.provider !== 'Casa' ? doc.provider : '',
                                            !isCedolino && doc.expiryDate ? `Scad. ${doc.expiryDate}` : '',
                                            doc.encrypted || localFile?.encrypted
                                              ? 'Cifrato E2EE'
                                              : localFile || doc.attachmentKey
                                                ? unencryptedSensitiveDocIds?.has(doc.id)
                                                  ? 'Non cifrato'
                                                  : 'PDF'
                                                : doc.cloudUrl
                                                  ? 'Link'
                                                  : '',
                                          ]
                                            .filter(Boolean)
                                            .join(' · ') || doc.issueDate}
                                        </div>
                                      </button>

                                      <div className="flex items-center gap-0.5 shrink-0">
                                        {canOpen && (
                                          <button
                                            type="button"
                                            onClick={() => onPreviewDocument(doc)}
                                            title="Visualizza"
                                            aria-label={`Visualizza ${doc.title}`}
                                            className="min-w-[42px] min-h-[42px] md:min-w-0 md:min-h-0 p-1.5 text-brand-600 dark:text-brand-400 hover:bg-brand-50 dark:hover:bg-brand-500/15 rounded-lg flex items-center justify-center"
                                          >
                                            <Eye className="w-4 h-4 md:w-3.5 md:h-3.5" />
                                          </button>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() => onDownloadDocument(doc)}
                                          title="Scarica"
                                          aria-label={`Scarica ${doc.title}`}
                                          className="min-w-[42px] min-h-[42px] md:min-w-0 md:min-h-0 p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 rounded-lg flex items-center justify-center"
                                        >
                                          <Download className="w-4 h-4 md:w-3.5 md:h-3.5" />
                                        </button>
                                        {!readOnly && (
                                          <button
                                            type="button"
                                            onClick={() => onEditDocument(doc)}
                                            title="Modifica"
                                            aria-label={`Modifica ${doc.title}`}
                                            className="min-w-[42px] min-h-[42px] md:min-w-0 md:min-h-0 p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 rounded-lg flex items-center justify-center"
                                          >
                                            <Pencil className="w-4 h-4 md:w-3.5 md:h-3.5" />
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {matchedDocs.length > 0 && tpl.cadence !== 'mensile' && (
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <span>Copie archiviate</span>
                    {matchedDocs.length > 2 && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedHistory((prev) => ({
                            ...prev,
                            [tpl.id]: !prev[tpl.id],
                          }))
                        }
                        className="min-h-[36px] md:min-h-0 px-1 text-brand-700 dark:text-brand-300 hover:underline font-semibold"
                      >
                        {historyOpen ? 'Mostra meno' : `Vedi tutte (${matchedDocs.length})`}
                      </button>
                    )}
                  </div>

                  <div className="divide-y divide-slate-100 dark:divide-slate-800/80 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 overflow-hidden">
                    {visibleDocs.map((doc) => {
                      const localFile = doc.attachmentKey
                        ? vaultMeta[doc.attachmentKey]
                        : undefined;
                      const canOpen = Boolean(
                        (!readOnly && (localFile || doc.fileName || doc.attachmentKey)) ||
                          doc.cloudUrl
                      );
                      return (
                        <div
                          key={doc.id}
                          className="px-3 py-2.5 flex items-center justify-between gap-2 text-xs"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              canOpen ? onPreviewDocument(doc) : onEditDocument(doc)
                            }
                            className="min-w-0 flex-1 text-left hover:text-brand-700 dark:hover:text-brand-300 transition-colors"
                          >
                            <div className="text-[13px] md:text-xs font-semibold text-slate-800 dark:text-slate-100 truncate flex items-center gap-1.5">
                              <span className="truncate">{doc.title}</span>
                              {doc.encrypted || localFile?.encrypted ? (
                                <ShieldCheck
                                  aria-label="Protetto E2EE"
                                  className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
                                />
                              ) : (localFile || doc.attachmentKey) &&
                                unencryptedSensitiveDocIds?.has(doc.id) ? (
                                <Unlock
                                  aria-label="Non cifrato"
                                  className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0"
                                />
                              ) : null}
                            </div>
                            <div className="text-xs md:text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                              {[
                                doc.issueDate,
                                doc.expiryDate ? `Scad. ${doc.expiryDate}` : '',
                                doc.encrypted || localFile?.encrypted
                                  ? 'E2EE AES-256'
                                  : localFile || doc.attachmentKey
                                    ? unencryptedSensitiveDocIds?.has(doc.id)
                                      ? 'Non cifrato'
                                      : 'PDF/File'
                                    : doc.cloudUrl
                                      ? 'Link'
                                      : '',
                              ]
                                .filter(Boolean)
                                .join(' · ') || doc.provider}
                            </div>
                          </button>

                          <div className="flex items-center gap-0.5 shrink-0">
                            {canOpen && (
                              <button
                                type="button"
                                onClick={() => onPreviewDocument(doc)}
                                title="Visualizza"
                                aria-label={`Visualizza ${doc.title}`}
                                className="min-w-[42px] min-h-[42px] md:min-w-0 md:min-h-0 p-1.5 text-brand-600 dark:text-brand-400 hover:bg-brand-50 dark:hover:bg-brand-500/15 rounded-lg flex items-center justify-center"
                              >
                                <Eye className="w-4 h-4 md:w-3.5 md:h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onDownloadDocument(doc)}
                              title="Scarica"
                              aria-label={`Scarica ${doc.title}`}
                              className="min-w-[42px] min-h-[42px] md:min-w-0 md:min-h-0 p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 rounded-lg flex items-center justify-center"
                            >
                              <Download className="w-4 h-4 md:w-3.5 md:h-3.5" />
                            </button>
                            {!readOnly && (
                              <button
                                type="button"
                                onClick={() => onEditDocument(doc)}
                                title="Modifica"
                                aria-label={`Modifica ${doc.title}`}
                                className="min-w-[42px] min-h-[42px] md:min-w-0 md:min-h-0 p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 rounded-lg flex items-center justify-center"
                              >
                                <Pencil className="w-4 h-4 md:w-3.5 md:h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>

      {/* ==================== MODAL: PERSONALIZZA PORTALE & GUIDA ==================== */}
      {editingTemplate && !readOnly && (
        <SwipeableSheet
          asForm
          mobileBreakpoint="md"
          disabled={savingConfig}
          onSubmit={handleSaveCustomize}
          onDismiss={() => setEditingTemplate(null)}
          backdropClassName="fixed inset-0 z-[85] flex items-end md:items-center justify-center bg-slate-950/60 backdrop-blur-xs md:p-4 animate-sheet-backdrop-in"
          sheetClassName="w-full md:max-w-lg max-h-[min(92vh,100%)] flex flex-col bg-white dark:bg-slate-900 border-t md:border border-slate-200 dark:border-slate-800 rounded-t-3xl md:rounded-2xl shadow-2xl overflow-hidden animate-sheet-slide-up"
          ariaLabel={`Personalizza ${editingTemplate.title}`}
        >
          <div className="md:hidden pt-3 pb-1 flex justify-center shrink-0">
            <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
          </div>

          <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                Personalizza portale e guida
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {editingTemplate.title}
              </p>
            </div>
            <button
              type="button"
              aria-label="Chiudi"
              onClick={() => setEditingTemplate(null)}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-400 hover:text-slate-800 dark:hover:text-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-3.5 text-sm md:text-xs">
            {configError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300">
                {configError}
              </div>
            )}

            {!editingTemplate.isBuiltIn && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1 sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Titolo documento *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="w-full min-h-[44px] md:min-h-0 px-3.5 py-2 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-500"
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Frequenza
                  </label>
                  <select
                    value={editCadence}
                    onChange={(e) => setEditCadence(e.target.value as RecurringCadence)}
                    className="w-full min-h-[44px] md:min-h-0 px-3 py-2 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-brand-500"
                  >
                    <option value="annuale">Annuale</option>
                    <option value="mensile">Mensile</option>
                    <option value="richiesta">Su richiesta</option>
                  </select>
                </div>
              </div>
            )}

            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Ente / Banca / Azienda
              </label>
              <input
                type="text"
                maxLength={80}
                value={editProvider}
                onChange={(e) => setEditProvider(e.target.value)}
                placeholder="Es. Poste Italiane, Intesa Sanpaolo, Zucchetti..."
                className="w-full min-h-[44px] md:min-h-0 px-3.5 py-2 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Testo bottone principale
                </label>
                <input
                  type="text"
                  maxLength={60}
                  value={editPortalLabel}
                  onChange={(e) => setEditPortalLabel(e.target.value)}
                  placeholder="Es. Apri pagina ISEE Poste"
                  className="w-full min-h-[44px] md:min-h-0 px-3.5 py-2 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-500"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  URL diretto pagina portale
                </label>
                <input
                  type="url"
                  value={editPortalUrl}
                  onChange={(e) => setEditPortalUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full min-h-[44px] md:min-h-0 px-3.5 py-2 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-500"
                />
              </div>
            </div>

            {editingTemplate.isBuiltIn && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Secondo bottone (opzionale)
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={editSecondaryLabel}
                    onChange={(e) => setEditSecondaryLabel(e.target.value)}
                    placeholder="Es. Area Personale"
                    className="w-full min-h-[44px] md:min-h-0 px-3.5 py-2 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    URL secondo bottone
                  </label>
                  <input
                    type="url"
                    value={editSecondaryUrl}
                    onChange={(e) => setEditSecondaryUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full min-h-[44px] md:min-h-0 px-3.5 py-2 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-500"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Passaggi &ldquo;Dove cliccare&rdquo; (una riga per passaggio)
              </label>
              <textarea
                rows={4}
                maxLength={600}
                value={editStepsText}
                onChange={(e) => setEditStepsText(e.target.value)}
                placeholder={'1. Entra su Area Personale\n2. Vai su Richiesta ISEE → Richiedi online\n3. Scarica il PDF'}
                className="w-full px-3.5 py-2.5 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-500 leading-relaxed"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              {editingTemplate.isBuiltIn && editingTemplate.isCustomized ? (
                <button
                  type="button"
                  disabled={savingConfig}
                  onClick={() => void handleResetTemplateToDefault()}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Ripristina predefiniti</span>
                </button>
              ) : !editingTemplate.isBuiltIn ? (
                <button
                  type="button"
                  disabled={savingConfig}
                  onClick={() => void handleDeleteCustomTemplate()}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Elimina voce periodica</span>
                </button>
              ) : (
                <span />
              )}
            </div>
          </div>

          <div className="px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] md:pb-3.5 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setEditingTemplate(null)}
              className="min-h-[44px] md:min-h-0 px-4 py-2 text-sm md:text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
            >
              Annulla
            </button>
            <button
              type="submit"
              disabled={savingConfig}
              className="min-h-[44px] md:min-h-0 flex-1 md:flex-none px-5 py-2.5 md:py-2 text-sm md:text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 dark:text-slate-950 dark:bg-brand-400 dark:hover:bg-brand-300 rounded-xl disabled:opacity-60"
            >
              {savingConfig ? 'Salvataggio...' : 'Salva'}
            </button>
          </div>
        </SwipeableSheet>
      )}

      {/* ==================== MODAL: NUOVO DOCUMENTO PERIODICO PERSONALIZZATO ==================== */}
      {showNewCustomModal && !readOnly && (
        <SwipeableSheet
          asForm
          mobileBreakpoint="md"
          disabled={savingConfig}
          onSubmit={handleCreateCustomTemplate}
          onDismiss={() => setShowNewCustomModal(false)}
          backdropClassName="fixed inset-0 z-[85] flex items-end md:items-center justify-center bg-slate-950/60 backdrop-blur-xs md:p-4 animate-sheet-backdrop-in"
          sheetClassName="w-full md:max-w-lg max-h-[min(92vh,100%)] flex flex-col bg-white dark:bg-slate-900 border-t md:border border-slate-200 dark:border-slate-800 rounded-t-3xl md:rounded-2xl shadow-2xl overflow-hidden animate-sheet-slide-up"
          ariaLabel="Nuovo documento periodico"
        >
          <div className="md:hidden pt-3 pb-1 flex justify-center shrink-0">
            <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
          </div>

          <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                Nuovo documento periodico
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                Aggiungi banca, portale aziendale o certificato con link diretto
              </p>
            </div>
            <button
              type="button"
              aria-label="Chiudi"
              onClick={() => setShowNewCustomModal(false)}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-400 hover:text-slate-800 dark:hover:text-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-3.5 text-sm md:text-xs">
            {configError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300">
                {configError}
              </div>
            )}

            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Nome documento *
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Es. Giacenza Media Fineco / Estratto Conto INPS"
                className="w-full min-h-[44px] md:min-h-0 px-3.5 py-2 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Frequenza
                </label>
                <select
                  value={newCadence}
                  onChange={(e) => setNewCadence(e.target.value as RecurringCadence)}
                  className="w-full min-h-[44px] md:min-h-0 px-3 py-2 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-brand-500"
                >
                  <option value="annuale">Annuale</option>
                  <option value="mensile">Mensile</option>
                  <option value="richiesta">Su richiesta</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Categoria archivio
                </label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as HomeDocumentCategory)}
                  className="w-full min-h-[44px] md:min-h-0 px-3 py-2 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-brand-500"
                >
                  {DOCUMENT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Ente / Banca / Azienda
              </label>
              <input
                type="text"
                maxLength={80}
                value={newProvider}
                onChange={(e) => setNewProvider(e.target.value)}
                placeholder="Es. Fineco Bank, INPS, Azienda..."
                className="w-full min-h-[44px] md:min-h-0 px-3.5 py-2 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Testo bottone
                </label>
                <input
                  type="text"
                  maxLength={60}
                  value={newPortalLabel}
                  onChange={(e) => setNewPortalLabel(e.target.value)}
                  placeholder="Es. Apri Home Banking"
                  className="w-full min-h-[44px] md:min-h-0 px-3.5 py-2 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-500"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  URL pagina portale
                </label>
                <input
                  type="url"
                  value={newPortalUrl}
                  onChange={(e) => setNewPortalUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full min-h-[44px] md:min-h-0 px-3.5 py-2 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-500"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Promemoria &ldquo;Dove cliccare&rdquo; (una riga per passaggio)
              </label>
              <textarea
                rows={3}
                maxLength={600}
                value={newStepsText}
                onChange={(e) => setNewStepsText(e.target.value)}
                placeholder={'Menu Documenti → Certificazione ISEE\nScarica PDF e salva qui'}
                className="w-full px-3.5 py-2.5 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-500 leading-relaxed"
              />
            </div>
          </div>

          <div className="px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] md:pb-3.5 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowNewCustomModal(false)}
              className="min-h-[44px] md:min-h-0 px-4 py-2 text-sm md:text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
            >
              Annulla
            </button>
            <button
              type="submit"
              disabled={savingConfig || !newTitle.trim()}
              className="min-h-[44px] md:min-h-0 flex-1 md:flex-none px-5 py-2.5 md:py-2 text-sm md:text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 dark:text-slate-950 dark:bg-brand-400 dark:hover:bg-brand-300 rounded-xl disabled:opacity-60"
            >
              {savingConfig ? 'Salvataggio...' : 'Aggiungi'}
            </button>
          </div>
        </SwipeableSheet>
      )}
    </div>
  );
}
