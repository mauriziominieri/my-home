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
  CEDOLINO_HOLDER_OVERRIDE_KEYS,
  CedolinoHolder,
  CustomRecurringDocDefinition,
  extractMonthAndYearFromDoc,
  formatCedolinoHolderLabel,
  getCedolinoHolder,
  isCedolinoDocument,
  isCorruptedPayslipCompanyLabel,
  ITALIAN_MONTHS,
  ITALIAN_MONTHS_SHORT,
  RecurringCadence,
  RecurringDocOverride,
  RecurringDocumentsConfig,
  resolveCedolinoHolderConfigs,
  ResolvedCedolinoHolderConfig,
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
  onUploadForTemplate: (
    template: ResolvedRecurringTemplate,
    file: File | null,
    preferredHolder?: CedolinoHolder | null
  ) => void | Promise<void>;
  onPreviewDocument: (doc: HomeDocumentRecord) => void;
  onDownloadDocument: (doc: HomeDocumentRecord) => void;
  onEditDocument: (doc: HomeDocumentRecord) => void;
  unencryptedSensitiveDocIds?: Set<string>;
  embeddedInSection?: boolean;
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

interface CedolinoHolderDraft {
  provider: string;
  portalLabel: string;
  portalUrl: string;
  secondaryPortalLabel: string;
  secondaryPortalUrl: string;
  stepsText: string;
}

const DEFAULT_HOLDER_STEPS_TEXT = [
  'Imposta da "Personalizza" il link del portale HR o area dipendenti',
  'Vai su Documenti personali → Cedolini / Buste paga e scarica il PDF del mese',
  'Usa "Carica" qui sotto per cifrare e archiviare subito il PDF',
].join('\n');

function cedolinoConfigToDraft(cfg: ResolvedCedolinoHolderConfig): CedolinoHolderDraft {
  return {
    provider: cfg.provider !== 'Datore di Lavoro' ? cfg.provider : '',
    portalLabel:
      cfg.isCustomized || cfg.portalLabel !== 'Apri Portale Cedolini' ? cfg.portalLabel : '',
    portalUrl: cfg.portalUrl || '',
    secondaryPortalLabel: cfg.secondaryPortalLabel || '',
    secondaryPortalUrl: cfg.secondaryPortalUrl || '',
    stepsText: cfg.steps.join('\n'),
  };
}

function defaultCedolinoHolderDraft(): CedolinoHolderDraft {
  return {
    provider: '',
    portalLabel: '',
    portalUrl: '',
    secondaryPortalLabel: '',
    secondaryPortalUrl: '',
    stepsText: DEFAULT_HOLDER_STEPS_TEXT,
  };
}

