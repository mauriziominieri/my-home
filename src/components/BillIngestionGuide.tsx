import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  Droplets,
  FileUp,
  Info,
  Layers,
  Mail,
  Plus,
  Receipt,
  RefreshCw,
  ShieldCheck,
  Sun,
  X,
  Zap,
} from 'lucide-react';
import { SwipeableSheet } from './SwipeableSheet';

export type BillIngestionUtilityKey = 'luce' | 'acqua' | 'tari' | 'gse';
export type BillIngestionScope = 'tutte' | BillIngestionUtilityKey;

export interface UtilityIngestionSpec {
  key: BillIngestionUtilityKey;
  label: string;
  modeBadge: string;
  compactSummary: string;
  senders: string[];
  subjects: string[];
  formats: string;
  exclusions: string;
  manualHow: string;
  extraNote?: string;
}

export const BILL_INGESTION_SPECS: Record<BillIngestionUtilityKey, UtilityIngestionSpec> = {
  luce: {
    key: 'luce',
    label: 'Luce',
    modeBadge: 'Auto ogni 30 min (INBOX) + PDF manuale',
    compactSummary:
      'Cerca in INBOX Gmail ogni 30 min le email Edison da fatturazione.edison@intesa.it (anche allegati PDF sintetici / non dettagliati), più altri fornitori luce e dal 2027 Octopus Energy. Puoi anche caricare il PDF a mano.',
    senders: [
      'fatturazione.edison@intesa.it (Edison attuale + fallback edisonenergia.it)',
      'octopusenergy.it (dal 2027 — mittente e allegati verranno affinati alle prime email)',
      'enel.com · eniplenitude.com · engie.it · sorgenia.it',
    ],
    subjects: [
      '"Fattura Edison" / "Bolletta Edison"',
      '"Octopus" / "Octopus Energy" (dal 2027)',
      '"bolletta"',
      '"fattura luce"',
    ],
    formats:
      'PDF originali Edison (sia bolletta sintetica / non dettagliata che dettagliata, anche in ZIP), XML FatturaPA, CSV/TSV, HTML/TXT o testo email (genera un PDF riepilogativo se manca il PDF).',
    exclusions:
      'Esclude automaticamente le email di e-distribuzione ("curve di carico" / notifichemailped@enel.com), che alimentano invece i consumi giornalieri in kWh.',
    manualHow:
      'Premi "Importa bolletta" e carica il PDF originale: estrae automaticamente fornitore, n° fattura, periodo, kWh, Canone TV e totale.',
    extraNote:
      'Nel 2027 al passaggio ad Octopus Energy aggiorneremo eventuali nuovi mittenti o formati allegati. Il monitoraggio tariffe gira 2 volte al giorno (07:00 e 19:00 UTC) confrontando 7 fornitori con la tua Octopus Fissa 24M.',
  },
  acqua: {
    key: 'acqua',
    label: 'Acqua',
    modeBadge: 'Auto ogni 30 min (INBOX) + PDF manuale',
    compactSummary:
      'Cerca in INBOX Gmail ogni 30 min email da acegasapsamga.it o con oggetto «servizio idrico», «bolletta acqua», «fattura acqua» (escludendo TARI/rifiuti).',
    senders: ['acegasapsamga.it'],
    subjects: ['"servizio idrico"', '"bolletta acqua"', '"fattura acqua"'],
    formats:
      'PDF (anche in ZIP), XML, CSV, HTML/TXT o corpo email. Estrae n° fattura, consumo in m³, quota fissa e periodo.',
    exclusions:
      'Esclude automaticamente le email con "TARI" o "rifiuti" nell’oggetto per non confondere servizio idrico e tassa rifiuti.',
    manualHow:
      'Premi "Importa bolletta" per caricare un PDF acqua. Puoi anche usare "Analizza periodi da PDF" per aggiornare i periodi dai file già salvati.',
  },
  tari: {
    key: 'tari',
    label: 'TARI',
    modeBadge: 'Auto ogni 30 min (INBOX) + PDF manuale',
    compactSummary:
      'Cerca in INBOX Gmail ogni 30 min email da tassa_rifiuti@acegasapsamga.it o con oggetto «TARI», «tassa rifiuti», «Avviso di pagamento».',
    senders: [
      'tassa_rifiuti@acegasapsamga.it',
      'acegasapsamga.it (solo se contiene parole chiave TARI)',
    ],
    subjects: ['"TARI"', '"Avviso di pagamento TARI"', '"tassa rifiuti"', '"Avviso di pagamento"'],
    formats:
      'PDF originali, allegati XML/CSV/HTML o corpo email. Verifica nel contenuto la presenza di TARI / tassa rifiuti.',
    exclusions:
      'Controlla che il documento riguardi davvero la TARI prima di creare l’avviso ed evita duplicati per numero avviso.',
    manualHow:
      'Carica il PDF da "Importa bolletta" o aggiorna titolo/importo con "Analizza avvisi da PDF". Tocca lo stato per segnare "Pagato / Da pagare".',
  },
  gse: {
    key: 'gse',
    label: 'Fotovoltaico / GSE',
    modeBadge: 'Solo registrazione manuale',
    compactSummary:
      'I rimborsi Scambio sul Posto (SSP) del GSE non arrivano via sync Gmail: ogni bonifico si registra a mano con data, importo ed eventuale contabile.',
    senders: ['Nessuna scansione automatica Gmail attiva per il GSE'],
    subjects: ['Inserimento manuale (acconti di giu/nov e conguaglio mag/giu)'],
    formats: 'Screenshot (immagine) o PDF della contabile bancaria allegabile a ogni accredito.',
    exclusions:
      'I pagamenti arrivano sul conto corrente con riferimento/CRO variabile e vanno confermati manualmente.',
    manualHow:
      'Premi "Registra bonifico" (o "+" su smartphone) indicando data accredito, importo, tipologia (Acconto, Conguaglio o Bonifico GSE) e CRO opzionale.',
  },
};

