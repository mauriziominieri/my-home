import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Bot,
  CheckCircle2,
  ChevronDown,
  Clock,
  Download,
  Droplets,
  GripVertical,
  Info,
  Lock,
  Moon,
  Power,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Snowflake,
  Sun,
  Thermometer,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import aiHandoffContent from '../../AI_HANDOFF.md?raw';
import { triggerBlobDownload } from '../utils/documentVault';
import { DragOverlaySectionMeta, SectionDragOverlay } from './SectionDragOverlay';
import { useReorderableSections } from '../hooks/useReorderableSections';

type GuideTab = 'all' | 'neasmart' | 'ariston' | 'edistribuzione' | 'vmc';
type InfoGuideSectionId =
  | 'handoff'
  | 'overview'
  | 'vmc'
  | 'neasmart'
  | 'ariston'
  | 'edistribuzione';
const INFO_SECTION_DEFAULT_ORDER: readonly InfoGuideSectionId[] = [
  'handoff',
  'overview',
  'vmc',
  'neasmart',
  'ariston',
  'edistribuzione',
];

interface AccordionProps {
  id: string;
  title: string;
  subtitle?: string;
  icon: typeof Thermometer;
  iconColorClass: string;
  isOpen: boolean;
  onToggle: (id: string) => void;
  children: React.ReactNode;
}

