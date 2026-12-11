import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  Droplets,
  FileUp,
  HelpCircle,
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
  warmSurface?: boolean;
}

export function BillContextualBanner({
  scope,
  onOpenGuide,
  compact = false,
  warmSurface = false,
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
      className={`${
        warmSurface
          ? 'bg-white dark:bg-spesa-card/95 border-slate-200/95 dark:border-spesa-border-strong/85 shadow-[0_4px_12px_-3px_rgba(15,23,42,0.07),inset_0_1px_0_rgba(255,255,255,0.9)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.48),inset_0_1px_0_rgba(255,255,255,0.08)]'
          : 'bg-slate-50/90 dark:bg-slate-900/75 border-slate-200/90 dark:border-slate-800'
      } border rounded-2xl flex items-start justify-between gap-3 ${
        compact ? 'px-3.5 py-2.5' : 'px-4 py-3'
      }`}
    >
      <div className="flex items-start gap-2.5 min-w-0 flex-1">
        <div className="mt-0.5">{icon}</div>
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="text-xs font-bold text-slate-900 dark:text-stone-100">{title}</span>
            {spec && (
              <span className="text-[11px] font-medium text-slate-500 dark:text-stone-400">
                · {spec.modeBadge}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-600 dark:text-stone-300 leading-relaxed">{body}</p>
          {spec && spec.key !== 'gse' && (
            <p className="text-[11px] text-slate-500 dark:text-stone-400 leading-relaxed pt-0.5">
              <strong className="font-semibold text-slate-700 dark:text-stone-200">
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

interface WaterBillExplainerCardProps {
  defaultOpen?: boolean;
  compact?: boolean;
  warmSurface?: boolean;
}

export function WaterBillExplainerCard({
  defaultOpen = false,
  compact = false,
  warmSurface = false,
}: WaterBillExplainerCardProps) {
  return (
    <details
      open={defaultOpen || undefined}
      className={`group ${
        warmSurface
          ? 'bg-white dark:bg-spesa-card/95 border-cyan-300/60 dark:border-cyan-500/30'
          : `bg-white dark:bg-slate-900/${compact ? '85' : '70'} border-cyan-200/80 dark:border-cyan-500/25`
      } border rounded-2xl text-xs overflow-hidden`}
    >
      <summary className="cursor-pointer list-none px-4 py-3.5 flex items-center justify-between gap-3 select-none hover:bg-cyan-50/40 dark:hover:bg-cyan-500/5 transition-colors">
        <div className="flex items-start sm:items-center gap-2.5 min-w-0">
          <HelpCircle className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0 mt-0.5 sm:mt-0" />
          <div className="min-w-0">
            <div className="font-bold text-slate-900 dark:text-stone-100 leading-snug">
              Come funzionano le bollette dell&apos;acqua (in parole semplici)
            </div>
            <div className="text-[11px] text-slate-500 dark:text-stone-400 mt-0.5 leading-snug">
              Lettura iniziale al subentro · Numeri sul contatore · Future letture · Conguaglio
            </div>
          </div>
        </div>
        <ChevronDown className="w-4 h-4 text-slate-400 dark:text-stone-500 shrink-0 transition-transform duration-200 group-open:rotate-180" />
      </summary>

      <div className={`px-4 pb-4 pt-3 border-t ${warmSurface ? 'border-slate-100 dark:border-spesa-border' : 'border-slate-100 dark:border-slate-800'} space-y-3 text-xs text-slate-600 dark:text-stone-300 leading-relaxed`}>
        <div className={`grid grid-cols-1 ${compact ? '' : 'md:grid-cols-2'} gap-3`}>
          {/* 1. Lettura iniziale */}
          <div className={`rounded-xl border ${warmSurface ? 'border-slate-200/80 dark:border-spesa-border bg-slate-50/80 dark:bg-spesa-canvas/65' : 'border-slate-200/90 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60'} p-3.5 space-y-2`}>
            <div className="font-bold text-cyan-700 dark:text-cyan-300">
              1. Perché hai letto il contatore entrando in casa?
            </div>
            <p>
              Immagina il contatore dell&apos;acqua come il{' '}
              <strong className="text-slate-900 dark:text-slate-100">
                contachilometri di un&apos;automobile
              </strong>
              : non torna mai a zero quando cambia chi abita in casa, ma continua a sommare tutta
              l&apos;acqua passata dal primo giorno.
            </p>
            <p>
              Comunicare il numerino iniziale all&apos;ingresso (<em>subentro/voltura</em>) serve a{' '}
              <strong className="text-slate-900 dark:text-slate-100">
                fotografare la riga di partenza
              </strong>
              : chi c&apos;era prima paga fino a quel numero e tu paghi <strong>solo</strong>{' '}
              l&apos;acqua che usi da quando entri in avanti.
            </p>
          </div>

          {/* 2. Come funziona il numerino sul contatore */}
          <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 p-3.5 space-y-2.5">
            <div className="font-bold text-sky-700 dark:text-sky-300">
              2. Cosa indica quel numerino sul contatore (m³ e cifre nere/rosse)?
            </div>

            {/* Mini visual meter */}
            <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 font-mono tabular-nums text-sm font-bold">
                {['0', '0', '1', '4', '2'].map((digit, idx) => (
                  <span
                    key={`blk-${idx}`}
                    className="w-6 h-7 rounded bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950 inline-flex items-center justify-center"
                  >
                    {digit}
                  </span>
                ))}
                <span className="text-slate-400 font-bold px-0.5">,</span>
                {['3', '8', '5'].map((digit, idx) => (
                  <span
                    key={`red-${idx}`}
                    className="w-6 h-7 rounded bg-rose-600 text-white inline-flex items-center justify-center"
                  >
                    {digit}
                  </span>
                ))}
              </div>
              <div className="text-[11px] leading-tight text-slate-500 dark:text-slate-400">
                <div>
                  <strong className="text-slate-900 dark:text-slate-100">Nere = m³</strong> (da
                  comunicare: es. <span className="font-mono font-semibold">142</span>)
                </div>
                <div>
                  <strong className="text-rose-600 dark:text-rose-400">Rosse = litri</strong> (si
                  ignorano)
                </div>
              </div>
            </div>

            <p>
              Le <strong className="text-slate-900 dark:text-slate-100">cifre nere</strong>{' '}
              contano i <strong>metri cubi (m³)</strong>: <strong>1 m³ = 1.000 litri</strong>{' '}
              (circa 500 bottiglie grandi da 2 litri). La bolletta fa una sottrazione semplicissima:{' '}
              <span className="font-mono text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                Lettura oggi (142) − Lettura prima (120) = 22 m³ usati
              </span>
              .
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              In bolletta paghi una piccola <strong>quota fissa</strong> (tubi, contatore e
              depurazione pronti anche a 0 litri) più una{' '}
              <strong>quota variabile (€/m³)</strong> a scaglioni (i primi litri essenziali per
              uso residente costano meno).
            </p>
          </div>

          {/* 3. Dovrò fare future letture io e riferirle? */}
          <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 p-3.5 space-y-2">
            <div className="font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 shrink-0" />
              <span>3. Dovrai fare altre letture in futuro e comunicarle?</span>
            </div>
            <p>
              <strong className="text-slate-900 dark:text-slate-100">
                Ogni tanto sì, ma ci vogliono 30 secondi.
              </strong>{' '}
              1–2 volte l&apos;anno passa il <em>letturista</em> (o nei contatori elettronici il
              dato viaggia via radio). Quando nessuno ha letto il contatore prima della fattura,
              puoi mandare l&apos;<strong>autolettura</strong>.
            </p>
            <p>
              Con AcegasApsAmga leggi <strong>solo le cifre nere</strong> (es.{' '}
              <span className="font-mono">142</span>) nella finestra indicata in bolletta (prossima
              prevista: <strong className="text-slate-900 dark:text-slate-100">28/02 – 05/03/2027</strong>{' '}
              per la bolletta del <strong>15/03/2027</strong>) via App, Area Clienti o numero verde.
              Se te ne dimentichi <strong>non prendi nessuna multa</strong>: l&apos;azienda stima i
              consumi e pareggia tutto alla lettura reale successiva.
            </p>
          </div>

          {/* 4. Che cos'è esattamente il conguaglio? */}
          <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 p-3.5 space-y-2">
            <div className="font-bold text-indigo-700 dark:text-indigo-300">
              4. Che cos&apos;è esattamente il &laquo;Conguaglio&raquo;?
            </div>
            <p>
              È il{' '}
              <strong className="text-slate-900 dark:text-slate-100">
                pareggio dei conti tra consumo stimato e consumo vero
              </strong>
              , proprio come controllare lo scontrino finale dopo aver lasciato un acconto:
            </p>
            <ul className="space-y-1.5 text-[11px] sm:text-xs">
              <li>
                <strong className="text-slate-900 dark:text-slate-100">
                  • Bolletta stimata (acconto):
                </strong>{' '}
                senza lettura reale, AcegasApsAmga prova a indovinare (es.{' '}
                <em>&laquo;penso tu abbia usato 20 m³&raquo;</em>) e ti fa pagare quelli.
              </li>
              <li>
                <strong className="text-slate-900 dark:text-slate-100">
                  • Conguaglio (quando arriva la lettura vera):
                </strong>{' '}
                se al contatore erano davvero <strong>28 m³</strong>, paghi gli{' '}
                <strong>8 m³</strong> mancanti; se invece erano solo <strong>14 m³</strong>, i{' '}
                <strong>6 m³</strong> pagati in più ti vengono{' '}
                <strong className="text-emerald-700 dark:text-emerald-300">
                  scontati subito sulla bolletta
                </strong>
                .
              </li>
            </ul>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Inviando l&apos;<strong>autolettura</strong> prima della bolletta paghi solo i m³
              reali ed eviti sorprese di conguaglio.
            </p>
          </div>
        </div>

        {/* 10-second takeaway bar */}
        <div className="rounded-xl bg-cyan-50/80 dark:bg-cyan-500/10 border border-cyan-200/80 dark:border-cyan-500/20 px-3 py-2 text-[11px] text-cyan-950 dark:text-cyan-100">
          <strong>In 10 secondi:</strong> lettura iniziale = punto di partenza · cifre nere = m³
          usati (1 m³ = 1.000 litri) · autolettura nella finestra = zero stime · conguaglio =
          differenza finale tra stima e contatore reale.
        </div>
      </div>
    </details>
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
      backdropClassName="fixed inset-0 z-[80] flex items-end md:items-center justify-center bg-stone-950/60 dark:bg-black/75 backdrop-blur-[2px] md:p-4 animate-sheet-backdrop-in"
      sheetClassName="w-full md:max-w-2xl max-h-[min(90dvh,100%)] flex flex-col bg-white dark:bg-spesa-card border-t md:border border-slate-200 dark:border-spesa-border-strong rounded-t-3xl md:rounded-2xl shadow-2xl overflow-hidden animate-sheet-slide-up"
      ariaLabel="Come arrivano le bollette"
    >
      <div className="md:hidden pt-3 pb-1 flex justify-center shrink-0">
        <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-spesa-strong" />
      </div>

      <div className="px-5 py-3.5 border-b border-slate-100 dark:border-spesa-border flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <h3 className="text-base font-bold text-slate-900 dark:text-stone-100 flex items-center gap-2">
            <Mail className="w-4.5 h-4.5 text-brand-600 dark:text-brand-400 shrink-0" />
            <span>Come arrivano le bollette</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-stone-400 mt-0.5">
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

          {selectedUtility === 'acqua' && <WaterBillExplainerCard compact />}
        </div>
      </div>

      {/* Footer Actions */}
      <div className="px-4 sm:px-5 py-3.5 border-t border-slate-100 dark:border-spesa-border bg-white dark:bg-spesa-card flex flex-wrap items-center justify-end gap-2 shrink-0 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
        {!readOnly && onSyncGmailNow && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onSyncGmailNow();
            }}
            className="min-h-[44px] md:min-h-[38px] flex-1 sm:flex-initial px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-stone-950 font-semibold text-xs inline-flex items-center justify-center gap-1.5"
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
            className="min-h-[44px] md:min-h-[38px] px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 dark:bg-brand-400 dark:hover:bg-brand-300 text-white dark:text-stone-950 font-semibold text-xs inline-flex items-center justify-center gap-1.5"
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
            className="min-h-[44px] md:min-h-[38px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-400 dark:hover:bg-emerald-300 text-white dark:text-stone-950 font-semibold text-xs inline-flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Registra bonifico</span>
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] md:min-h-[38px] px-4 py-2 rounded-xl bg-slate-100 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200 font-semibold text-xs"
        >
          Chiudi
        </button>
      </div>
    </SwipeableSheet>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : content;
}