function hasCustomCedolinoDraft(draft: CedolinoHolderDraft): boolean {
  const cleanProvider = draft.provider.trim();
  const cleanPortalLabel = draft.portalLabel.trim();
  const cleanPortalUrl = draft.portalUrl.trim();
  const cleanSecLabel = draft.secondaryPortalLabel.trim();
  const cleanSecUrl = draft.secondaryPortalUrl.trim();
  const cleanSteps = draft.stepsText.trim();
  return Boolean(
    (cleanProvider && cleanProvider !== 'Datore di Lavoro') ||
      (cleanPortalLabel && cleanPortalLabel !== 'Apri Portale Cedolini') ||
      cleanPortalUrl ||
      cleanSecLabel ||
      cleanSecUrl ||
      (cleanSteps && cleanSteps !== DEFAULT_HOLDER_STEPS_TEXT)
  );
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
  embeddedInSection = false,
}: RecurringDocumentsSectionProps) {
  const [cadenceFilter, setCadenceFilter] = useState<CadenceFilter>('all');
  const [cedolinoHolderFilter, setCedolinoHolderFilter] = useState<'all' | CedolinoHolder>('all');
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

  // Per-holder customization state for Cedolini (Maurizio & Roberta)
  const [editCedolinoHolder, setEditCedolinoHolder] = useState<CedolinoHolder>('maurizio');
  const [editCedolinoDrafts, setEditCedolinoDrafts] = useState<
    Record<CedolinoHolder, CedolinoHolderDraft>
  >(() => ({
    maurizio: defaultCedolinoHolderDraft(),
    roberta: defaultCedolinoHolderDraft(),
  }));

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
  const pendingUploadHolderRef = useRef<CedolinoHolder | null>(null);

  const templates = useMemo(
    () => resolveRecurringTemplates(config, false),
    [config]
  );

  const cedolinoHolderConfigs = useMemo(
    () => resolveCedolinoHolderConfigs(config),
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

  function openCustomizeModal(
    tpl: ResolvedRecurringTemplate,
    initialHolder: CedolinoHolder = 'maurizio'
  ) {
    setConfigError(null);
    setEditingTemplate(tpl);
    if (tpl.id === 'cedolino') {
      setEditCedolinoHolder(initialHolder);
      setEditCedolinoDrafts({
        maurizio: cedolinoConfigToDraft(cedolinoHolderConfigs.maurizio),
        roberta: cedolinoConfigToDraft(cedolinoHolderConfigs.roberta),
      });
      return;
    }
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

    if (editingTemplate.id === 'cedolino') {
      const holders: CedolinoHolder[] = ['maurizio', 'roberta'];
      const cleanedUrls: Partial<Record<CedolinoHolder, { main: string; secondary: string }>> = {};
      for (const h of holders) {
        const draft = editCedolinoDrafts[h];
        const holderLabel = formatCedolinoHolderLabel(h);
        const rawUrl = draft.portalUrl.trim();
        const cleanUrl = rawUrl ? sanitizePortalHttpUrl(rawUrl) : '';
        if (rawUrl && !cleanUrl) {
          setEditCedolinoHolder(h);
          setConfigError(
            `Inserisci un URL valido per il portale di ${holderLabel} (es. https://...).`
          );
          return;
        }
        const rawSecUrl = draft.secondaryPortalUrl.trim();
        const cleanSecUrl = rawSecUrl ? sanitizePortalHttpUrl(rawSecUrl) : '';
        if (rawSecUrl && !cleanSecUrl) {
          setEditCedolinoHolder(h);
          setConfigError(
            `Inserisci un URL valido per il secondo bottone di ${holderLabel} (es. https://...).`
          );
          return;
        }
        cleanedUrls[h] = { main: cleanUrl, secondary: cleanSecUrl };
      }

      setSavingConfig(true);
      setConfigError(null);
      try {
        const nextOverrides: Record<string, RecurringDocOverride> = {
          ...(config.overrides || {}),
        };
        const legacyHidden = nextOverrides.cedolino?.hidden;
        delete nextOverrides.cedolino;
        if (typeof legacyHidden === 'boolean') {
          nextOverrides.cedolino = { hidden: legacyHidden };
        }

        for (const h of holders) {
          const overrideKey = CEDOLINO_HOLDER_OVERRIDE_KEYS[h];
          const draft = editCedolinoDrafts[h];
          const urls = cleanedUrls[h]!;
          if (hasCustomCedolinoDraft(draft) || urls.main || urls.secondary) {
            nextOverrides[overrideKey] = {
              provider: draft.provider.trim() || undefined,
              portalLabel: draft.portalLabel.trim() || undefined,
              portalUrl: urls.main,
              secondaryPortalLabel: draft.secondaryPortalLabel.trim() || undefined,
              secondaryPortalUrl: urls.secondary,
              stepsText: draft.stepsText.trim(),
            };
          } else {
            delete nextOverrides[overrideKey];
          }
        }

        await onSaveConfig({
          overrides: nextOverrides,
          customTypes: config.customTypes || [],
        });
        setEditingTemplate(null);
      } catch (err) {
        setConfigError(
          err instanceof Error ? err.message : 'Errore nel salvataggio della configurazione.'
        );
      } finally {
        setSavingConfig(false);
      }
      return;
    }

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
      if (editingTemplate.id === 'cedolino') {
        delete nextOverrides[CEDOLINO_HOLDER_OVERRIDE_KEYS[editCedolinoHolder]];
        if (editCedolinoHolder === 'maurizio' && nextOverrides.cedolino) {
          const legacyHidden = nextOverrides.cedolino.hidden;
          delete nextOverrides.cedolino;
          if (typeof legacyHidden === 'boolean') {
            nextOverrides.cedolino = { hidden: legacyHidden };
          }
        }
        await onSaveConfig({
          overrides: nextOverrides,
          customTypes: config.customTypes || [],
        });
        setEditCedolinoDrafts((prev) => ({
          ...prev,
          [editCedolinoHolder]: defaultCedolinoHolderDraft(),
        }));
        return;
      }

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

  function triggerQuickUpload(
    tpl: ResolvedRecurringTemplate,
    preferredHolder: CedolinoHolder | null = null
  ) {
    pendingUploadTemplateRef.current = tpl;
    pendingUploadHolderRef.current = preferredHolder;
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.multiple = tpl.id === 'cedolino';
      fileInputRef.current.click();
    } else {
      void onUploadForTemplate(tpl, null, preferredHolder);
    }
  }

  return (
    <div id="documents-domain-section-periodici">
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.txt,.csv,.json"
        onChange={async (e) => {
          const files = Array.from(e.target.files || []);
          const tpl = pendingUploadTemplateRef.current;
          const holder = pendingUploadHolderRef.current;
          pendingUploadTemplateRef.current = null;
          pendingUploadHolderRef.current = null;
          if (fileInputRef.current) fileInputRef.current.value = '';
          if (tpl && files.length > 0) {
            for (const f of files) {
              await onUploadForTemplate(tpl, f, holder);
            }
          }
        }}
        className="hidden"
      />

      {/* Compact Control & Summary Strip */}
      <div
        className={`${
          embeddedInSection ? 'px-3.5 py-2.5' : 'px-4 sm:px-5 py-3'
        } bg-slate-50/75 dark:bg-spesa-canvas/65 border-b border-slate-200/80 dark:border-spesa-border flex flex-wrap items-center justify-between gap-3`}
      >
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 dark:text-stone-300 tabular-nums">
          <span>
            <strong className="font-semibold text-emerald-700 dark:text-emerald-400">
              {stats.upToDate}/{stats.trackedCount}
            </strong>{' '}
            aggiornati
          </span>
          {stats.dueOrMissing > 0 && (
            <>
              <span aria-hidden="true" className="text-slate-300 dark:text-stone-700">
                ·
              </span>
              <span className="font-medium text-amber-700 dark:text-amber-400">
                {stats.dueOrMissing} da produrre
              </span>
            </>
          )}
          <span aria-hidden="true" className="text-slate-300 dark:text-stone-700">
            ·
          </span>
          <span className="text-slate-500 dark:text-stone-400">
            {stats.totalArchived} {stats.totalArchived === 1 ? 'copia salvata' : 'copie salvate'}
          </span>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-spesa-subtle/75 border border-slate-200/70 dark:border-spesa-border overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden min-w-0">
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
                className={`min-h-[36px] md:min-h-0 px-3 md:px-2.5 py-1.5 md:py-1 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 ${
                  cadenceFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-2xs dark:bg-spesa-card dark:text-stone-100'
                    : 'text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-stone-100'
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
              className="min-h-[40px] md:min-h-0 inline-flex items-center gap-1.5 px-3.5 md:px-3 py-2 md:py-1.5 text-xs font-semibold rounded-xl bg-slate-900 hover:bg-slate-800 text-white dark:bg-stone-100 dark:hover:bg-stone-200 dark:text-stone-950 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nuovo</span>
            </button>
          )}
        </div>
      </div>

      {/* Cards Grid / Embedded Flat Rows */}
      <div
        className={
          embeddedInSection
            ? 'divide-y divide-slate-200/80 dark:divide-spesa-border bg-transparent grid grid-cols-1'
            : 'p-2.5 sm:p-4 lg:p-5 bg-slate-50/40 dark:bg-spesa-canvas/35 grid grid-cols-1 lg:grid-cols-2 grid-flow-row-dense gap-3.5 sm:gap-4'
        }
      >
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

          const cedolinoHolderSplit =
            tpl.id === 'cedolino'
              ? (() => {
                  const maurizio: HomeDocumentRecord[] = [];
                  const roberta: HomeDocumentRecord[] = [];
                  const unassigned: HomeDocumentRecord[] = [];
                  for (const doc of matchedDocs) {
                    const holder = getCedolinoHolder(doc);
                    if (holder === 'maurizio') maurizio.push(doc);
                    else if (holder === 'roberta') roberta.push(doc);
                    else unassigned.push(doc);
                  }
                  const formatLatest = (list: HomeDocumentRecord[]) => {
                    const top = list[0];
                    if (!top) return null;
                    const { year, month } = extractMonthAndYearFromDoc(top);
                    return year && month
                      ? `${ITALIAN_MONTHS_SHORT[month - 1]} ${year}`
                      : top.issueDate || (year ? String(year) : 'salvato');
                  };
                  return {
                    maurizio,
                    roberta,
                    unassigned,
                    maurizioLatest: formatLatest(maurizio),
                    robertaLatest: formatLatest(roberta),
                  };
                })()
              : null;

          const isCedolinoCard = tpl.id === 'cedolino';
          const showRecommendedWindow =
            Boolean(tpl.recommendedWhen) &&
            tpl.recommendedWhen !== tpl.cadenceLabel &&
            !(tpl.cadence === 'mensile' && /^ogni\s+mese$/i.test(tpl.recommendedWhen.trim()));

          const cedolinoProviderSummary = (() => {
            if (!isCedolinoCard) return tpl.provider;
            const parts: string[] = [];
            if (
              cedolinoHolderConfigs.maurizio.provider &&
              cedolinoHolderConfigs.maurizio.provider !== 'Datore di Lavoro'
            ) {
              parts.push(`Maurizio: ${cedolinoHolderConfigs.maurizio.provider}`);
            }
            if (
              cedolinoHolderConfigs.roberta.provider &&
              cedolinoHolderConfigs.roberta.provider !== 'Datore di Lavoro'
            ) {
              parts.push(`Roberta: ${cedolinoHolderConfigs.roberta.provider}`);
            }
            return parts.length > 0 ? parts.join(' · ') : 'Maurizio & Roberta';
          })();

          return (
            <article
              key={tpl.id}
              className={
                embeddedInSection
                  ? 'bg-transparent px-3.5 py-4 flex flex-col gap-3.5'
                  : `bg-white dark:bg-spesa-card border border-slate-200/90 dark:border-spesa-border-strong rounded-2xl p-3.5 sm:p-5 flex flex-col gap-3.5 sm:gap-4 ${
                      isCedolinoCard ? 'lg:col-span-2' : ''
                    }`
              }
            >
              {/* Header: Icon + Title + Unboxed Metadata & Status */}
              <div className="flex items-start gap-3.5">
                <div
                  className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${iconColors.box}`}
                >
                  <Icon className={`w-5 h-5 ${iconColors.icon}`} />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <h3 className="text-[15.5px] sm:text-base font-semibold tracking-tight text-slate-900 dark:text-stone-100 leading-snug">
                      {tpl.title}
                    </h3>
                    <span className={`text-xs whitespace-nowrap tabular-nums ${statusClass}`}>
                      {statusLabel}
                    </span>
                  </div>

                  <p className="text-xs text-slate-500 dark:text-stone-400 mt-1 leading-relaxed">
                    {tpl.subtitle}
                  </p>

                  <div className="text-xs text-slate-500 dark:text-stone-400 mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums">
                    <span className="font-medium text-slate-700 dark:text-stone-200">
                      {cedolinoProviderSummary}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{tpl.cadenceLabel}</span>
                    {showRecommendedWindow && (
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
              {isCedolinoCard ? (
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() => triggerQuickUpload(tpl)}
                        className="w-full sm:w-auto min-h-[44px] md:min-h-[38px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl bg-brand-600 hover:bg-brand-700 text-white dark:bg-brand-400 dark:hover:bg-brand-300 dark:text-slate-950 shadow-2xs transition-all active:scale-[0.98] whitespace-nowrap shrink-0"
                      >
                        <Upload className="w-4 h-4 md:w-3.5 md:h-3.5 shrink-0" />
                        <span>Carica PDF cedolino</span>
                      </button>
                    )}

                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() => openCustomizeModal(tpl, 'maurizio')}
                        className="w-full sm:w-auto min-h-[42px] md:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-subtle hover:bg-slate-50 dark:hover:bg-spesa-subtle/80 text-slate-700 dark:text-stone-200 transition-colors whitespace-nowrap shrink-0"
                      >
                        <Pencil className="w-3.5 h-3.5 text-slate-500 dark:text-stone-400 shrink-0" />
                        <span>Personalizza Maurizio / Roberta</span>
                      </button>
                    )}
                  </div>

                  {matchedDocs.length === 0 && (
                    <span className="text-xs text-slate-500 dark:text-stone-400 leading-relaxed">
                      Mese, anno e intestatario vengono riconosciuti e cifrati E2EE in automatico.
                    </span>
                  )}
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-2.5">
                    {hasPrimaryUrl ? (
                      <a
                        href={tpl.portalUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="w-full sm:w-auto min-h-[44px] md:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-brand-600 hover:bg-brand-700 text-white dark:bg-brand-400 dark:hover:bg-brand-300 dark:text-slate-950 transition-colors whitespace-nowrap truncate"
                      >
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{tpl.portalLabel}</span>
                      </a>
                    ) : !readOnly ? (
                      <button
                        type="button"
                        onClick={() => openCustomizeModal(tpl)}
                        className="w-full sm:w-auto min-h-[44px] md:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-slate-900 hover:bg-slate-800 text-white dark:bg-stone-100 dark:hover:bg-stone-200 dark:text-stone-950 transition-colors whitespace-nowrap truncate"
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
                        className="flex-1 sm:flex-initial min-h-[42px] md:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 dark:bg-spesa-subtle dark:hover:bg-spesa-subtle/80 dark:text-stone-100 transition-colors whitespace-nowrap truncate"
                      >
                        <ExternalLink className="w-3.5 h-3.5 shrink-0 text-slate-500 dark:text-stone-400" />
                        <span className="truncate">{tpl.secondaryPortalLabel}</span>
                      </a>
                    )}

                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() => triggerQuickUpload(tpl)}
                        className="flex-1 sm:flex-initial min-h-[42px] md:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-subtle hover:bg-slate-50 dark:hover:bg-spesa-subtle/80 text-slate-800 dark:text-stone-100 transition-colors whitespace-nowrap truncate"
                      >
                        <Upload className="w-3.5 h-3.5 shrink-0 text-brand-600 dark:text-brand-400" />
                        <span>Carica PDF</span>
                      </button>
                    )}
                  </div>

                  {/* Utility Row: Dove cliccare toggle + Personalizza */}
                  <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-slate-100 dark:border-spesa-border">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedGuides((prev) => ({ ...prev, [tpl.id]: !prev[tpl.id] }))
                      }
                      aria-expanded={guideOpen}
                      className="min-h-[38px] md:min-h-0 inline-flex items-center gap-1.5 text-xs font-medium text-brand-700 dark:text-brand-300 hover:underline py-1"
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
                        className="min-h-[38px] md:min-h-0 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-stone-400 dark:hover:text-stone-100 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-spesa-subtle transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5 md:w-3 md:h-3" />
                        <span>Personalizza</span>
                      </button>
                    )}
                  </div>

                  {/* Expandable Step-by-Step Guide */}
                  {guideOpen && (
                    <ol
                      className={`rounded-xl px-3.5 py-2.5 space-y-1.5 text-xs text-slate-700 dark:text-stone-300 ${
                        embeddedInSection
                          ? 'bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/70 dark:border-spesa-border'
                          : 'bg-slate-50 dark:bg-spesa-canvas/70 border border-slate-200/80 dark:border-spesa-border'
                      }`}
                    >
                      {tpl.steps.map((step, idx) => (
                        <li
                          key={`${tpl.id}-step-${idx}`}
                          className="flex items-start gap-2 leading-relaxed"
                        >
                          <span className="font-mono text-[11px] font-bold text-brand-600 dark:text-brand-400 shrink-0 mt-0.5 tabular-nums">
                            {idx + 1}.
                          </span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                </>
              )}

              {/* Archived Documents Matched to This Template */}
              {(isCedolinoCard || matchedDocs.length > 0) && tpl.cadence === 'mensile' && (() => {
                const formatMonthlyPrimaryLabel = (
                  doc: HomeDocumentRecord,
                  month: number | null,
                  year: number | null,
                  specialTag: 'Tredicesima' | 'Quattordicesima' | null,
                  holderLabel: string,
                  holderContext?: CedolinoHolder | null,
                  stripYearInGroup = false
                ) => {
                  const isTred = specialTag === 'Tredicesima' || month === 13;
                  const isQuatt = specialTag === 'Quattordicesima' || month === 14;
                  const monthLabel =
                    month && month >= 1 && month <= 12 ? ITALIAN_MONTHS[month - 1] : null;
                  let cleaned = doc.title.trim();
                  if (holderContext && holderLabel) {
                    cleaned = cleaned
                      .replace(new RegExp(`\\s*[·\\-–]\\s*${holderLabel}\\s*$`, 'i'), '')
                      .trim();
                  }
                  if (isTred || isQuatt) {
                    const tagName = isTred ? 'Tredicesima' : 'Quattordicesima';
                    const genericSpecialMatch = cleaned.match(
                      new RegExp(
                        `^(?:cedolino|busta\\s*paga|prospetto\\s*paga)\\s+(?:${tagName}|${monthLabel || tagName})(?:\\s+${year ?? ''})?(?:\\s*\\(${tagName}\\))?(?:\\s*[·\\-–]\\s*(.+))?$`,
                        'i'
                      )
                    );
                    if (
                      genericSpecialMatch ||
                      /^(?:cedolino|busta\s*paga)$/i.test(cleaned) ||
                      (monthLabel &&
                        new RegExp(
                          `^(?:cedolino|busta\\s*paga)\\s+${monthLabel}(?:\\s+${year ?? ''})?$`,
                          'i'
                        ).test(cleaned))
                    ) {
                      const extra = genericSpecialMatch?.[1]?.trim();
                      const base = !stripYearInGroup && year ? `${tagName} ${year}` : tagName;
                      return extra && extra.toLowerCase() !== tagName.toLowerCase()
                        ? `${base} · ${extra}`
                        : base;
                    }
                  }
                  if (monthLabel) {
                    const genericMatch = cleaned.match(
                      new RegExp(
                        `^(?:cedolino|busta\\s*paga|prospetto\\s*paga)\\s+${monthLabel}(?:\\s+${year ?? ''})?(?:\\s*[·\\-–]\\s*(.+))?$`,
                        'i'
                      )
                    );
                    if (genericMatch) {
                      const extra = genericMatch[1]?.trim();
                      const base = !stripYearInGroup && year ? `${monthLabel} ${year}` : monthLabel;
                      return extra ? `${base} · ${extra}` : base;
                    }
                    if (/^(?:cedolino|busta\s*paga)$/i.test(cleaned)) {
                      return !stripYearInGroup && year ? `${monthLabel} ${year}` : monthLabel;
                    }
                  }
                  if (stripYearInGroup && year) {
                    cleaned = cleaned.replace(new RegExp(`\\s+${year}\\b`), '').trim();
                  }
                  return cleaned || (monthLabel ? `${monthLabel}${!stripYearInGroup && year ? ` ${year}` : ''}` : doc.title);
                };

                const renderMonthlyYearGroups = (
                  docsSubset: HomeDocumentRecord[],
                  scopeKey: string,
                  holderContext?: CedolinoHolder | null,
                  panelProvider?: string | null
                ) => {
                  const yearMap = new Map<
                    string,
                    {
                      label: string;
                      sortYear: number;
                      items: {
                        doc: HomeDocumentRecord;
                        month: number | null;
                        year: number | null;
                        specialTag: 'Tredicesima' | 'Quattordicesima' | null;
                      }[];
                    }
                  >();
                  for (const doc of docsSubset) {
                    const { year, month, specialTag } = extractMonthAndYearFromDoc(doc);
                    const yearKey = year ? String(year) : 'altro';
                    const entry = yearMap.get(yearKey) || {
                      label: year ? String(year) : 'Senza anno',
                      sortYear: year || 0,
                      items: [],
                    };
                    entry.items.push({ doc, month, year, specialTag });
                    yearMap.set(yearKey, entry);
                  }
                  const yearGroups = Array.from(yearMap.entries()).sort(
                    (a, b) => b[1].sortYear - a[1].sortYear
                  );

                  return (
                    <div className="space-y-2">
                      {yearGroups.map(([yearKey, group], yearIdx) => {
                        const stateKey = `${tpl.id}:${scopeKey}:${yearKey}`;
                        const isYearOpen = expandedMonthlyYears[stateKey] ?? yearIdx === 0;
                        const sortedItems = [...group.items].sort((a, b) => {
                          const weight = (it: typeof a) =>
                            it.month === 13 || it.specialTag === 'Tredicesima'
                              ? 12.5
                              : it.month === 14 || it.specialTag === 'Quattordicesima'
                                ? 6.5
                                : (it.month ?? 0);
                          const ma = weight(a);
                          const mb = weight(b);
                          if (ma !== mb) return mb - ma;
                          const sortDiff =
                            extractMonthAndYearFromDoc(b.doc).sortMs -
                            extractMonthAndYearFromDoc(a.doc).sortMs;
                          if (sortDiff !== 0) return sortDiff;
                          const getTs = (d: HomeDocumentRecord) =>
                            Number(
                              d.attachmentKey?.match(/^doc_(\d{10,})/)?.[1] ||
                                d.id?.match(/(\d{12,})/)?.[1] ||
                                0
                            );
                          const tsDiff = getTs(b.doc) - getTs(a.doc);
                          if (tsDiff !== 0) return tsDiff;
                          return b.doc.title.localeCompare(a.doc.title, 'it');
                        });

                        return (
                          <div
                            key={stateKey}
                            className={
                              embeddedInSection
                                ? 'space-y-1'
                                : 'rounded-xl border border-slate-200/75 dark:border-spesa-border bg-white dark:bg-spesa-card/85 overflow-hidden'
                            }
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
                              className={`w-full min-h-[40px] md:min-h-0 px-3 sm:px-3.5 py-2 flex items-center justify-between gap-2 text-xs font-semibold text-slate-800 dark:text-stone-100 transition-colors ${
                                embeddedInSection
                                  ? 'rounded-xl bg-slate-100/85 dark:bg-spesa-subtle/60 hover:bg-slate-200/70 dark:hover:bg-spesa-subtle'
                                  : 'hover:bg-slate-50/90 dark:hover:bg-spesa-subtle/50'
                              }`}
                            >
                              <span className="flex items-center gap-1.5 tabular-nums">
                                {isYearOpen ? (
                                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                ) : (
                                  <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                )}
                                <span>Anno {group.label}</span>
                              </span>
                              <span className="text-[11px] font-medium text-slate-500 dark:text-stone-400 tabular-nums">
                                {sortedItems.length} {sortedItems.length === 1 ? 'mese' : 'mesi'}
                              </span>
                            </button>

                            {isYearOpen && (
                              <div
                                className={`divide-y divide-slate-100 dark:divide-spesa-border ${
                                  embeddedInSection
                                    ? 'pt-0.5'
                                    : 'border-t border-slate-100 dark:border-spesa-border'
                                }`}
                              >
                                {sortedItems.map(({ doc, month, year, specialTag }) => {
                                  const localFile = doc.attachmentKey
                                    ? vaultMeta[doc.attachmentKey]
                                    : undefined;
                                  const canOpen = Boolean(
                                    (!readOnly &&
                                      (localFile || doc.fileName || doc.attachmentKey)) ||
                                      doc.cloudUrl
                                  );
                                  const isCedolino =
                                    tpl.id === 'cedolino' || isCedolinoDocument(doc);
                                  const isTredicesima =
                                    specialTag === 'Tredicesima' || month === 13;
                                  const isQuattordicesima =
                                    specialTag === 'Quattordicesima' || month === 14;
                                  const docHolder = isCedolino ? getCedolinoHolder(doc) : null;
                                  const holderLabel = formatCedolinoHolderLabel(docHolder);
                                  const shortMonthBadge = isTredicesima
                                    ? '13ª'
                                    : isQuattordicesima
                                      ? '14ª'
                                      : month && month >= 1 && month <= 12
                                        ? ITALIAN_MONTHS_SHORT[month - 1]
                                        : '--';
                                  const primaryLabel = formatMonthlyPrimaryLabel(
                                    doc,
                                    month,
                                    year,
                                    specialTag,
                                    holderLabel,
                                    holderContext,
                                    Boolean(year && yearKey !== 'altro')
                                  );
                                  const providerMeta =
                                    doc.provider &&
                                    doc.provider !== 'Casa' &&
                                    doc.provider !== 'Datore di Lavoro' &&
                                    (!panelProvider ||
                                      doc.provider.trim().toLowerCase() !==
                                        panelProvider.trim().toLowerCase())
                                      ? doc.provider
                                      : '';
                                  const securityLabel =
                                    doc.encrypted || localFile?.encrypted
                                      ? 'E2EE'
                                      : localFile || doc.attachmentKey
                                        ? unencryptedSensitiveDocIds?.has(doc.id)
                                          ? 'Non cifrato'
                                          : 'PDF'
                                        : doc.cloudUrl
                                          ? 'Link'
                                          : '';
                                  const subtitleParts = [
                                    isTredicesima
                                      ? '13ª mensilità'
                                      : isQuattordicesima
                                        ? '14ª mensilità'
                                        : '',
                                    !holderContext && holderLabel ? holderLabel : '',
                                    providerMeta,
                                    doc.issueDate || '',
                                    !isCedolino && doc.expiryDate
                                      ? `Scad. ${doc.expiryDate}`
                                      : '',
                                    securityLabel,
                                  ].filter(Boolean);

                                  return (
                                    <div
                                      key={doc.id}
                                      className={`${
                                        embeddedInSection ? 'px-0.5 py-2' : 'px-2.5 sm:px-3.5 py-2'
                                      } flex items-center justify-between gap-2 text-xs hover:bg-slate-50/75 dark:hover:bg-spesa-subtle/40 transition-colors`}
                                    >
                                      <button
                                        type="button"
                                        onClick={() =>
                                          canOpen
                                            ? onPreviewDocument(doc)
                                            : onEditDocument(doc)
                                        }
                                        className="min-w-0 flex-1 flex items-center gap-2.5 text-left group py-0.5"
                                      >
                                        <span
                                          className={`w-9 h-8 rounded-lg flex items-center justify-center text-[11px] font-bold shrink-0 tabular-nums ${
                                            isTredicesima || isQuattordicesima
                                              ? 'bg-amber-500/15 dark:bg-amber-400/15 text-amber-700 dark:text-amber-300 border border-amber-500/25'
                                              : 'bg-brand-500/10 dark:bg-brand-400/10 text-brand-700 dark:text-brand-300'
                                          }`}
                                        >
                                          {shortMonthBadge}
                                        </span>

                                        <div className="min-w-0 flex-1">
                                          <div className="text-[13px] md:text-xs font-semibold text-slate-900 dark:text-slate-100 group-hover:text-brand-700 dark:group-hover:text-brand-300 transition-colors flex items-center gap-1.5 min-w-0">
                                            <span className="truncate">{primaryLabel}</span>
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
                                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums mt-0.5">
                                            {subtitleParts.join(' · ')}
                                          </div>
                                        </div>
                                      </button>

                                      <div className="flex items-center gap-0.5 shrink-0">
                                        {canOpen && (
                                          <button
                                            type="button"
                                            onClick={() => onPreviewDocument(doc)}
                                            title="Visualizza"
                                            aria-label={`Visualizza ${primaryLabel}`}
                                            className="hidden sm:flex min-w-[32px] min-h-[32px] p-1.5 text-brand-600 dark:text-brand-400 hover:bg-brand-50 dark:hover:bg-brand-500/15 rounded-lg items-center justify-center transition-colors"
                                          >
                                            <Eye className="w-3.5 h-3.5" />
                                          </button>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() => onDownloadDocument(doc)}
                                          title="Scarica"
                                          aria-label={`Scarica ${primaryLabel}`}
                                          className="min-w-[36px] min-h-[36px] md:min-w-[32px] md:min-h-[32px] p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 rounded-lg flex items-center justify-center transition-colors"
                                        >
                                          <Download className="w-4 h-4 md:w-3.5 md:h-3.5" />
                                        </button>
                                        {!readOnly && (
                                          <button
                                            type="button"
                                            onClick={() => onEditDocument(doc)}
                                            title="Modifica"
                                            aria-label={`Modifica ${primaryLabel}`}
                                            className="min-w-[36px] min-h-[36px] md:min-w-[32px] md:min-h-[32px] p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 rounded-lg flex items-center justify-center transition-colors"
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
                  );
                };

                if (tpl.id === 'cedolino' && cedolinoHolderSplit) {
                  const holderBlocks: Array<{
                    key: 'maurizio' | 'roberta' | 'unassigned';
                    holder: CedolinoHolder | null;
                    initials: string;
                    label: string;
                    monogramClass: string;
                    latest: string | null;
                    docs: HomeDocumentRecord[];
                  }> = [
                    {
                      key: 'maurizio',
                      holder: 'maurizio',
                      initials: 'M',
                      label: 'Maurizio',
                      monogramClass:
                        'bg-sky-500/12 text-sky-700 dark:bg-sky-400/15 dark:text-sky-300',
                      latest: cedolinoHolderSplit.maurizioLatest,
                      docs: cedolinoHolderSplit.maurizio,
                    },
                    {
                      key: 'roberta',
                      holder: 'roberta',
                      initials: 'R',
                      label: 'Roberta',
                      monogramClass:
                        'bg-violet-500/12 text-violet-700 dark:bg-violet-400/15 dark:text-violet-300',
                      latest: cedolinoHolderSplit.robertaLatest,
                      docs: cedolinoHolderSplit.roberta,
                    },
                  ];

                  if (cedolinoHolderSplit.unassigned.length > 0) {
                    holderBlocks.push({
                      key: 'unassigned',
                      holder: null,
                      initials: '?',
                      label: 'Da assegnare',
                      monogramClass:
                        'bg-amber-500/12 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300',
                      latest: null,
                      docs: cedolinoHolderSplit.unassigned,
                    });
                  }

                  const visibleBlocks =
                    cedolinoHolderFilter === 'all'
                      ? holderBlocks.filter(
                          (b) =>
                            b.docs.length > 0 ||
                            b.key === 'maurizio' ||
                            b.key === 'roberta'
                        )
                      : holderBlocks.filter((b) => b.key === cedolinoHolderFilter);

                  return (
                    <div className="pt-3 border-t border-slate-100 dark:border-spesa-border space-y-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="inline-flex max-w-full items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-spesa-subtle/75 border border-slate-200/70 dark:border-spesa-border overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                          {(
                            [
                              {
                                id: 'all' as const,
                                label: `Tutti (${matchedDocs.length})`,
                              },
                              {
                                id: 'maurizio' as const,
                                label: `Maurizio (${cedolinoHolderSplit.maurizio.length})`,
                              },
                              {
                                id: 'roberta' as const,
                                label: `Roberta (${cedolinoHolderSplit.roberta.length})`,
                              },
                            ] as const
                          ).map((tab) => (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => setCedolinoHolderFilter(tab.id)}
                              className={`min-h-[36px] md:min-h-[30px] px-3 py-1 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 tabular-nums ${
                                cedolinoHolderFilter === tab.id
                                  ? 'bg-white text-slate-900 shadow-2xs dark:bg-spesa-card dark:text-stone-100'
                                  : 'text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-stone-100'
                              }`}
                            >
                              {tab.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div
                        className={`grid grid-cols-1 ${
                          cedolinoHolderFilter === 'all' && visibleBlocks.length >= 2
                            ? 'lg:grid-cols-2'
                            : ''
                        } gap-3.5`}
                      >
                        {visibleBlocks.map((block) => {
                          const holderCfg = block.holder
                            ? cedolinoHolderConfigs[block.holder]
                            : null;
                          const holderProvider =
                            holderCfg &&
                            holderCfg.provider &&
                            holderCfg.provider !== 'Datore di Lavoro'
                              ? holderCfg.provider
                              : null;
                          const holderGuideKey = `cedolino_${block.key}`;
                          const holderGuideOpen = Boolean(expandedGuides[holderGuideKey]);
                          const hasHolderPrimary = Boolean(holderCfg?.portalUrl);
                          const hasHolderSecondary = Boolean(
                            holderCfg?.secondaryPortalUrl && holderCfg?.secondaryPortalLabel
                          );

                          return (
                            <div
                              key={block.key}
                              className={
                                embeddedInSection
                                  ? 'pt-3.5 border-t border-slate-200/75 dark:border-spesa-border first:pt-0 first:border-t-0 space-y-2.5'
                                  : `rounded-xl bg-slate-50/80 dark:bg-spesa-canvas/55 border border-slate-200/75 dark:border-spesa-border p-3 sm:p-4 space-y-2.5 sm:space-y-3 ${
                                      block.key === 'unassigned' && cedolinoHolderFilter === 'all'
                                        ? 'lg:col-span-2'
                                        : ''
                                    }`
                              }
                            >
                              <div className="flex items-center justify-between gap-2.5">
                                <div className="min-w-0 flex items-center gap-2.5 flex-1">
                                  <div
                                    aria-hidden="true"
                                    className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold shrink-0 ${block.monogramClass}`}
                                  >
                                    {block.initials}
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-baseline gap-1.5 min-w-0">
                                      <span className="text-sm font-semibold text-slate-900 dark:text-stone-100 leading-tight truncate">
                                        {block.label}
                                      </span>
                                      {holderProvider && (
                                        <span className="text-xs font-medium text-slate-500 dark:text-stone-400 truncate">
                                          · {holderProvider}
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-xs text-slate-500 dark:text-stone-400 tabular-nums mt-0.5 truncate">
                                      {block.docs.length}{' '}
                                      {block.docs.length === 1 ? 'cedolino' : 'cedolini'}
                                      {block.latest ? ` · Ultimo: ${block.latest}` : ''}
                                    </div>
                                  </div>
                                </div>

                                {!readOnly && block.holder && (
                                  <button
                                    type="button"
                                    onClick={() => triggerQuickUpload(tpl, block.holder)}
                                    className="min-h-[36px] md:min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-white dark:bg-spesa-subtle border border-slate-200 dark:border-spesa-border-strong hover:border-brand-400 dark:hover:border-brand-500 text-slate-700 dark:text-stone-200 shadow-2xs transition-colors whitespace-nowrap shrink-0"
                                  >
                                    <Upload className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400 shrink-0" />
                                    <span>Carica</span>
                                  </button>
                                )}
                              </div>

                              {/* Per-holder Portal Buttons & Utility Row */}
                              {holderCfg && (
                                <div className="space-y-2">
                                  {(hasHolderPrimary || hasHolderSecondary) && (
                                    <div
                                      className={`grid ${
                                        hasHolderPrimary && hasHolderSecondary
                                          ? 'grid-cols-2'
                                          : 'grid-cols-1'
                                      } gap-2`}
                                    >
                                      {hasHolderPrimary && (
                                        <a
                                          href={holderCfg.portalUrl}
                                          target="_blank"
                                          rel="noreferrer"
                                          className="min-h-[38px] md:min-h-[34px] inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-white dark:bg-spesa-subtle border border-slate-200 dark:border-spesa-border-strong hover:border-brand-400 dark:hover:border-brand-500 text-slate-800 dark:text-stone-100 transition-colors min-w-0"
                                        >
                                          <ExternalLink className="w-3.5 h-3.5 shrink-0 text-brand-600 dark:text-brand-400" />
                                          <span className="truncate">{holderCfg.portalLabel}</span>
                                        </a>
                                      )}

                                      {hasHolderSecondary && (
                                        <a
                                          href={holderCfg.secondaryPortalUrl}
                                          target="_blank"
                                          rel="noreferrer"
                                          className="min-h-[38px] md:min-h-[34px] inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-slate-200/75 hover:bg-slate-200 text-slate-700 dark:bg-spesa-subtle dark:hover:bg-spesa-subtle/80 dark:text-stone-200 transition-colors min-w-0"
                                        >
                                          <ExternalLink className="w-3.5 h-3.5 shrink-0 text-slate-500 dark:text-stone-400" />
                                          <span className="truncate">
                                            {holderCfg.secondaryPortalLabel}
                                          </span>
                                        </a>
                                      )}
                                    </div>
                                  )}

                                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200/70 dark:border-spesa-border">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setExpandedGuides((prev) => ({
                                          ...prev,
                                          [holderGuideKey]: !prev[holderGuideKey],
                                        }))
                                      }
                                      aria-expanded={holderGuideOpen}
                                      className="min-h-[34px] md:min-h-0 inline-flex items-center gap-1.5 text-xs font-medium text-brand-700 dark:text-brand-300 hover:underline py-1"
                                    >
                                      <HelpCircle className="w-3.5 h-3.5 shrink-0" />
                                      <span>Dove cliccare</span>
                                      {holderGuideOpen ? (
                                        <ChevronDown className="w-3.5 h-3.5" />
                                      ) : (
                                        <ChevronRight className="w-3.5 h-3.5" />
                                      )}
                                    </button>

                                    {!readOnly && block.holder && (
                                      <button
                                        type="button"
                                        onClick={() => openCustomizeModal(tpl, block.holder!)}
                                        className="min-h-[34px] md:min-h-0 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-stone-400 dark:hover:text-stone-100 px-2 py-1 rounded-lg hover:bg-slate-200/60 dark:hover:bg-spesa-subtle transition-colors"
                                      >
                                        <Pencil className="w-3 h-3 shrink-0" />
                                        <span>
                                          {hasHolderPrimary || hasHolderSecondary
                                            ? 'Personalizza'
                                            : 'Imposta portale'}
                                        </span>
                                      </button>
                                    )}
                                  </div>

                                  {holderGuideOpen && (
                                    <ol
                                      className={`rounded-xl px-3 py-2.5 space-y-1.5 text-xs text-slate-700 dark:text-stone-300 ${
                                        embeddedInSection
                                          ? 'bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/70 dark:border-spesa-border'
                                          : 'bg-white dark:bg-spesa-card border border-slate-200/80 dark:border-spesa-border'
                                      }`}
                                    >
                                      {holderCfg.steps.map((step, idx) => (
                                        <li
                                          key={`${holderGuideKey}-step-${idx}`}
                                          className="flex items-start gap-2 leading-relaxed"
                                        >
                                          <span className="font-mono text-[11px] font-bold text-brand-600 dark:text-brand-400 shrink-0 mt-0.5 tabular-nums">
                                            {idx + 1}.
                                          </span>
                                          <span>{step}</span>
                                        </li>
                                      ))}
                                    </ol>
                                  )}
                                </div>
                              )}

                              {block.docs.length === 0 ? (
                                <div
                                  className={`rounded-xl px-4 py-4 text-center space-y-2 ${
                                    embeddedInSection
                                      ? 'bg-slate-50/90 dark:bg-spesa-canvas/55 border border-slate-200/70 dark:border-spesa-border'
                                      : 'border border-dashed border-slate-200 dark:border-spesa-border bg-white/60 dark:bg-spesa-card/45 py-5'
                                  }`}
                                >
                                  <p className="text-xs text-slate-500 dark:text-slate-400">
                                    Nessun cedolino salvato per {block.label}.
                                  </p>
                                  {!readOnly && block.holder && (
                                    <button
                                      type="button"
                                      onClick={() => triggerQuickUpload(tpl, block.holder)}
                                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 dark:text-brand-300 hover:underline"
                                    >
                                      <Upload className="w-3.5 h-3.5" />
                                      <span>Carica il primo di {block.label}</span>
                                    </button>
                                  )}
                                </div>
                              ) : (
                                renderMonthlyYearGroups(
                                  block.docs,
                                  block.key,
                                  block.holder,
                                  holderProvider
                                )
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                }

                return (
                  <div className="pt-2.5 border-t border-slate-100 dark:border-spesa-border space-y-2">
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-stone-400">
                      <span>Archivio per anno e mese</span>
                      <span className="tabular-nums font-normal">
                        {matchedDocs.length} mensilità
                      </span>
                    </div>
                    {renderMonthlyYearGroups(matchedDocs, 'all')}
                  </div>
                );
              })()}

              {matchedDocs.length > 0 && tpl.cadence !== 'mensile' && (
                <div className="pt-2 border-t border-slate-100 dark:border-spesa-border space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-stone-400">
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

                  <div
                    className={
                      embeddedInSection
                        ? 'divide-y divide-slate-100 dark:divide-spesa-border border-t border-slate-100 dark:border-spesa-border'
                        : 'divide-y divide-slate-100 dark:divide-spesa-border rounded-xl border border-slate-200/80 dark:border-spesa-border bg-slate-50/60 dark:bg-spesa-canvas/55 overflow-hidden'
                    }
                  >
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
                          className={`${
                            embeddedInSection ? 'px-0.5 py-2.5' : 'px-3 py-2.5'
                          } flex items-center justify-between gap-2 text-xs`}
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
                              {(() => {
                                const docHolder = isCedolinoDocument(doc) ? getCedolinoHolder(doc) : null;
                                const cfgProv = docHolder ? cedolinoHolderConfigs[docHolder]?.provider : undefined;
                                const rawProv = (doc.provider || '').trim();
                                const resolvedDocProv =
                                  docHolder && isCorruptedPayslipCompanyLabel(rawProv)
                                    ? cfgProv && cfgProv !== 'Datore di Lavoro'
                                      ? cfgProv
                                      : ''
                                    : rawProv &&
                                        !/^(?:casa|archivio\s*casa|datore\s*di\s*lavoro(?:\s*\/\s*ad?e)?)$/i.test(
                                          rawProv
                                        )
                                      ? rawProv
                                      : '';
                                return (
                                  [
                                    resolvedDocProv,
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
                                    .join(' · ') ||
                                  resolvedDocProv ||
                                  doc.category
                                );
                              })()}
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
          backdropClassName="fixed inset-0 z-[85] flex items-end md:items-center justify-center bg-stone-950/60 backdrop-blur-xs md:p-4 animate-sheet-backdrop-in"
          sheetClassName="w-full md:max-w-lg max-h-[min(92vh,100%)] flex flex-col bg-white dark:bg-spesa-card border-t md:border border-slate-200 dark:border-spesa-border-strong rounded-t-3xl md:rounded-2xl shadow-2xl overflow-hidden animate-sheet-slide-up"
          ariaLabel={`Personalizza ${editingTemplate.title}`}
        >
          <div className="md:hidden pt-3 pb-1 flex justify-center shrink-0">
            <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-spesa-strong" />
          </div>

          <div className="px-5 py-3.5 border-b border-slate-100 dark:border-spesa-border flex items-center justify-between gap-3 shrink-0">
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-stone-100 truncate">
                Personalizza portale e guida
              </h2>
              <p className="text-xs text-slate-500 dark:text-stone-400 truncate mt-0.5">
                {editingTemplate.title}
              </p>
            </div>
            <button
              type="button"
              aria-label="Chiudi"
              onClick={() => setEditingTemplate(null)}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-400 hover:text-slate-800 dark:hover:text-stone-100"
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

            {editingTemplate.id === 'cedolino' ? (
              (() => {
                const activeDraft = editCedolinoDrafts[editCedolinoHolder];
                const activeHolderLabel = formatCedolinoHolderLabel(editCedolinoHolder);
                const updateActiveDraft = (patch: Partial<CedolinoHolderDraft>) => {
                  setEditCedolinoDrafts((prev) => ({
                    ...prev,
                    [editCedolinoHolder]: {
                      ...prev[editCedolinoHolder],
                      ...patch,
                    },
                  }));
                };
                const canResetHolder =
                  cedolinoHolderConfigs[editCedolinoHolder].isCustomized ||
                  hasCustomCedolinoDraft(activeDraft);

                return (
                  <>
                    {/* Maurizio / Roberta switcher preserving edits in both tabs */}
                    <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-spesa-subtle/80 border border-slate-200/70 dark:border-spesa-border">
                      {(
                        [
                          {
                            id: 'maurizio' as const,
                            label: 'Maurizio',
                            initials: 'M',
                            accentClass:
                              'bg-sky-500/15 text-sky-700 dark:bg-sky-400/20 dark:text-sky-300',
                          },
                          {
                            id: 'roberta' as const,
                            label: 'Roberta',
                            initials: 'R',
                            accentClass:
                              'bg-violet-500/15 text-violet-700 dark:bg-violet-400/20 dark:text-violet-300',
                          },
                        ] as const
                      ).map((person) => {
                        const isSelected = editCedolinoHolder === person.id;
                        const personDraftCompany = editCedolinoDrafts[person.id].provider.trim();
                        return (
                          <button
                            key={person.id}
                            type="button"
                            onClick={() => setEditCedolinoHolder(person.id)}
                            className={`min-h-[44px] md:min-h-[38px] px-3 py-1.5 rounded-lg flex items-center gap-2.5 text-left transition-all ${
                              isSelected
                                ? 'bg-white dark:bg-spesa-card text-slate-900 dark:text-stone-50 shadow-2xs'
                                : 'text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-stone-100'
                            }`}
                          >
                            <span
                              className={`w-6 h-6 rounded-lg flex items-center justify-center text-[11px] font-bold shrink-0 ${person.accentClass}`}
                            >
                              {person.initials}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-semibold leading-tight truncate">
                                {person.label}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-stone-400 leading-tight truncate">
                                {personDraftCompany || 'Da configurare'}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-slate-600 dark:text-stone-400">
                        Azienda / Ente ({activeHolderLabel})
                      </label>
                      <input
                        type="text"
                        maxLength={80}
                        value={activeDraft.provider}
                        onChange={(e) => updateActiveDraft({ provider: e.target.value })}
                        placeholder={
                          editCedolinoHolder === 'maurizio'
                            ? 'Es. Azienda di Maurizio, Zucchetti...'
                            : 'Es. Azienda di Roberta, NoiPA, Comune...'
                        }
                        className="w-full min-h-[44px] md:min-h-0 px-3.5 py-2 text-base md:text-xs bg-slate-50 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 focus:outline-none focus:border-brand-500"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="block text-xs font-medium text-slate-600 dark:text-stone-400">
                          Testo bottone principale
                        </label>
                        <input
                          type="text"
                          maxLength={60}
                          value={activeDraft.portalLabel}
                          onChange={(e) => updateActiveDraft({ portalLabel: e.target.value })}
                          placeholder="Es. Apri Portale Cedolini"
                          className="w-full min-h-[44px] md:min-h-0 px-3.5 py-2 text-base md:text-xs bg-slate-50 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 focus:outline-none focus:border-brand-500"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-medium text-slate-600 dark:text-stone-400">
                          URL diretto pagina portale
                        </label>
                        <input
                          type="url"
                          value={activeDraft.portalUrl}
                          onChange={(e) => updateActiveDraft({ portalUrl: e.target.value })}
                          placeholder="https://..."
                          className="w-full min-h-[44px] md:min-h-0 px-3.5 py-2 text-base md:text-xs bg-slate-50 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 focus:outline-none focus:border-brand-500"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="block text-xs font-medium text-slate-600 dark:text-stone-400">
                          Secondo bottone (opzionale)
                        </label>
                        <input
                          type="text"
                          maxLength={60}
                          value={activeDraft.secondaryPortalLabel}
                          onChange={(e) =>
                            updateActiveDraft({ secondaryPortalLabel: e.target.value })
                          }
                          placeholder="Es. NoiPA / Portale Presenze"
                          className="w-full min-h-[44px] md:min-h-0 px-3.5 py-2 text-base md:text-xs bg-slate-50 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 focus:outline-none focus:border-brand-500"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-medium text-slate-600 dark:text-stone-400">
                          URL secondo bottone
                        </label>
                        <input
                          type="url"
                          value={activeDraft.secondaryPortalUrl}
                          onChange={(e) =>
                            updateActiveDraft({ secondaryPortalUrl: e.target.value })
                          }
                          placeholder="https://..."
                          className="w-full min-h-[44px] md:min-h-0 px-3.5 py-2 text-base md:text-xs bg-slate-50 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 focus:outline-none focus:border-brand-500"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-slate-600 dark:text-stone-400">
                        Passaggi &ldquo;Dove cliccare&rdquo; — {activeHolderLabel} (una riga per
                        passaggio)
                      </label>
                      <textarea
                        rows={4}
                        maxLength={600}
                        value={activeDraft.stepsText}
                        onChange={(e) => updateActiveDraft({ stepsText: e.target.value })}
                        placeholder={'1. Accedi al portale HR\n2. Vai su Documenti → Cedolini\n3. Scarica il PDF e caricalo qui'}
                        className="w-full px-3.5 py-2.5 text-base md:text-xs bg-slate-50 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 focus:outline-none focus:border-brand-500 leading-relaxed"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      {canResetHolder ? (
                        <button
                          type="button"
                          disabled={savingConfig}
                          onClick={() => void handleResetTemplateToDefault()}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-stone-400 dark:hover:text-stone-100"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Ripristina predefiniti ({activeHolderLabel})</span>
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-500 dark:text-stone-400">
                          Puoi configurare sia Maurizio sia Roberta prima di premere Salva.
                        </span>
                      )}
                    </div>
                  </>
                );
              })()
            ) : (
              <>
                {!editingTemplate.isBuiltIn && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1 sm:col-span-2">
                      <label className="block text-xs font-medium text-slate-600 dark:text-stone-400">
                        Titolo documento *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={80}
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="w-full min-h-[44px] md:min-h-0 px-3.5 py-2 text-base md:text-xs bg-slate-50 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 focus:outline-none focus:border-brand-500"
                      />
                    </div>
                    <div className="space-y-1 sm:col-span-2">
                      <label className="block text-xs font-medium text-slate-600 dark:text-stone-400">
                        Frequenza
                      </label>
                      <select
                        value={editCadence}
                        onChange={(e) => setEditCadence(e.target.value as RecurringCadence)}
                        className="w-full min-h-[44px] md:min-h-0 px-3 py-2 text-base md:text-xs bg-slate-50 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-brand-500"
                      >
                        <option value="annuale">Annuale</option>
                        <option value="mensile">Mensile</option>
                        <option value="richiesta">Su richiesta</option>
                      </select>
                    </div>
                  </div>
                )}

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-600 dark:text-stone-400">
                    Ente / Banca / Azienda
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={editProvider}
                    onChange={(e) => setEditProvider(e.target.value)}
                    placeholder="Es. Poste Italiane, Intesa Sanpaolo, Zucchetti..."
                    className="w-full min-h-[44px] md:min-h-0 px-3.5 py-2 text-base md:text-xs bg-slate-50 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 focus:outline-none focus:border-brand-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-slate-600 dark:text-stone-400">
                      Testo bottone principale
                    </label>
                    <input
                      type="text"
                      maxLength={60}
                      value={editPortalLabel}
                      onChange={(e) => setEditPortalLabel(e.target.value)}
                      placeholder="Es. Apri pagina ISEE Poste"
                      className="w-full min-h-[44px] md:min-h-0 px-3.5 py-2 text-base md:text-xs bg-slate-50 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 focus:outline-none focus:border-brand-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-slate-600 dark:text-stone-400">
                      URL diretto pagina portale
                    </label>
                    <input
                      type="url"
                      value={editPortalUrl}
                      onChange={(e) => setEditPortalUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full min-h-[44px] md:min-h-0 px-3.5 py-2 text-base md:text-xs bg-slate-50 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 focus:outline-none focus:border-brand-500"
                    />
                  </div>
                </div>

                {editingTemplate.isBuiltIn && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-slate-600 dark:text-stone-400">
                        Secondo bottone (opzionale)
                      </label>
                      <input
                        type="text"
                        maxLength={60}
                        value={editSecondaryLabel}
                        onChange={(e) => setEditSecondaryLabel(e.target.value)}
                        placeholder="Es. Area Personale"
                        className="w-full min-h-[44px] md:min-h-0 px-3.5 py-2 text-base md:text-xs bg-slate-50 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 focus:outline-none focus:border-brand-500"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-slate-600 dark:text-stone-400">
                        URL secondo bottone
                      </label>
                      <input
                        type="url"
                        value={editSecondaryUrl}
                        onChange={(e) => setEditSecondaryUrl(e.target.value)}
                        placeholder="https://..."
                        className="w-full min-h-[44px] md:min-h-0 px-3.5 py-2 text-base md:text-xs bg-slate-50 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 focus:outline-none focus:border-brand-500"
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-600 dark:text-stone-400">
                    Passaggi &ldquo;Dove cliccare&rdquo; (una riga per passaggio)
                  </label>
                  <textarea
                    rows={4}
                    maxLength={600}
                    value={editStepsText}
                    onChange={(e) => setEditStepsText(e.target.value)}
                    placeholder={'1. Entra su Area Personale\n2. Vai su Richiesta ISEE → Richiedi online\n3. Scarica il PDF'}
                    className="w-full px-3.5 py-2.5 text-base md:text-xs bg-slate-50 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 focus:outline-none focus:border-brand-500 leading-relaxed"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  {editingTemplate.isBuiltIn && editingTemplate.isCustomized ? (
                    <button
                      type="button"
                      disabled={savingConfig}
                      onClick={() => void handleResetTemplateToDefault()}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-stone-400 dark:hover:text-stone-100"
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
              </>
            )}
          </div>

          <div className="px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] md:pb-3.5 border-t border-slate-100 dark:border-spesa-border bg-white dark:bg-spesa-card flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setEditingTemplate(null)}
              className="min-h-[44px] md:min-h-0 px-4 py-2 text-sm md:text-xs font-medium text-slate-600 dark:text-stone-400 hover:text-slate-900 dark:hover:text-stone-100"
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
          backdropClassName="fixed inset-0 z-[85] flex items-end md:items-center justify-center bg-stone-950/60 backdrop-blur-xs md:p-4 animate-sheet-backdrop-in"
          sheetClassName="w-full md:max-w-lg max-h-[min(92vh,100%)] flex flex-col bg-white dark:bg-spesa-card border-t md:border border-slate-200 dark:border-spesa-border-strong rounded-t-3xl md:rounded-2xl shadow-2xl overflow-hidden animate-sheet-slide-up"
          ariaLabel="Nuovo documento periodico"
        >
          <div className="md:hidden pt-3 pb-1 flex justify-center shrink-0">
            <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-spesa-strong" />
          </div>

          <div className="px-5 py-3.5 border-b border-slate-100 dark:border-spesa-border flex items-center justify-between gap-3 shrink-0">
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-stone-100 truncate">
                Nuovo documento periodico
              </h2>
              <p className="text-xs text-slate-500 dark:text-stone-400 truncate mt-0.5">
                Aggiungi banca, portale aziendale o certificato con link diretto
              </p>
            </div>
            <button
              type="button"
              aria-label="Chiudi"
              onClick={() => setShowNewCustomModal(false)}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-400 hover:text-slate-800 dark:hover:text-stone-100"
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
              <label className="block text-xs font-medium text-slate-600 dark:text-stone-400">
                Nome documento *
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Es. Giacenza Media Fineco / Estratto Conto INPS"
                className="w-full min-h-[44px] md:min-h-0 px-3.5 py-2 text-base md:text-xs bg-slate-50 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 focus:outline-none focus:border-brand-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-600 dark:text-stone-400">
                  Frequenza
                </label>
                <select
                  value={newCadence}
                  onChange={(e) => setNewCadence(e.target.value as RecurringCadence)}
                  className="w-full min-h-[44px] md:min-h-0 px-3 py-2 text-base md:text-xs bg-slate-50 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-brand-500"
                >
                  <option value="annuale">Annuale</option>
                  <option value="mensile">Mensile</option>
                  <option value="richiesta">Su richiesta</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-600 dark:text-stone-400">
                  Categoria archivio
                </label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as HomeDocumentCategory)}
                  className="w-full min-h-[44px] md:min-h-0 px-3 py-2 text-base md:text-xs bg-slate-50 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-brand-500"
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
              <label className="block text-xs font-medium text-slate-600 dark:text-stone-400">
                Ente / Banca / Azienda
              </label>
              <input
                type="text"
                maxLength={80}
                value={newProvider}
                onChange={(e) => setNewProvider(e.target.value)}
                placeholder="Es. Fineco Bank, INPS, Azienda..."
                className="w-full min-h-[44px] md:min-h-0 px-3.5 py-2 text-base md:text-xs bg-slate-50 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 focus:outline-none focus:border-brand-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-600 dark:text-stone-400">
                  Testo bottone
                </label>
                <input
                  type="text"
                  maxLength={60}
                  value={newPortalLabel}
                  onChange={(e) => setNewPortalLabel(e.target.value)}
                  placeholder="Es. Apri Home Banking"
                  className="w-full min-h-[44px] md:min-h-0 px-3.5 py-2 text-base md:text-xs bg-slate-50 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 focus:outline-none focus:border-brand-500"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-600 dark:text-stone-400">
                  URL pagina portale
                </label>
                <input
                  type="url"
                  value={newPortalUrl}
                  onChange={(e) => setNewPortalUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full min-h-[44px] md:min-h-0 px-3.5 py-2 text-base md:text-xs bg-slate-50 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 focus:outline-none focus:border-brand-500"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-600 dark:text-stone-400">
                Promemoria &ldquo;Dove cliccare&rdquo; (una riga per passaggio)
              </label>
              <textarea
                rows={3}
                maxLength={600}
                value={newStepsText}
                onChange={(e) => setNewStepsText(e.target.value)}
                placeholder={'Menu Documenti → Certificazione ISEE\nScarica PDF e salva qui'}
                className="w-full px-3.5 py-2.5 text-base md:text-xs bg-slate-50 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 focus:outline-none focus:border-brand-500 leading-relaxed"
              />
            </div>
          </div>

          <div className="px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] md:pb-3.5 border-t border-slate-100 dark:border-spesa-border bg-white dark:bg-spesa-card flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowNewCustomModal(false)}
              className="min-h-[44px] md:min-h-0 px-4 py-2 text-sm md:text-xs font-medium text-slate-600 dark:text-stone-400 hover:text-slate-900 dark:hover:text-stone-100"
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