function GuideAccordionCard({
  id,
  title,
  subtitle,
  icon: Icon,
  iconColorClass,
  isOpen,
  onToggle,
  children,
}: AccordionProps) {
  return (
    <div className="bg-slate-50/90 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/80 rounded-2xl overflow-hidden">
      <button
        type="button"
        onClick={() => onToggle(id)}
        aria-expanded={isOpen}
        className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-100/70 dark:hover:bg-slate-900/60 transition-colors"
      >
        <div className="flex items-start gap-2.5 min-w-0">
          <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${iconColorClass}`} />
          <div className="min-w-0">
            <div className="text-xs sm:text-[13px] font-semibold text-slate-900 dark:text-slate-100 leading-snug">
              {title}
            </div>
            {subtitle && !isOpen && (
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {subtitle}
              </div>
            )}
          </div>
        </div>
        <ChevronDown
          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div className="px-4 pb-4 pt-1 border-t border-slate-200/70 dark:border-slate-800/70">
          {children}
        </div>
      )}
    </div>
  );
}

export function InfoGuideView() {
  const [activeTab, setActiveTab] = useState<GuideTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [openCards, setOpenCards] = useState<Record<string, boolean>>(() => {
    const wide = typeof window !== 'undefined' && window.innerWidth >= 768;
    return {
      nea_home: true,
      nea_room: wide,
      nea_settings: true,
      nea_diag: wide,
      nea_tips: wide,
      ariston_off: true,
      ariston_other: wide,
      edist_bands: true,
      edist_sync: wide,
      edist_auto: wide,
      edist_senders: false,
    };
  });

  function toggleCard(id: string) {
    setOpenCards((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  const q = searchQuery.trim().toLowerCase();

  const matchesKeyword = useMemo(() => {
    return (keywords: string) => {
      if (!q) return true;
      return keywords.toLowerCase().includes(q);
    };
  }, [q]);

  const showVmc =
    (activeTab === 'all' || activeTab === 'vmc') &&
    matchesKeyword(
      'vmc ventilazione meccanica controllata ricambio aria calore umidità condensa kwh velocità ventole 20-40 w'
    );
  const showNea =
    (activeTab === 'all' || activeTab === 'neasmart') &&
    matchesKeyword(
      'rehau nea smart stanze salone roberta matrimoniale maurizio bagno termostati temperatura esterna setpoint sole comfort luna eco orologio standby antigelo umidità lucchetto offset kelvin -2 k compensazione estiva curva climatica mandata rugiada diagnosi grafico azzurro giallo viola grigio override'
    );
  const showAriston =
    (activeTab === 'all' || activeTab === 'ariston') &&
    matchesKeyword(
      'ariston net pompa di calore caldaia acs acqua calda sanitaria estate solo acs off totale standby inverno raffrescamento mandata cop errori eco comfort'
    );
  const showEdist =
    (activeTab === 'all' || activeTab === 'edistribuzione') &&
    matchesKeyword(
      'e-distribuzione contatore 6 kw pod IT001E11251419 open meter fasce f1 f2 f3 monoraria octopus 0,1595 soglia 6,6 8,0 csv consumi firestore edison acegas acqua tari gmail inbox apps script github actions'
    );

  const tabs: { id: GuideTab; label: string }[] = [
    { id: 'all', label: 'Tutte · 4' },
    { id: 'neasmart', label: 'Nea Smart 2.0' },
    { id: 'ariston', label: 'Ariston NET' },
    { id: 'edistribuzione', label: 'e-distribuzione' },
    { id: 'vmc', label: 'VMC' },
  ];

  const hasAnySection = showVmc || showNea || showAriston || showEdist;

  const {
    sectionOrder,
    dragState,
    dragInitialIndexRef,
    dragSlotPitch,
    setVisibleIds,
    getSectionRef,
    getDragSlotRef,
    getHeaderHoldProps,
  } = useReorderableSections<InfoGuideSectionId>(
    'myhome_info_section_order_v1',
    INFO_SECTION_DEFAULT_ORDER
  );

  const sectionVisibility: Record<InfoGuideSectionId, boolean> = {
    handoff: !q,
    overview: !q && activeTab === 'all',
    vmc: showVmc,
    neasmart: showNea,
    ariston: showAriston,
    edistribuzione: showEdist,
  };

  const visibleSectionIds = useMemo(
    () => sectionOrder.filter((id) => sectionVisibility[id]),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sectionOrder, q, activeTab, showVmc, showNea, showAriston, showEdist]
  );

  useEffect(() => {
    setVisibleIds(visibleSectionIds);
  }, [visibleSectionIds, setVisibleIds]);

  const sectionMetaMap: Record<InfoGuideSectionId, DragOverlaySectionMeta> = {
    handoff: {
      title: 'Istruzioni per Assistente AI',
      subtitle: 'Passaggio di consegne aggiornato',
      icon: <Bot className="w-4 h-4" />,
      iconSurfaceClass: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
    },
    overview: {
      title: 'Come lavorano insieme le 3 app',
      subtitle: 'Nea Smart 2.0 + Ariston NET + e-distribuzione',
      icon: <Info className="w-4 h-4" />,
      iconSurfaceClass: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
    },
    vmc: {
      title: 'VMC — Ventilazione Meccanica',
      subtitle: 'Ricambio d’aria casa 24/7 e recupero calore',
      icon: <Wind className="w-4 h-4" />,
      iconSurfaceClass: 'bg-fuchsia-500/10 text-fuchsia-600 dark:text-fuchsia-400',
    },
    neasmart: {
      title: 'Rehau Nea Smart 2.0',
      subtitle: 'Termostati di zona · 6 stanze',
      icon: <Thermometer className="w-4 h-4" />,
      iconSurfaceClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
    },
    ariston: {
      title: 'Ariston NET',
      subtitle: 'Pompa di calore centrale & ACS',
      icon: <Power className="w-4 h-4" />,
      iconSurfaceClass: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
    },
    edistribuzione: {
      title: 'e-distribuzione & Automazioni 24/7',
      subtitle: 'Contatore 6 kW, fasce F1/F2/F3 e sync Gmail',
      icon: <Zap className="w-4 h-4" />,
      iconSurfaceClass: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
    },
  };

  return (
    <div className="space-y-4 sm:space-y-5 pb-6 sm:pb-2">
      {/* ==================== HEADER ==================== */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="space-y-0.5">
          <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Info Utili — App di Casa
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Guida rapida a Rehau Nea Smart 2.0, Ariston NET, VMC ed e-distribuzione.
          </p>
        </div>
      </div>

      {/* ==================== SWIPEABLE TABS + SEARCH ==================== */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden -mx-1 px-1 py-0.5 md:p-1 md:rounded-xl md:bg-slate-100/90 md:dark:bg-slate-900 md:border md:border-slate-200/80 md:dark:border-slate-800">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[42px] md:min-h-[34px] inline-flex items-center px-3.5 md:px-3 py-1.5 text-xs font-semibold rounded-xl md:rounded-lg transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 md:bg-white md:text-slate-900 md:dark:bg-slate-800 md:dark:text-slate-100 md:shadow-xs'
                    : 'bg-white dark:bg-slate-900 md:bg-transparent md:dark:bg-transparent text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 md:border-0 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-72 shrink-0">
          <Search className="w-4 h-4 md:w-3.5 md:h-3.5 text-slate-400 dark:text-slate-500 absolute left-3.5 md:left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cerca: offset, ACS, rugiada, F1..."
            className="w-full h-11 md:h-9 pl-10 md:pl-8 pr-10 md:pr-8 text-base md:text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl md:rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-brand-500"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Svuota ricerca guida"
              onClick={() => setSearchQuery('')}
              className="absolute right-1 md:right-1.5 top-1/2 -translate-y-1/2 w-10 h-10 md:w-7 md:h-7 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-xl"
            >
              <X className="w-4 h-4 md:w-3.5 md:h-3.5" />
            </button>
          )}
        </div>
      </div>

      {visibleSectionIds.map((secId) => {
        if (secId === 'handoff') {
          return (
            <section
              key="handoff"
              ref={getSectionRef('handoff')}
              {...getHeaderHoldProps('handoff', visibleSectionIds)}
              className="bg-gradient-to-r from-sky-50 via-white to-emerald-50/70 dark:from-sky-950/60 dark:via-slate-900/90 dark:to-emerald-950/40 border border-sky-200 dark:border-sky-500/30 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5"
            >
              <div className="flex items-start gap-2.5 sm:gap-3">
                <span
                  role="presentation"
                  data-section-grip="true"
                  onClick={(e) => e.stopPropagation()}
                  title="Trascina per riordinare la sezione"
                  aria-label="Trascina per riordinare Passaggio di consegne"
                  className="inline-flex items-center justify-center w-8 h-8 -ml-1 mt-1 rounded-lg text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-800/70 cursor-grab active:cursor-grabbing touch-none shrink-0 transition-colors"
                >
                  <GripVertical className="w-4 h-4" />
                </span>
                <div className="w-10 h-10 rounded-xl bg-sky-100 dark:bg-sky-500/15 border border-sky-200 dark:border-sky-400/30 flex items-center justify-center text-sky-700 dark:text-sky-300 shrink-0">
                  <Bot className="w-5 h-5" />
                </div>
                <div className="space-y-1 min-w-0">
                  <div className="text-[11px] font-medium text-sky-700 dark:text-sky-300">
                    Passaggio di consegne · Aggiornato 01/12/2026
                  </div>
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Istruzioni per un altro assistente AI
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
                    Scarica il file <span className="font-mono text-sky-700 dark:text-sky-300">.md</span> con architettura Firebase, Rules, sync Google Apps Script 24/7, Modalità Test e mappa completa dei file.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  const blob = new Blob([aiHandoffContent], {
                    type: 'text/markdown;charset=utf-8',
                  });
                  triggerBlobDownload(blob, 'my-home-ai-handoff.md');
                }}
                className="w-full sm:w-auto min-h-[44px] md:min-h-[38px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white dark:text-slate-950 bg-sky-600 hover:bg-sky-700 dark:bg-sky-400 dark:hover:bg-sky-300 rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>Scarica Istruzioni AI (.md)</span>
              </button>
            </section>
          );
        }

        if (secId === 'overview') {
          return (
            <section
              key="overview"
              ref={getSectionRef('overview')}
              className="bg-white dark:bg-slate-900/75 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3"
            >
              <div
                {...getHeaderHoldProps('overview', visibleSectionIds)}
                className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100 select-none"
              >
                <span
                  role="presentation"
                  data-section-grip="true"
                  onClick={(e) => e.stopPropagation()}
                  title="Trascina per riordinare la sezione"
                  aria-label="Trascina per riordinare Come lavorano insieme le 3 app"
                  className="inline-flex items-center justify-center w-8 h-8 -ml-1 rounded-lg text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 cursor-grab active:cursor-grabbing touch-none shrink-0 transition-colors"
                >
                  <GripVertical className="w-4 h-4" />
                </span>
                <Info className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                <span>Come lavorano insieme le 3 app</span>
              </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
            <div className="bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800/80 rounded-xl p-3.5 space-y-1">
              <div className="font-semibold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                <Thermometer className="w-3.5 h-3.5 shrink-0" />
                <span>1. Rehau Nea Smart 2.0</span>
              </div>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                Gestisce <strong className="text-slate-800 dark:text-slate-200">le singole stanze</strong>: temperature target, fasce orarie, Comfort/Eco e valvole di zona.
              </p>
            </div>

            <div className="bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800/80 rounded-xl p-3.5 space-y-1">
              <div className="font-semibold text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                <Power className="w-3.5 h-3.5 shrink-0" />
                <span>2. Ariston NET</span>
              </div>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                Gestisce <strong className="text-slate-800 dark:text-slate-200">la macchina centrale</strong>: accensione impianto, acqua calda sanitaria (ACS) e cambio stagione.
              </p>
            </div>

            <div className="bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800/80 rounded-xl p-3.5 space-y-1">
              <div className="font-semibold text-sky-700 dark:text-sky-300 flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 shrink-0" />
                <span>3. e-distribuzione</span>
              </div>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                Legge il <strong className="text-slate-800 dark:text-slate-200">contatore da 6 kW</strong>: consumi giornalieri F1/F2/F3 e CSV che aggiornano la dashboard.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2 pt-2 border-t border-slate-200 dark:border-slate-800/80 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            <AlertCircle className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
            <span>
              <strong className="text-slate-800 dark:text-slate-200">Nota integrazione:</strong> Nea Smart 2.0 e Ariston NET usano cloud privati; le accensioni si registrano in <strong className="text-slate-800 dark:text-slate-200">Consumi Annuali</strong>, mentre contatore e bollette si sincronizzano in automatico.
            </span>
          </div>
            </section>
          );
        }

        if (secId === 'vmc') {
          return (
            <section
              key="vmc"
              ref={getSectionRef('vmc')}
              className="bg-white dark:bg-slate-900/75 border border-fuchsia-200 dark:border-fuchsia-500/25 rounded-2xl p-4 sm:p-5 space-y-3"
            >
              <div
                {...getHeaderHoldProps('vmc', visibleSectionIds)}
                className="flex items-center gap-2.5 sm:gap-3 border-b border-slate-200 dark:border-slate-800 pb-3 select-none"
              >
                <span
                  role="presentation"
                  data-section-grip="true"
                  onClick={(e) => e.stopPropagation()}
                  title="Trascina per riordinare la sezione"
                  aria-label="Trascina per riordinare VMC"
                  className="inline-flex items-center justify-center w-8 h-8 -ml-1 rounded-lg text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 cursor-grab active:cursor-grabbing touch-none shrink-0 transition-colors"
                >
                  <GripVertical className="w-4 h-4" />
                </span>
                <div className="w-9 h-9 rounded-xl bg-fuchsia-50 dark:bg-fuchsia-500/15 border border-fuchsia-200 dark:border-fuchsia-500/30 flex items-center justify-center text-fuchsia-700 dark:text-fuchsia-300 shrink-0">
                  <Wind className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-fuchsia-700 dark:text-fuchsia-300">
                    Ricambio d&apos;aria casa · 24/7
                  </div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    VMC — Ventilazione Meccanica Controllata
                  </h2>
                </div>
              </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
            <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/80 rounded-xl p-3.5 space-y-1">
              <div className="font-semibold text-slate-900 dark:text-slate-100">A cosa serve</div>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                Ricambio d&apos;aria continuo 24 ore su 24: aspira aria umida da bagni e cucina e immette aria filtrata senza aprire le finestre, riducendo umidità, odori, CO₂ e rischio muffe.
              </p>
            </div>
            <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/80 rounded-xl p-3.5 space-y-1">
              <div className="font-semibold text-slate-900 dark:text-slate-100">Recupero di calore</div>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                Lo scambiatore trasferisce gran parte della temperatura dall&apos;aria uscente a quella entrante: in inverno non entra aria gelida e in estate non entra aria bollente.
              </p>
            </div>
            <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/80 rounded-xl p-3.5 space-y-1">
              <div className="font-semibold text-fuchsia-700 dark:text-fuchsia-300">
                Perché incide sui kWh
              </div>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                A velocità normale consuma pochissimo (<span className="font-mono text-slate-800 dark:text-slate-200">~20–40 W</span>, meno di 1 kWh/giorno). Alla velocità massima h24 (es. 20–30 agosto) assorbe molto di più anche a clima spento.
              </p>
            </div>
          </div>
            </section>
          );
        }

        if (secId === 'neasmart') {
          return (
            <section
              key="neasmart"
              ref={getSectionRef('neasmart')}
              className="bg-white dark:bg-slate-900/75 border border-amber-200 dark:border-amber-500/25 rounded-2xl p-4 sm:p-5 space-y-3"
            >
              <div
                {...getHeaderHoldProps('neasmart', visibleSectionIds)}
                className="flex items-center gap-2.5 sm:gap-3 border-b border-slate-200 dark:border-slate-800 pb-3 select-none"
              >
                <span
                  role="presentation"
                  data-section-grip="true"
                  onClick={(e) => e.stopPropagation()}
                  title="Trascina per riordinare la sezione"
                  aria-label="Trascina per riordinare Rehau Nea Smart 2.0"
                  className="inline-flex items-center justify-center w-8 h-8 -ml-1 rounded-lg text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 cursor-grab active:cursor-grabbing touch-none shrink-0 transition-colors"
                >
                  <GripVertical className="w-4 h-4" />
                </span>
                <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 flex items-center justify-center text-amber-700 dark:text-amber-300 shrink-0">
                  <Thermometer className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                    Termostati di zona · 6 stanze
                  </div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Rehau Nea Smart 2.0 — Controllo Stanze
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    Salone · Roberta · Matrimoniale · Maurizio · Bagno 1 · Bagno 2
                  </p>
                </div>
              </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
            <GuideAccordionCard
              id="nea_home"
              title="Schermata Principale — Zone e simboli"
              subtitle="Temperatura esterna, Presente/Assenza, +/- override"
              icon={SlidersHorizontal}
              iconColorClass="text-amber-600 dark:text-amber-400"
              isOpen={Boolean(q) || Boolean(openCards.nea_home)}
              onToggle={toggleCard}
            >
              <ul className="space-y-2 text-slate-600 dark:text-slate-400 leading-relaxed pt-2">
                <li>
                  <strong className="text-slate-800 dark:text-slate-200">In alto a sinistra (Temp + icona stagione):</strong> temperatura esterna da sonda/meteo e modalità attiva (sole/fiamma = inverno; fiocco = estate; goccia = deumidifica).
                </li>
                <li>
                  <strong className="text-slate-800 dark:text-slate-200">In alto a destra (Casa / omino):</strong> stato globale (<strong className="text-slate-800 dark:text-slate-200">Presente, Assenza/Vacanza, Party, Standby</strong>) applicato a tutte le stanze.
                </li>
                <li>
                  <strong className="text-slate-800 dark:text-slate-200">Righe stanze (sinistra):</strong> nome stanza e <strong className="text-slate-800 dark:text-slate-200">temperatura reale attuale</strong> (con fiamma/fiocco quando la valvola è aperta).
                </li>
                <li>
                  <strong className="text-slate-800 dark:text-slate-200">Destra stanze (&minus; · Target · +):</strong> <strong className="text-slate-800 dark:text-slate-200">setpoint desiderato</strong>; toccando <span className="font-mono">-</span> o <span className="font-mono">+</span> applichi subito un override manuale.
                </li>
              </ul>
            </GuideAccordionCard>

            <GuideAccordionCard
              id="nea_room"
              title="Pagina della singola stanza — Modalità"
              subtitle="Sole (Comfort), Luna (Eco), Orologio, Umidità, Lucchetto"
              icon={Sun}
              iconColorClass="text-sky-600 dark:text-sky-400"
              isOpen={Boolean(q) || Boolean(openCards.nea_room)}
              onToggle={toggleCard}
            >
              <ul className="space-y-2 text-slate-600 dark:text-slate-400 leading-relaxed pt-2">
                <li className="flex items-start gap-2">
                  <Sun className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-slate-800 dark:text-slate-200">Sole (Comfort):</strong> temperatura piena (20,5–21 °C inverno / 25–26 °C estate).
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <Moon className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-300 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-slate-800 dark:text-slate-200">Luna (Eco):</strong> temperatura ridotta notturna o assenza (su radiante resta entro 1,5–2 °C dal Sole).
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <Clock className="w-3.5 h-3.5 text-sky-600 dark:text-sky-300 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-slate-800 dark:text-slate-200">Orologio (Auto):</strong> segue le fasce orarie settimanali Sole/Luna.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <Power className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-slate-800 dark:text-slate-200">Standby / Antigelo:</strong> chiude la valvola mantenendo soglia ~6–8 °C.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <Droplets className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-300 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-slate-800 dark:text-slate-200">Goccia (% Umidità):</strong> oltre la soglia condensa avvia deumidifica o ferma acqua fredda.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <Lock className="w-3.5 h-3.5 text-rose-600 dark:text-rose-300 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-slate-800 dark:text-slate-200">Lucchetto / Mano:</strong> blocco tasti sul muro oppure modifica manuale attiva.
                  </span>
                </li>
              </ul>
            </GuideAccordionCard>

            <GuideAccordionCard
              id="nea_settings"
              title="Impostazioni → Offset in K (-2), Compensazione & Rugiada"
              subtitle="Cosa significa Offset in K limit. riscaldamento a -2"
              icon={SlidersHorizontal}
              iconColorClass="text-emerald-600 dark:text-emerald-400"
              isOpen={Boolean(q) || Boolean(openCards.nea_settings)}
              onToggle={toggleCard}
            >
              <ul className="space-y-2 text-slate-600 dark:text-slate-400 leading-relaxed pt-2">
                <li>
                  <strong className="text-slate-800 dark:text-slate-200">
                    &quot;Offset in K limite riscaldamento in modo normale&quot; (<span className="font-mono text-amber-700 dark:text-amber-300">-2</span>):
                  </strong>{' '}
                  <strong>K</strong> = Kelvin (°C di scostamento). A <span className="font-mono">-2 K</span> anticipa di <strong className="text-slate-800 dark:text-slate-200">2 °C</strong> lo spegnimento nelle mezze stagioni (es. ferma a 16 °C esterni invece di 18 °C) per evitare sprechi. A <span className="font-mono">-2</span> è ottimale.
                </li>
                <li>
                  <strong className="text-slate-800 dark:text-slate-200">Compensazione estiva:</strong> alza leggermente il setpoint interno oltre 30–32 °C esterni riducendo sbalzo termico, umidità e picchi di consumo.
                </li>
                <li>
                  <strong className="text-slate-800 dark:text-slate-200">Curva climatica / Limite rugiada:</strong> adatta la mandata al clima esterno e protegge il pavimento dalla condensa estiva.
                </li>
              </ul>
            </GuideAccordionCard>

            <GuideAccordionCard
              id="nea_diag"
              title="Diagnosi → Grafico Stanza (Colori Azzurro, Giallo, Viola, Grigio)"
              subtitle="Lettura asse X/Y e significato colori barra oraria"
              icon={Activity}
              iconColorClass="text-violet-600 dark:text-violet-400"
              isOpen={Boolean(q) || Boolean(openCards.nea_diag)}
              onToggle={toggleCard}
            >
              <div className="space-y-2.5 pt-2">
                <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                  <strong className="text-slate-800 dark:text-slate-200">Asse Y:</strong> curva temperatura reale °C · <strong className="text-slate-800 dark:text-slate-200">Asse X (00–24):</strong> la barra colorata indica la modalità attiva nella fascia oraria:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                  <div className="flex items-center gap-2 bg-white dark:bg-slate-900/90 border border-sky-200 dark:border-sky-500/30 rounded-xl px-2.5 py-2">
                    <span className="w-3 h-3 rounded-xs bg-sky-500 dark:bg-sky-400 shrink-0" />
                    <span className="text-slate-700 dark:text-slate-300">
                      <strong className="text-sky-700 dark:text-sky-300">Azzurro:</strong> Ridotta / Eco
                    </span>
                  </div>
                  <div className="flex items-center gap-2 bg-white dark:bg-slate-900/90 border border-amber-200 dark:border-amber-400/30 rounded-xl px-2.5 py-2">
                    <span className="w-3 h-3 rounded-xs bg-amber-400 dark:bg-amber-300 shrink-0" />
                    <span className="text-slate-700 dark:text-slate-300">
                      <strong className="text-amber-700 dark:text-amber-200">Giallo:</strong> Normale / Comfort
                    </span>
                  </div>
                  <div className="flex items-center gap-2 bg-white dark:bg-slate-900/90 border border-purple-200 dark:border-purple-400/30 rounded-xl px-2.5 py-2">
                    <span className="w-3 h-3 rounded-xs bg-purple-500 dark:bg-purple-400 shrink-0" />
                    <span className="text-slate-700 dark:text-slate-300">
                      <strong className="text-purple-700 dark:text-purple-300">Viola:</strong> Override manuale
                    </span>
                  </div>
                  <div className="flex items-center gap-2 bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-2">
                    <span className="w-3 h-3 rounded-xs bg-slate-500 shrink-0" />
                    <span className="text-slate-700 dark:text-slate-300">
                      <strong className="text-slate-900 dark:text-slate-200">Grigio:</strong> Standby / Chiuso
                    </span>
                  </div>
                </div>
              </div>
            </GuideAccordionCard>
          </div>

          <GuideAccordionCard
            id="nea_tips"
            title="Consigli pratici per consumare meno con Nea Smart 2.0"
            subtitle="Continuità radiante, sincronia con Ariston e controllo umidità"
            icon={CheckCircle2}
            iconColorClass="text-emerald-600 dark:text-emerald-400"
            isOpen={Boolean(q) || Boolean(openCards.nea_tips)}
            onToggle={toggleCard}
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-slate-600 dark:text-slate-400 leading-relaxed pt-2">
              <ul className="space-y-1.5">
                <li>
                  <strong className="text-slate-800 dark:text-slate-200">Evita accendi-spegni continui:</strong> il 1° giorno di avvio consuma di più; a regime il radiante cala drasticamente.
                </li>
                <li>
                  <strong className="text-slate-800 dark:text-slate-200">Sincronia con Ariston:</strong> al cambio stagione imposta Inverno/Estate su <strong className="text-slate-800 dark:text-slate-200">entrambe le app</strong>.
                </li>
              </ul>
              <ul className="space-y-1.5">
                <li>
                  <strong className="text-slate-800 dark:text-slate-200">Estate &amp; Umidità:</strong> oltre il 60–65% il sistema limita l&apos;acqua fredda per prevenire condensa.
                </li>
                <li>
                  <strong className="text-slate-800 dark:text-slate-200">Stanza bloccata:</strong> controlla assenza di <em>Override manuale</em> o <em>Lucchetto bambini</em>.
                </li>
              </ul>
            </div>
          </GuideAccordionCard>
            </section>
          );
        }

        if (secId === 'ariston') {
          return (
            <section
              key="ariston"
              ref={getSectionRef('ariston')}
              className="bg-white dark:bg-slate-900/75 border border-rose-200 dark:border-rose-500/25 rounded-2xl p-4 sm:p-5 space-y-3"
            >
              <div
                {...getHeaderHoldProps('ariston', visibleSectionIds)}
                className="flex items-center gap-2.5 sm:gap-3 border-b border-slate-200 dark:border-slate-800 pb-3 select-none"
              >
                <span
                  role="presentation"
                  data-section-grip="true"
                  onClick={(e) => e.stopPropagation()}
                  title="Trascina per riordinare la sezione"
                  aria-label="Trascina per riordinare Ariston NET"
                  className="inline-flex items-center justify-center w-8 h-8 -ml-1 rounded-lg text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 cursor-grab active:cursor-grabbing touch-none shrink-0 transition-colors"
                >
                  <GripVertical className="w-4 h-4" />
                </span>
                <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 flex items-center justify-center text-rose-700 dark:text-rose-300 shrink-0">
                  <Power className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-rose-700 dark:text-rose-300">
                    Impianto centrale · Pompa di calore &amp; ACS
                  </div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Ariston NET — Macchina &amp; Spegnimento Impianto
                  </h2>
                </div>
              </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <GuideAccordionCard
              id="ariston_off"
              title="Come spegnere l'impianto senza perdere l'acqua calda"
              subtitle="Solo Acqua Calda (Estate/ACS) vs OFF totale (Standby)"
              icon={Power}
              iconColorClass="text-rose-600 dark:text-rose-400"
              isOpen={Boolean(q) || Boolean(openCards.ariston_off)}
              onToggle={toggleCard}
            >
              <ul className="space-y-2 text-slate-600 dark:text-slate-400 leading-relaxed pt-2">
                <li>
                  <strong className="text-slate-800 dark:text-slate-200">Solo Acqua Calda (Estate / ACS):</strong> spegne riscaldamento e raffrescamento lasciando attiva l&apos;acqua calda in rubinetti e doccia.
                </li>
                <li>
                  <strong className="text-slate-800 dark:text-slate-200">OFF totale (Standby):</strong> spegne anche l&apos;ACS (resta solo antigelo). Usa solo per assenze prolungate.
                </li>
                <li>
                  <strong className="text-slate-800 dark:text-slate-200">Inverno / Raffrescamento:</strong> abilita la climatizzazione verso le zone di Nea Smart 2.0.
                </li>
              </ul>
            </GuideAccordionCard>

            <GuideAccordionCard
              id="ariston_other"
              title="Mandata, notifiche errori & profilo Eco/Comfort ACS"
              subtitle="Temperatura 32–38 °C su radiante e segnalazione guasti"
              icon={Snowflake}
              iconColorClass="text-sky-600 dark:text-sky-400"
              isOpen={Boolean(q) || Boolean(openCards.ariston_other)}
              onToggle={toggleCard}
            >
              <ul className="space-y-2 text-slate-600 dark:text-slate-400 leading-relaxed pt-2">
                <li>
                  <strong className="text-slate-800 dark:text-slate-200">Temperatura di mandata:</strong> più è bassa in inverno (32–38 °C su radiante), maggiore è l&apos;efficienza (COP) della pompa di calore.
                </li>
                <li>
                  <strong className="text-slate-800 dark:text-slate-200">Codici errore &amp; pressione:</strong> avviso immediato in app in caso di blocco o calo pressione.
                </li>
                <li>
                  <strong className="text-slate-800 dark:text-slate-200">Profilo ACS (Eco vs Comfort):</strong> in <em>Eco</em> scalda solo quando serve o per fasce; in <em>Comfort</em> mantiene sempre l&apos;acqua pronta.
                </li>
              </ul>
            </GuideAccordionCard>
          </div>
            </section>
          );
        }

        if (secId === 'edistribuzione') {
          return (
            <section
              key="edistribuzione"
              ref={getSectionRef('edistribuzione')}
              className="bg-white dark:bg-slate-900/75 border border-sky-200 dark:border-sky-500/25 rounded-2xl p-4 sm:p-5 space-y-3"
            >
              <div
                {...getHeaderHoldProps('edistribuzione', visibleSectionIds)}
                className="flex items-center gap-2.5 sm:gap-3 border-b border-slate-200 dark:border-slate-800 pb-3 select-none"
              >
                <span
                  role="presentation"
                  data-section-grip="true"
                  onClick={(e) => e.stopPropagation()}
                  title="Trascina per riordinare la sezione"
                  aria-label="Trascina per riordinare e-distribuzione"
                  className="inline-flex items-center justify-center w-8 h-8 -ml-1 rounded-lg text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 cursor-grab active:cursor-grabbing touch-none shrink-0 transition-colors"
                >
                  <GripVertical className="w-4 h-4" />
                </span>
                <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-500/15 border border-sky-200 dark:border-sky-500/30 flex items-center justify-center text-sky-700 dark:text-sky-300 shrink-0">
                  <Zap className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-mono text-sky-700 dark:text-sky-300 tabular-nums">
                    POD IT001E11251419 · 6,0 kW · Sync automatico
                  </div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    e-distribuzione — Contatore 6 kW &amp; Automazioni 24/7
                  </h2>
                </div>
              </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <GuideAccordionCard
              id="edist_bands"
              title="Fasce orarie F1 / F2 / F3 e Soglia 6 kW"
              subtitle="Monoraria Octopus 0,1595 €/kWh · picco tollerato fino 8,0 kW (3h)"
              icon={Activity}
              iconColorClass="text-sky-600 dark:text-sky-400"
              isOpen={Boolean(q) || Boolean(openCards.edist_bands)}
              onToggle={toggleCard}
            >
              <ul className="space-y-1.5 text-slate-600 dark:text-slate-400 leading-relaxed pt-2 tabular-nums">
                <li>
                  <strong className="text-slate-800 dark:text-slate-200">F1 (punta):</strong> Lun–Ven 08:00–19:00.
                </li>
                <li>
                  <strong className="text-slate-800 dark:text-slate-200">F2 (intermedia):</strong> Lun–Ven 07:00–08:00 e 19:00–23:00; Sabato 07:00–23:00.
                </li>
                <li>
                  <strong className="text-slate-800 dark:text-slate-200">F3 (fuori punta):</strong> Lun–Sab 23:00–07:00; Domenica e festivi h24.
                </li>
                <li>
                  <strong className="text-slate-800 dark:text-slate-200">Monoraria Octopus Fissa 24M:</strong> <span className="font-mono text-emerald-700 dark:text-emerald-300">0,1595 €/kWh</span> in tutte le fasce.
                </li>
                <li>
                  <strong className="text-slate-800 dark:text-slate-200">Soglia 6 kW:</strong> fino a <strong>6,6 kW</strong> continui e circa <strong>8,0 kW</strong> per massimo 3 ore prima dello scatto.
                </li>
              </ul>
            </GuideAccordionCard>

            <GuideAccordionCard
              id="edist_sync"
              title="Come si sincronizza con My Home (Firestore)"
              subtitle="Report CSV giornalieri, picchi e Database Unico Firebase"
              icon={ShieldCheck}
              iconColorClass="text-emerald-600 dark:text-emerald-400"
              isOpen={Boolean(q) || Boolean(openCards.edist_sync)}
              onToggle={toggleCard}
            >
              <ul className="space-y-1.5 text-slate-600 dark:text-slate-400 leading-relaxed pt-2">
                <li>
                  <strong className="text-slate-800 dark:text-slate-200">Curve di carico:</strong> richiedi dall&apos;app/portale e-distribuzione il report CSV giornaliero via email.
                </li>
                <li>
                  <strong className="text-slate-800 dark:text-slate-200">Guasti e interruzioni:</strong> controlla eventuali distacchi programmati in app.
                </li>
                <li>
                  <strong className="text-slate-800 dark:text-slate-200">Database Unico Firebase:</strong> consumi, bollette, PDF Vault su Backblaze B2, documenti, tariffe e prodotti sincronizzati direttamente su <span className="font-mono text-sky-700 dark:text-sky-300">gen-lang-client-0721850501</span>.
                </li>
              </ul>
            </GuideAccordionCard>
          </div>

          <GuideAccordionCard
            id="edist_auto"
            title="Automazioni 24/7 — Apps Script & GitHub Actions (0 crediti AI)"
            subtitle="Bollette, consumi CSV, confronto tariffe Octopus e promemoria quotidiani"
            icon={CheckCircle2}
            iconColorClass="text-sky-600 dark:text-sky-400"
            isOpen={Boolean(q) || Boolean(openCards.edist_auto)}
            onToggle={toggleCard}
          >
            <div className="space-y-3 pt-2 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-[11px]">
                <div className="bg-white dark:bg-slate-900/80 border border-emerald-200 dark:border-emerald-500/30 rounded-xl p-3 space-y-1.5">
                  <div className="font-semibold text-emerald-700 dark:text-emerald-300">
                    1. Bollette Luce, Acqua &amp; TARI (Restano in INBOX)
                  </div>
                  <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                    Scansiona PDF, ZIP, CSV, XML FatturaPA, archivia i PDF su cloud e invia avvisi Email + WhatsApp. Le email delle bollette non vengono mai cancellate.
                  </p>
                  <div className="font-mono text-[10px] text-slate-600 dark:text-slate-300 break-all">
                    scripts/sync_gmail_consumi_e_bollette.py · src/utils/gmailSync.ts
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900/80 border border-sky-200 dark:border-sky-500/30 rounded-xl p-3 space-y-1.5">
                  <div className="font-semibold text-sky-700 dark:text-sky-300">
                    2. Consumi Giornalieri kWh (Spostati nel Cestino)
                  </div>
                  <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                    Legge i CSV &quot;Dettaglio curve di carico&quot; da <span className="font-mono">notifichemailped@enel.com</span>, salva i giorni mancanti su Firestore e sposta nel Cestino solo queste email.
                  </p>
                  <div className="font-mono text-[10px] text-slate-600 dark:text-slate-300 break-all">
                    apps-script/sync_consumi_edistribuzione.js
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900/80 border border-amber-200 dark:border-amber-500/30 rounded-xl p-3 space-y-1.5">
                  <div className="font-semibold text-amber-700 dark:text-amber-300">
                    3. Monitor Tariffe vs Octopus 2027 (Email + WhatsApp)
                  </div>
                  <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                    Confronta la Octopus Fissa 24M (<span className="font-mono">0,1595 €/kWh + 6 €/mese</span>) con il mercato e avvisa solo per risparmi &ge; 5 €/anno.
                  </p>
                  <div className="font-mono text-[10px] text-slate-600 dark:text-slate-300 break-all">
                    scripts/check_octopus_tariff.py
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900/80 border border-indigo-200 dark:border-indigo-500/30 rounded-xl p-3 space-y-1.5">
                  <div className="font-semibold text-indigo-700 dark:text-indigo-300">
                    4. Promemoria Casa &amp; Auto (1 volta al giorno)
                  </div>
                  <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                    Legge live scadenze casa e km/batteria Panda EA218ES inviando Email + WhatsApp al mattino.
                  </p>
                  <div className="font-mono text-[10px] text-slate-600 dark:text-slate-300 break-all">
                    apps-script/notifiche_promemoria_giornaliere.js
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <span className="text-[11px] text-slate-600 dark:text-slate-400">
                  Accedi al progetto Google Apps Script oppure usa &quot;Sincronizza Gmail&quot; nell&apos;app.
                </span>
                <a
                  href="https://script.google.com/u/1/home/projects/1Xv8LKzCxqu2n05njAGj9iMZLEETUD-uyUkaSkzThum6FmOStyTFiq5kh/edit"
                  target="_blank"
                  rel="noreferrer"
                  className="w-full sm:w-auto min-h-[44px] md:min-h-[34px] inline-flex items-center justify-center px-3.5 py-2 text-xs font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white dark:bg-emerald-500 dark:text-slate-950 transition-colors whitespace-nowrap shrink-0"
                >
                  Apri Google Apps Script
                </a>
              </div>
            </div>
          </GuideAccordionCard>

          <GuideAccordionCard
            id="edist_senders"
            title="Caselle e oggetti Gmail monitorati ogni 10 minuti"
            subtitle="e-distribuzione, Edison, Octopus Energy, Acegas Acqua & TARI"
            icon={Info}
            iconColorClass="text-slate-500 dark:text-slate-400"
            isOpen={Boolean(q) || Boolean(openCards.edist_senders)}
            onToggle={toggleCard}
          >
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 pt-2 text-[11px]">
              <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2.5 space-y-0.5">
                <div className="font-semibold text-sky-700 dark:text-sky-300">e-distribuzione / Enel</div>
                <div className="font-mono text-[10px] text-slate-800 dark:text-slate-200 break-all">
                  notifichemailped@enel.com
                </div>
                <div className="text-slate-600 dark:text-slate-400">
                  &quot;Dettaglio curve di carico&quot; · CSV/ZIP · Spostata nel Cestino
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2.5 space-y-0.5">
                <div className="font-semibold text-sky-700 dark:text-sky-300">Edison Energia (Luce)</div>
                <div className="font-mono text-[10px] text-slate-800 dark:text-slate-200 break-all">
                  fatturazione@edisonenergia.it
                </div>
                <div className="text-slate-600 dark:text-slate-400">
                  PDF/CSV/XML/Email · Avviso Email+WA · Resta in INBOX
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2.5 space-y-0.5">
                <div className="font-semibold text-emerald-700 dark:text-emerald-300">Octopus Energy (Luce)</div>
                <div className="font-mono text-[10px] text-slate-800 dark:text-slate-200 break-all">
                  octopusenergy.it
                </div>
                <div className="text-slate-600 dark:text-slate-400">
                  PDF/CSV/XML/Email · Avviso Email+WA · Resta in INBOX
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2.5 space-y-0.5">
                <div className="font-semibold text-cyan-700 dark:text-cyan-300">AcegasApsAmga (Acqua)</div>
                <div className="font-mono text-[10px] text-slate-800 dark:text-slate-200 break-all">
                  acegasapsamga.it
                </div>
                <div className="text-slate-600 dark:text-slate-400">
                  &quot;servizio idrico / acquedotto&quot; · Avviso Email+WA · INBOX
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2.5 space-y-0.5">
                <div className="font-semibold text-amber-700 dark:text-amber-300">AcegasApsAmga (TARI)</div>
                <div className="font-mono text-[10px] text-slate-800 dark:text-slate-200 break-all">
                  tassa_rifiuti@acegasapsamga.it
                </div>
                <div className="text-slate-600 dark:text-slate-400">
                  &quot;Avviso di pagamento TARI&quot; · Avviso Email+WA · INBOX
                </div>
              </div>
            </div>
          </GuideAccordionCard>
            </section>
          );
        }

        return null;
      })}

      {!hasAnySection && (
        <div className="bg-white dark:bg-slate-900/75 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-2">
          <Search className="w-7 h-7 text-slate-400 mx-auto" />
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            Nessuna guida corrisponde a &quot;{searchQuery}&quot;
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Prova con termini come offset, ACS, rugiada, VMC, F1, POD o Edison.
          </p>
        </div>
      )}

      <SectionDragOverlay
        dragState={dragState}
        visibleIds={visibleSectionIds}
        sectionMetaMap={sectionMetaMap}
        initialIndex={dragInitialIndexRef.current}
        slotPitch={dragSlotPitch}
        getDragSlotRef={getDragSlotRef}
      />
    </div>
  );
}