export const BILL_GLOBAL_OVERVIEW = {
  autoFrequency: 'Ogni 30 minuti (GitHub Actions su Gmail INBOX)',
  inboxOnlyRule:
    'Legge sempre e solo la INBOX (mai il Cestino). Le email delle bollette restano SEMPRE in INBOX e non vengono mai cancellate.',
  duplicateProtection:
    'Evita duplicati controllando sia il Message-ID della email che il numero fattura/avviso già presente in archivio.',
  notifications:
    'Quando viene importata automaticamente una nuova bolletta invia un riepilogo via Email e WhatsApp.',
  browserSync:
    'In alternativa puoi forzare subito il controllo dal tasto "Sincronizza Gmail" (legge le ultime 20 email in INBOX per ricerca).',
};

interface BillContextualBannerProps {
  scope: BillIngestionScope;
  onOpenGuide: (focus: BillIngestionScope) => void;
  compact?: boolean;
}

export function BillContextualBanner({
  scope,
  onOpenGuide,
  compact = false,
}: BillContextualBannerProps) {
  const isOverview = scope === 'tutte';
  const spec = isOverview ? null : BILL_INGESTION_SPECS[scope];

  const icon = (() => {
    switch (scope) {
      case 'luce':
        return <Zap className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />;
      case 'acqua':
        return <Droplets className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />;
      case 'tari':
        return <Receipt className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />;
      case 'gse':
        return <Sun className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />;
      default:
        return <Mail className="w-4 h-4 text-brand-600 dark:text-brand-400 shrink-0" />;
    }
  })();

  const title = isOverview
    ? 'Come arrivano le bollette: Gmail ogni 30 min + PDF manuale'
    : `Come arrivano — ${spec!.label}`;

  const body = isOverview
    ? 'Luce, Acqua e TARI arrivano automaticamente dalla INBOX Gmail ogni 30 minuti (senza mai cestinare le email) oppure da "Importa bolletta" PDF. I bonifici GSE si registrano a mano.'
    : spec!.compactSummary;

  return (
    <div
      className={`bg-slate-50/90 dark:bg-slate-900/75 border border-slate-200/90 dark:border-slate-800 rounded-2xl flex items-start justify-between gap-3 ${
        compact ? 'px-3.5 py-2.5' : 'px-4 py-3'
      }`}
    >
      <div className="flex items-start gap-2.5 min-w-0 flex-1">
        <div className="mt-0.5">{icon}</div>
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="text-xs font-bold text-slate-900 dark:text-slate-100">{title}</span>
            {spec && (
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                · {spec.modeBadge}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{body}</p>
          {spec && spec.key !== 'gse' && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed pt-0.5">
              <strong className="font-semibold text-slate-700 dark:text-slate-200">
                Oggetti cercati:
              </strong>{' '}
              <span className="font-mono">{spec.subjects.join(' · ')}</span>
            </p>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={() => onOpenGuide(scope)}
        className="shrink-0 min-h-[38px] md:min-h-[32px] px-2.5 py-1 rounded-xl text-xs font-semibold text-brand-700 dark:text-brand-300 hover:bg-brand-50 dark:hover:bg-brand-500/15 inline-flex items-center gap-1 whitespace-nowrap transition-colors"
      >
        <Info className="w-3.5 h-3.5 shrink-0" />
        <span>Dettagli</span>
      </button>
    </div>
  );
}

interface BillIngestionGuideSheetProps {
  isOpen: boolean;
  initialScope: BillIngestionScope;
  onClose: () => void;
  readOnly: boolean;
  isGmailConnected: boolean;
  onSyncGmailNow?: () => void;
  onImportPdf?: () => void;
  onAddGse?: () => void;
}

export function BillIngestionGuideSheet({
  isOpen,
  initialScope,
  onClose,
  readOnly,
  isGmailConnected,
  onSyncGmailNow,
  onImportPdf,
  onAddGse,
}: BillIngestionGuideSheetProps) {
  const [selectedUtility, setSelectedUtility] = useState<BillIngestionUtilityKey>(
    initialScope === 'tutte' ? 'luce' : initialScope
  );

  useEffect(() => {
    if (isOpen && initialScope !== 'tutte') {
      setSelectedUtility(initialScope);
    }
  }, [isOpen, initialScope]);

  if (!isOpen) return null;

  const spec = BILL_INGESTION_SPECS[selectedUtility];

  const content = (
    <SwipeableSheet
      mobileBreakpoint="md"
      onDismiss={onClose}
      backdropClassName="fixed inset-0 z-[80] flex items-end md:items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs md:p-4 animate-sheet-backdrop-in"
      sheetClassName="w-full md:max-w-2xl max-h-[min(90dvh,100%)] flex flex-col bg-white dark:bg-slate-900 border-t md:border border-slate-200 dark:border-slate-800 rounded-t-3xl md:rounded-2xl shadow-2xl overflow-hidden animate-sheet-slide-up"
      ariaLabel="Come arrivano le bollette"
    >
      <div className="md:hidden pt-3 pb-1 flex justify-center shrink-0">
        <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
      </div>

      <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Mail className="w-4.5 h-4.5 text-brand-600 dark:text-brand-400 shrink-0" />
            <span>Come arrivano le bollette</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Regole reali di scansione Gmail, filtri per oggetto/mittente e import manuale
          </p>
        </div>
        <button
          type="button"
          aria-label="Chiudi guida bollette"
          onClick={onClose}
          className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 rounded-xl shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-4 sm:p-5 overflow-y-auto overscroll-contain space-y-4 text-xs">
        {/* Global Overview */}
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 p-3.5 space-y-2">
          <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
            <RefreshCw className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{BILL_GLOBAL_OVERVIEW.autoFrequency}</span>
          </div>
          <ul className="space-y-1.5 text-slate-600 dark:text-slate-300 leading-relaxed">
            <li className="flex items-start gap-2">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <span>{BILL_GLOBAL_OVERVIEW.inboxOnlyRule}</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
              <span>{BILL_GLOBAL_OVERVIEW.duplicateProtection}</span>
            </li>
            <li className="flex items-start gap-2">
              <Mail className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
              <span>{BILL_GLOBAL_OVERVIEW.notifications}</span>
            </li>
            <li className="flex items-start gap-2">
              <Layers className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <span>{BILL_GLOBAL_OVERVIEW.browserSync}</span>
            </li>
          </ul>
        </div>

        {/* Utility Selector */}
        <div className="space-y-2.5">
          <div className="text-xs font-bold text-slate-800 dark:text-slate-200 px-0.5">
            Dettaglio ricerca per singola utenza
          </div>
          <div className="grid grid-cols-4 gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800">
            {(
              [
                { key: 'luce', label: 'Luce', Icon: Zap },
                { key: 'acqua', label: 'Acqua', Icon: Droplets },
                { key: 'tari', label: 'TARI', Icon: Receipt },
                { key: 'gse', label: 'GSE', Icon: Sun },
              ] as const
            ).map((tab) => {
              const active = selectedUtility === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setSelectedUtility(tab.key)}
                  className={`min-h-[40px] px-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                    active
                      ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <tab.Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Utility Specific Details */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/70 p-4 space-y-3 leading-relaxed">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
              <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {spec.label}
              </span>
              <span className="text-[11px] font-semibold text-brand-700 dark:text-brand-300">
                {spec.modeBadge}
              </span>
            </div>

            <div className="space-y-1">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Mittenti Gmail cercati in INBOX
              </div>
              <div className="font-mono text-xs text-slate-800 dark:text-slate-100 space-y-0.5">
                {spec.senders.map((s) => (
                  <div key={s}>{s}</div>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Oggetti email cercati
              </div>
              <div className="font-mono text-xs text-slate-800 dark:text-slate-100">
                {spec.subjects.join(' · ')}
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Formati letti e archiviati
              </div>
              <p className="text-slate-700 dark:text-slate-300">{spec.formats}</p>
            </div>

            <div className="space-y-1">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Filtri ed esclusioni
              </div>
              <p className="text-slate-700 dark:text-slate-300">{spec.exclusions}</p>
            </div>

            <div className="space-y-1">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Caricamento manuale
              </div>
              <p className="text-slate-700 dark:text-slate-300">{spec.manualHow}</p>
            </div>

            {spec.extraNote && (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                {spec.extraNote}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="px-4 sm:px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-end gap-2 shrink-0 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
        {!readOnly && onSyncGmailNow && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onSyncGmailNow();
            }}
            className="min-h-[44px] md:min-h-[38px] flex-1 sm:flex-initial px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-semibold text-xs inline-flex items-center justify-center gap-1.5"
          >
            <Mail className="w-4 h-4 shrink-0" />
            <span>{isGmailConnected ? 'Sincronizza Gmail ora' : 'Collega e sincronizza Gmail'}</span>
          </button>
        )}
        {!readOnly && selectedUtility !== 'gse' && onImportPdf && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onImportPdf();
            }}
            className="min-h-[44px] md:min-h-[38px] px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 dark:bg-brand-400 dark:hover:bg-brand-300 text-white dark:text-slate-950 font-semibold text-xs inline-flex items-center justify-center gap-1.5"
          >
            <FileUp className="w-4 h-4 shrink-0" />
            <span>Importa PDF</span>
          </button>
        )}
        {!readOnly && selectedUtility === 'gse' && onAddGse && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onAddGse();
            }}
            className="min-h-[44px] md:min-h-[38px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-400 dark:hover:bg-emerald-300 text-white dark:text-slate-950 font-semibold text-xs inline-flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Registra bonifico</span>
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] md:min-h-[38px] px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-xs"
        >
          Chiudi
        </button>
      </div>
    </SwipeableSheet>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : content;
}
