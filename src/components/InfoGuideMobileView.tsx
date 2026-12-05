import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Activity,
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  Droplets,
  ExternalLink,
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
import { triggerHaptic } from '../utils/haptics';

type GuideTab = 'all' | 'neasmart' | 'ariston' | 'edistribuzione' | 'vmc';

const APPS_SCRIPT_PROJECT_URL =
  'https://script.google.com/u/1/home/projects/1Xv8LKzCxqu2n05njAGj9iMZLEETUD-uyUkaSkzThum6FmOStyTFiq5kh/edit';

interface MobileAccordionProps {
  id: string;
  title: string;
  subtitle?: string;
  icon: typeof Thermometer;
  iconColorClass: string;
  isOpen: boolean;
  onToggle: (id: string) => void;
  children: React.ReactNode;
}

function MobileGuideAccordion({
  id,
  title,
  subtitle,
  icon: Icon,
  iconColorClass,
  isOpen,
  onToggle,
  children,
}: MobileAccordionProps) {
  return (
    <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-950/60 overflow-hidden">
      <button
        type="button"
        onClick={() => {
          triggerHaptic('selection');
          onToggle(id);
        }}
        aria-expanded={isOpen}
        className="w-full min-h-[54px] px-3.5 py-3 flex items-center justify-between gap-3 text-left active:bg-slate-100/80 dark:active:bg-slate-900/60 transition-colors"
      >
        <div className="flex items-start gap-2.5 min-w-0">
          <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${iconColorClass}`} />
          <div className="min-w-0">
            <div className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 leading-snug">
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
        <div className="px-3.5 pb-3.5 pt-1 border-t border-slate-200/70 dark:border-slate-800/70">
          {children}
        </div>
      )}
    </div>
  );
}

const QUICK_COPY_ITEMS: Array<{ id: string; label: string; value: string; hint: string }> = [
  { id: 'pod', label: 'POD Contatore (6 kW)', value: 'IT001E11251419', hint: 'Open Meter e-distribuzione' },
  {
    id: 'enel',
    label: 'Email Curve di Carico',
    value: 'notifichemailped@enel.com',
    hint: 'CSV giornaliero · spostata nel Cestino',
  },
  {
    id: 'edison',
    label: 'Fatturazione Edison Luce',
    value: 'fatturazione.edison@intesa.it',
    hint: 'PDF/ZIP · resta in INBOX',
  },
  {
    id: 'tari',
    label: 'TARI AcegasApsAmga',
    value: 'tassa_rifiuti@acegasapsamga.it',
    hint: 'Avviso pagamento · resta in INBOX',
  },
];

export function InfoGuideMobileView() {
  const [activeTab, setActiveTab] = useState<GuideTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const [openCards, setOpenCards] = useState<Record<string, boolean>>({
    nea_home: true,
    nea_room: false,
    nea_settings: true,
    nea_diag: false,
    nea_tips: false,
    ariston_off: true,
    ariston_other: false,
    edist_bands: true,
    edist_sync: false,
    edist_auto: false,
    edist_senders: false,
  });

  // Bottom Thumb-Dock Search Drawer
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const portalRef = useRef<HTMLDivElement | null>(null);
  const resultsScrollRef = useRef<HTMLDivElement | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const touchStartTimeRef = useRef<number>(0);
  const dragAllowedRef = useRef<boolean>(false);

  useEffect(() => {
    const portalEl = portalRef.current;
    if (!portalEl || typeof window === 'undefined') return;
    let rafId: number | null = null;
    const syncViewport = () => {
      rafId = null;
      const vv = window.visualViewport;
      if (!drawerOpen || !vv) {
        portalEl.style.top = '';
        portalEl.style.height = '';
        return;
      }
      portalEl.style.top = `${Math.max(0, Math.round(vv.offsetTop))}px`;
      portalEl.style.height = `${Math.max(240, Math.round(vv.height))}px`;
    };
    const scheduleSync = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(syncViewport);
    };
    syncViewport();
    const vv = window.visualViewport;
    vv?.addEventListener('resize', scheduleSync);
    vv?.addEventListener('scroll', scheduleSync);
    window.addEventListener('resize', scheduleSync);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      vv?.removeEventListener('resize', scheduleSync);
      vv?.removeEventListener('scroll', scheduleSync);
      window.removeEventListener('resize', scheduleSync);
      portalEl.style.top = '';
      portalEl.style.height = '';
    };
  }, [drawerOpen]);

  useEffect(() => {
    if (!drawerOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [drawerOpen]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  function openDrawer() {
    triggerHaptic('light');
    setDrawerOpen(true);
    setDragOffsetY(0);
    setTimeout(() => {
      inputRef.current?.focus();
    }, 60);
  }

  function closeDrawer() {
    inputRef.current?.blur();
    setDrawerOpen(false);
    setDragOffsetY(0);
    setIsDragging(false);
  }

  function handleSwipeStart(e: React.TouchEvent, fromScrollContainer = false) {
    if (e.touches.length !== 1) return;
    if (fromScrollContainer && resultsScrollRef.current && resultsScrollRef.current.scrollTop > 4) {
      dragAllowedRef.current = false;
      return;
    }
    dragAllowedRef.current = true;
    touchStartYRef.current = e.touches[0].clientY;
    touchStartTimeRef.current = Date.now();
  }

  function handleSwipeMove(e: React.TouchEvent, fromScrollContainer = false) {
    if (!dragAllowedRef.current || touchStartYRef.current === null) return;
    if (fromScrollContainer && resultsScrollRef.current && resultsScrollRef.current.scrollTop > 4) {
      dragAllowedRef.current = false;
      setIsDragging(false);
      setDragOffsetY(0);
      return;
    }
    const delta = e.touches[0].clientY - touchStartYRef.current;
    if (delta > 8) {
      setIsDragging(true);
      setDragOffsetY(Math.min(delta, 260));
    } else if (dragOffsetY > 0) {
      setDragOffsetY(0);
    }
  }

  function handleSwipeEnd() {
    if (!dragAllowedRef.current || touchStartYRef.current === null) {
      setIsDragging(false);
      setDragOffsetY(0);
      return;
    }
    const elapsed = Math.max(1, Date.now() - touchStartTimeRef.current);
    const velocity = dragOffsetY / elapsed;
    const shouldClose = dragOffsetY > 44 || (dragOffsetY > 20 && velocity > 0.35);
    touchStartYRef.current = null;
    dragAllowedRef.current = false;
    setIsDragging(false);
    if (shouldClose) closeDrawer();
    else setDragOffsetY(0);
  }

  async function handleCopy(id: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      triggerHaptic('selection');
      setCopiedId(id);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore clipboard restrictions
    }
  }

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
    { id: 'neasmart', label: 'Nea Smart' },
    { id: 'ariston', label: 'Ariston' },
    { id: 'edistribuzione', label: 'Contatore' },
    { id: 'vmc', label: 'VMC' },
  ];

  const hasAnySection = showVmc || showNea || showAriston || showEdist;

  const quickTopicResults = useMemo(() => {
    const topics: Array<{ title: string; subtitle: string; tab: GuideTab; cardId?: string }> = [
      {
        title: 'Offset in K (-2) & Rugiada',
        subtitle: 'Nea Smart 2.0 · Risparmio mezze stagioni e condensa',
        tab: 'neasmart',
        cardId: 'nea_settings',
      },
      {
        title: 'Solo ACS vs OFF Totale',
        subtitle: 'Ariston NET · Spegnere clima senza perdere acqua calda',
        tab: 'ariston',
        cardId: 'ariston_off',
      },
      {
        title: 'Grafico Colori Stanza (Azzurro / Giallo / Viola)',
        subtitle: 'Nea Smart Diagnosi · Lettura asse X/Y',
        tab: 'neasmart',
        cardId: 'nea_diag',
      },
      {
        title: 'Fasce F1 / F2 / F3 & Octopus 0,1595 €/kWh',
        subtitle: 'e-distribuzione · Contatore 6 kW e soglia 8,0 kW',
        tab: 'edistribuzione',
        cardId: 'edist_bands',
      },
      {
        title: 'VMC Velocità Max & Consumi kWh',
        subtitle: 'Ventilazione h24 · Impatto su consumi',
        tab: 'vmc',
      },
      {
        title: 'Email Edison, Enel & TARI monitorate',
        subtitle: 'Apps Script 24/7 & INBOX',
        tab: 'edistribuzione',
        cardId: 'edist_senders',
      },
    ];
    if (!q) return topics;
    return topics.filter((t) => `${t.title} ${t.subtitle}`.toLowerCase().includes(q));
  }, [q]);

  // ==================== PORTALED BOTTOM THUMB-DOCK ====================
  const bottomDockPortalNode = (
    <div
      ref={portalRef}
      className={`md:hidden fixed inset-x-0 ${
        drawerOpen
          ? 'top-0 h-[100dvh] z-[75] flex flex-col justify-end overflow-hidden bg-slate-950/50 backdrop-blur-[2px]'
          : 'bottom-0 z-[70] pointer-events-none'
      }`}
      onClick={(e) => {
        if (drawerOpen && e.target === e.currentTarget) closeDrawer();
      }}
    >
      <div
        className={`w-full pointer-events-auto bg-white/95 dark:bg-slate-950/95 backdrop-blur-xl border-t border-slate-200 dark:border-slate-800 shadow-[0_-10px_30px_-12px_rgba(15,23,42,0.22)] ${
          drawerOpen ? 'rounded-t-3xl flex flex-col max-h-full overflow-hidden' : ''
        }`}
        style={
          drawerOpen && dragOffsetY > 0
            ? {
                transform: `translateY(${dragOffsetY}px)`,
                transition: isDragging ? 'none' : 'transform 200ms ease-out',
              }
            : undefined
        }
        onTouchStart={drawerOpen ? (e) => handleSwipeStart(e, false) : undefined}
        onTouchMove={drawerOpen ? (e) => handleSwipeMove(e, false) : undefined}
        onTouchEnd={drawerOpen ? handleSwipeEnd : undefined}
        onTouchCancel={drawerOpen ? handleSwipeEnd : undefined}
      >
        {drawerOpen && (
          <>
            <div className="pt-2.5 pb-1 flex flex-col items-center shrink-0">
              <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
            </div>

            <div
              ref={resultsScrollRef}
              onTouchStart={(e) => {
                e.stopPropagation();
                handleSwipeStart(e, true);
              }}
              onTouchMove={(e) => {
                e.stopPropagation();
                handleSwipeMove(e, true);
              }}
              onTouchEnd={(e) => {
                e.stopPropagation();
                handleSwipeEnd();
              }}
              className="flex-1 min-h-0 overflow-y-auto px-3 pb-2 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
                {['Offset', 'ACS', 'Rugiada', 'F1', 'VMC', 'Edison', 'POD'].map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      setSearchQuery(chip);
                    }}
                    className="min-h-[36px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200"
                  >
                    {chip}
                  </button>
                ))}
              </div>

              {quickTopicResults.length === 0 ? (
                <div className="py-5 text-center text-xs text-slate-500 dark:text-slate-400">
                  Nessuna sezione rapida trovata, chiudi per filtrare l&apos;intera guida.
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
                  {quickTopicResults.map((topic) => (
                    <button
                      key={topic.title}
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        setActiveTab(topic.tab);
                        if (topic.cardId) {
                          setOpenCards((prev) => ({ ...prev, [topic.cardId!]: true }));
                        }
                        closeDrawer();
                      }}
                      className="w-full min-h-[52px] px-3.5 py-2.5 text-left active:bg-slate-50 dark:active:bg-slate-800/60"
                    >
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        {topic.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {topic.subtitle}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        <div className="px-3 pt-2 pb-[max(0.65rem,env(safe-area-inset-bottom))] flex items-center gap-2">
          {drawerOpen ? (
            <>
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={inputRef}
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cerca: offset, ACS, rugiada, F1..."
                  className="w-full h-11 pl-10 pr-9 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-base text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-sky-500"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Svuota ricerca"
                    className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-slate-400"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                className="min-h-[44px] px-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0"
              >
                Chiudi
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={openDrawer}
              className="w-full min-h-[46px] px-3.5 rounded-2xl bg-slate-100/95 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2.5 text-left active:scale-[0.99] transition-transform"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Search className="w-4 h-4 text-slate-400 shrink-0" />
                <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {searchQuery.trim()
                    ? `Filtro: "${searchQuery.trim()}"`
                    : 'Cerca nella guida: offset, ACS, F1, POD...'}
                </span>
              </span>
              {searchQuery.trim() && (
                <span
                  onClick={(e) => {
                    e.stopPropagation();
                    triggerHaptic('light');
                    setSearchQuery('');
                  }}
                  className="px-2 py-1 rounded-lg bg-white dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 shrink-0"
                >
                  Azzera
                </span>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-4 pb-28">
      {/* ==================== COMPACT MOBILE HEADER ==================== */}
      <div>
        <h1 className="text-[22px] font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-tight">
          Info Utili — Casa
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Nea Smart 2.0 · Ariston NET · Contatore 6 kW · VMC h24
        </p>
      </div>

      {/* ==================== 2x2 SYSTEM ARCHITECTURE BENTO ==================== */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => {
            triggerHaptic('selection');
            setActiveTab('neasmart');
          }}
          className={`text-left rounded-2xl border p-3.5 space-y-1 transition-all active:scale-[0.98] ${
            activeTab === 'neasmart'
              ? 'border-amber-400 dark:border-amber-500/60 bg-amber-50/70 dark:bg-amber-950/25'
              : 'border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90'
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-medium text-amber-700 dark:text-amber-300">
            <span>Stanze (6)</span>
            <Thermometer className="w-3.5 h-3.5" />
          </div>
          <div className="text-sm font-bold text-slate-900 dark:text-slate-100">Nea Smart 2.0</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            Zone, fasce &amp; rugiada
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            triggerHaptic('selection');
            setActiveTab('ariston');
          }}
          className={`text-left rounded-2xl border p-3.5 space-y-1 transition-all active:scale-[0.98] ${
            activeTab === 'ariston'
              ? 'border-rose-400 dark:border-rose-500/60 bg-rose-50/70 dark:bg-rose-950/25'
              : 'border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90'
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-medium text-rose-700 dark:text-rose-300">
            <span>Centrale</span>
            <Power className="w-3.5 h-3.5" />
          </div>
          <div className="text-sm font-bold text-slate-900 dark:text-slate-100">Ariston NET</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            ACS, mandata &amp; OFF
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            triggerHaptic('selection');
            setActiveTab('edistribuzione');
          }}
          className={`text-left rounded-2xl border p-3.5 space-y-1 transition-all active:scale-[0.98] ${
            activeTab === 'edistribuzione'
              ? 'border-sky-400 dark:border-sky-500/60 bg-sky-50/70 dark:bg-sky-950/25'
              : 'border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90'
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-medium text-sky-700 dark:text-sky-300">
            <span>6 kW · POD</span>
            <Zap className="w-3.5 h-3.5" />
          </div>
          <div className="text-sm font-bold text-slate-900 dark:text-slate-100">e-distribuzione</div>
          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate tabular-nums">
            0,1595 €/kWh · Sync 24/7
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            triggerHaptic('selection');
            setActiveTab('vmc');
          }}
          className={`text-left rounded-2xl border p-3.5 space-y-1 transition-all active:scale-[0.98] ${
            activeTab === 'vmc'
              ? 'border-fuchsia-400 dark:border-fuchsia-500/60 bg-fuchsia-50/70 dark:bg-fuchsia-950/25'
              : 'border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90'
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-medium text-fuchsia-700 dark:text-fuchsia-300">
            <span>Ricambio h24</span>
            <Wind className="w-3.5 h-3.5" />
          </div>
          <div className="text-sm font-bold text-slate-900 dark:text-slate-100">VMC Casa</div>
          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate tabular-nums">
            ~20-40 W · Recupero
          </div>
        </button>
      </div>

      {/* ==================== SCROLLABLE SEGMENTED TAB STRIP ==================== */}
      <div className="-mx-4 px-4 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="inline-flex items-center gap-1.5 py-0.5 min-w-max">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  setActiveTab(tab.id);
                }}
                className={`min-h-[42px] px-3.5 py-1.5 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ==================== OVERVIEW NOTE WHEN "TUTTE" ==================== */}
      {!q && activeTab === 'all' && (
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-3.5 flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          <Info className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
          <span>
            <strong className="text-slate-900 dark:text-slate-100">Integrazione:</strong> Nea Smart
            2.0 e Ariston NET usano cloud privati; le accensioni si annotano in Clima &amp; Domotica,
            mentre contatore e bollette si sincronizzano in automatico.
          </span>
        </div>
      )}

      {/* ==================== SECTION: VMC ==================== */}
      {showVmc && (
        <section className="rounded-2xl border border-fuchsia-200 dark:border-fuchsia-500/25 bg-white dark:bg-slate-900/90 p-4 space-y-3">
          <div className="flex items-center gap-2.5 pb-2.5 border-b border-slate-100 dark:border-slate-800">
            <div className="w-9 h-9 rounded-xl bg-fuchsia-50 dark:bg-fuchsia-500/15 flex items-center justify-center text-fuchsia-700 dark:text-fuchsia-300 shrink-0">
              <Wind className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-fuchsia-700 dark:text-fuchsia-300">
                Ricambio d&apos;aria casa · 24/7
              </div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                VMC — Ventilazione Meccanica Controllata
              </h2>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-3 space-y-1">
              <div className="font-semibold text-slate-900 dark:text-slate-100">A cosa serve</div>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                Ricambio d&apos;aria continuo 24 ore su 24: aspira aria umida da bagni e cucina e
                immette aria filtrata riducendo umidità, odori, CO₂ e rischio muffe.
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-3 space-y-1">
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                Recupero di calore
              </div>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                Lo scambiatore trasferisce calore dall&apos;aria uscente a quella entrante: in inverno
                non entra aria gelida e in estate non entra aria bollente.
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-3 space-y-1">
              <div className="font-semibold text-fuchsia-700 dark:text-fuchsia-300">
                Impatto sui kWh
              </div>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                A velocità normale consuma pochissimo (<span className="font-mono">~20–40 W</span>,
                meno di 1 kWh/gg). A velocità massima h24 assorbe molto di più anche a clima spento.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* ==================== SECTION: NEA SMART 2.0 ==================== */}
      {showNea && (
        <section className="rounded-2xl border border-amber-200 dark:border-amber-500/25 bg-white dark:bg-slate-900/90 p-4 space-y-2.5">
          <div className="flex items-center gap-2.5 pb-2.5 border-b border-slate-100 dark:border-slate-800">
            <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-500/15 flex items-center justify-center text-amber-700 dark:text-amber-300 shrink-0">
              <Thermometer className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                Termostati di zona · 6 stanze
              </div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Rehau Nea Smart 2.0
              </h2>
            </div>
          </div>

          <MobileGuideAccordion
            id="nea_home"
            title="Schermata Principale — Zone e simboli"
            subtitle="Temp esterna, Presente/Assenza, +/- override"
            icon={SlidersHorizontal}
            iconColorClass="text-amber-600 dark:text-amber-400"
            isOpen={Boolean(q) || Boolean(openCards.nea_home)}
            onToggle={toggleCard}
          >
            <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed pt-2">
              <li>
                <strong className="text-slate-800 dark:text-slate-200">In alto a sinistra:</strong>{' '}
                temperatura esterna e modalità (sole/fiamma = inverno; fiocco = estate; goccia =
                deumidifica).
              </li>
              <li>
                <strong className="text-slate-800 dark:text-slate-200">In alto a destra:</strong>{' '}
                stato globale (<strong>Presente, Assenza/Vacanza, Party, Standby</strong>).
              </li>
              <li>
                <strong className="text-slate-800 dark:text-slate-200">Righe stanze:</strong>{' '}
                temperatura reale attuale a sinistra e setpoint target a destra con tasti{' '}
                <span className="font-mono">- / +</span> per override immediato.
              </li>
            </ul>
          </MobileGuideAccordion>

          <MobileGuideAccordion
            id="nea_room"
            title="Pagina della singola stanza — Modalità"
            subtitle="Sole, Luna, Orologio, Goccia, Lucchetto"
            icon={Sun}
            iconColorClass="text-sky-600 dark:text-sky-400"
            isOpen={Boolean(q) || Boolean(openCards.nea_room)}
            onToggle={toggleCard}
          >
            <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed pt-2">
              <li className="flex items-start gap-2">
                <Sun className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-slate-800 dark:text-slate-200">Sole (Comfort):</strong>{' '}
                  20,5–21 °C inverno / 25–26 °C estate.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Moon className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-300 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-slate-800 dark:text-slate-200">Luna (Eco):</strong> ridotta
                  entro 1,5–2 °C dal Sole (ideale sul radiante).
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Clock className="w-3.5 h-3.5 text-sky-600 dark:text-sky-300 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-slate-800 dark:text-slate-200">Orologio (Auto):</strong>{' '}
                  segue le fasce orarie settimanali.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Droplets className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-300 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-slate-800 dark:text-slate-200">Goccia (% UR):</strong>{' '}
                  avvia deumidifica o ferma acqua fredda oltre la soglia condensa.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Lock className="w-3.5 h-3.5 text-rose-600 dark:text-rose-300 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-slate-800 dark:text-slate-200">Lucchetto / Mano:</strong>{' '}
                  blocco tasti a muro o modifica manuale attiva.
                </span>
              </li>
            </ul>
          </MobileGuideAccordion>

          <MobileGuideAccordion
            id="nea_settings"
            title="Impostazioni → Offset in K (-2) & Rugiada"
            subtitle="Anticipo spegnimento e compensazione estiva"
            icon={SlidersHorizontal}
            iconColorClass="text-emerald-600 dark:text-emerald-400"
            isOpen={Boolean(q) || Boolean(openCards.nea_settings)}
            onToggle={toggleCard}
          >
            <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed pt-2">
              <li>
                <strong className="text-slate-800 dark:text-slate-200">
                  Offset in K limite riscaldamento (<span className="font-mono">-2</span>):
                </strong>{' '}
                anticipa di <strong>2 °C</strong> lo spegnimento nelle mezze stagioni (es. ferma a
                16 °C esterni invece di 18 °C) evitando sprechi.
              </li>
              <li>
                <strong className="text-slate-800 dark:text-slate-200">
                  Compensazione estiva &amp; rugiada:
                </strong>{' '}
                adatta setpoint oltre 30–32 °C esterni e protegge il pavimento dalla condensa.
              </li>
            </ul>
          </MobileGuideAccordion>

          <MobileGuideAccordion
            id="nea_diag"
            title="Diagnosi → Grafico Stanza (Colori barre)"
            subtitle="Significato Azzurro, Giallo, Viola, Grigio"
            icon={Activity}
            iconColorClass="text-violet-600 dark:text-violet-400"
            isOpen={Boolean(q) || Boolean(openCards.nea_diag)}
            onToggle={toggleCard}
          >
            <div className="space-y-2 pt-2 text-xs">
              <p className="text-slate-600 dark:text-slate-400">
                Asse Y: °C reali · Asse X (00–24): stato valvola nella fascia oraria:
              </p>
              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                <div className="flex items-center gap-2 rounded-xl border border-sky-200 dark:border-sky-500/30 bg-white dark:bg-slate-900 px-2.5 py-2">
                  <span className="w-2.5 h-2.5 rounded-xs bg-sky-500 shrink-0" />
                  <span>
                    <strong className="text-sky-700 dark:text-sky-300">Azzurro:</strong> Eco
                  </span>
                </div>
                <div className="flex items-center gap-2 rounded-xl border border-amber-200 dark:border-amber-400/30 bg-white dark:bg-slate-900 px-2.5 py-2">
                  <span className="w-2.5 h-2.5 rounded-xs bg-amber-400 shrink-0" />
                  <span>
                    <strong className="text-amber-700 dark:text-amber-300">Giallo:</strong> Comfort
                  </span>
                </div>
                <div className="flex items-center gap-2 rounded-xl border border-purple-200 dark:border-purple-400/30 bg-white dark:bg-slate-900 px-2.5 py-2">
                  <span className="w-2.5 h-2.5 rounded-xs bg-purple-500 shrink-0" />
                  <span>
                    <strong className="text-purple-700 dark:text-purple-300">Viola:</strong> Manuale
                  </span>
                </div>
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2">
                  <span className="w-2.5 h-2.5 rounded-xs bg-slate-500 shrink-0" />
                  <span>
                    <strong>Grigio:</strong> Standby
                  </span>
                </div>
              </div>
            </div>
          </MobileGuideAccordion>

          <MobileGuideAccordion
            id="nea_tips"
            title="Consigli pratici per consumare meno"
            subtitle="Continuità radiante e sincronia con Ariston"
            icon={CheckCircle2}
            iconColorClass="text-emerald-600 dark:text-emerald-400"
            isOpen={Boolean(q) || Boolean(openCards.nea_tips)}
            onToggle={toggleCard}
          >
            <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed pt-2">
              <li>
                <strong className="text-slate-800 dark:text-slate-200">
                  Evita accendi-spegni:
                </strong>{' '}
                il 1° giorno di avvio consuma di più; a regime il radiante cala drasticamente.
              </li>
              <li>
                <strong className="text-slate-800 dark:text-slate-200">Cambio stagione:</strong>{' '}
                allinea sempre Inverno/Estate su <strong>entrambe le app</strong>.
              </li>
              <li>
                <strong className="text-slate-800 dark:text-slate-200">Estate &amp; Umidità:</strong>{' '}
                oltre il 60–65% il sistema limita l&apos;acqua fredda anti-condensa.
              </li>
            </ul>
          </MobileGuideAccordion>
        </section>
      )}

      {/* ==================== SECTION: ARISTON NET ==================== */}
      {showAriston && (
        <section className="rounded-2xl border border-rose-200 dark:border-rose-500/25 bg-white dark:bg-slate-900/90 p-4 space-y-2.5">
          <div className="flex items-center gap-2.5 pb-2.5 border-b border-slate-100 dark:border-slate-800">
            <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-500/15 flex items-center justify-center text-rose-700 dark:text-rose-300 shrink-0">
              <Power className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-rose-700 dark:text-rose-300">
                Impianto centrale · Pompa di calore &amp; ACS
              </div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Ariston NET
              </h2>
            </div>
          </div>

          <MobileGuideAccordion
            id="ariston_off"
            title="Spegnere il clima tenendo l'acqua calda"
            subtitle="Solo Acqua Calda (Estate/ACS) vs OFF totale"
            icon={Power}
            iconColorClass="text-rose-600 dark:text-rose-400"
            isOpen={Boolean(q) || Boolean(openCards.ariston_off)}
            onToggle={toggleCard}
          >
            <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed pt-2">
              <li>
                <strong className="text-slate-800 dark:text-slate-200">
                  Solo Acqua Calda (Estate / ACS):
                </strong>{' '}
                spegne riscaldamento e raffrescamento mantenendo doccia e rubinetti caldi.
              </li>
              <li>
                <strong className="text-slate-800 dark:text-slate-200">OFF totale (Standby):</strong>{' '}
                spegne anche l&apos;ACS (solo antigelo). Solo per lunghe assenze.
              </li>
              <li>
                <strong className="text-slate-800 dark:text-slate-200">
                  Inverno / Raffrescamento:
                </strong>{' '}
                alimenta il circuito verso le zone Nea Smart 2.0.
              </li>
            </ul>
          </MobileGuideAccordion>

          <MobileGuideAccordion
            id="ariston_other"
            title="Mandata 32–38 °C, Errori & Profilo ACS"
            subtitle="COP pompa di calore ed Eco vs Comfort"
            icon={Snowflake}
            iconColorClass="text-sky-600 dark:text-sky-400"
            isOpen={Boolean(q) || Boolean(openCards.ariston_other)}
            onToggle={toggleCard}
          >
            <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed pt-2">
              <li>
                <strong className="text-slate-800 dark:text-slate-200">Mandata bassa:</strong> 32–38
                °C su radiante garantisce massima efficienza (COP).
              </li>
              <li>
                <strong className="text-slate-800 dark:text-slate-200">Profilo ACS:</strong>{' '}
                <em>Eco</em> scalda su fascia/richiesta; <em>Comfort</em> mantiene il bollitore
                sempre caldo.
              </li>
              <li>
                <strong className="text-slate-800 dark:text-slate-200">Notifiche errori:</strong>{' '}
                segnalazione immediata su pressione impianto o blocchi.
              </li>
            </ul>
          </MobileGuideAccordion>
        </section>
      )}

      {/* ==================== SECTION: E-DISTRIBUZIONE & QUICK COPY ==================== */}
      {showEdist && (
        <section className="rounded-2xl border border-sky-200 dark:border-sky-500/25 bg-white dark:bg-slate-900/90 p-4 space-y-2.5">
          <div className="flex items-center gap-2.5 pb-2.5 border-b border-slate-100 dark:border-slate-800">
            <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-500/15 flex items-center justify-center text-sky-700 dark:text-sky-300 shrink-0">
              <Zap className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-mono text-sky-700 dark:text-sky-300 tabular-nums">
                POD IT001E11251419 · 6,0 kW
              </div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                e-distribuzione &amp; Caselle Gmail
              </h2>
            </div>
          </div>

          {/* One-Tap Copy Hardware & Gmail Cards */}
          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 divide-y divide-slate-200/70 dark:divide-slate-800/80 overflow-hidden">
            {QUICK_COPY_ITEMS.map((item) => {
              const isCopied = copiedId === item.id;
              return (
                <div
                  key={item.id}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {item.label}
                    </div>
                    <div className="text-xs font-mono font-bold text-slate-900 dark:text-slate-100 truncate">
                      {item.value}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                      {item.hint}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopy(item.id, item.value)}
                    aria-label={`Copia ${item.label}`}
                    className={`min-h-[38px] px-2.5 rounded-xl text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 transition-colors ${
                      isCopied
                        ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{isCopied ? 'Copiato' : 'Copia'}</span>
                  </button>
                </div>
              );
            })}
          </div>

          <MobileGuideAccordion
            id="edist_bands"
            title="Fasce F1 / F2 / F3 & Soglia 6 kW"
            subtitle="Octopus Monoraria 0,1595 €/kWh · picco 8,0 kW (3h)"
            icon={Activity}
            iconColorClass="text-sky-600 dark:text-sky-400"
            isOpen={Boolean(q) || Boolean(openCards.edist_bands)}
            onToggle={toggleCard}
          >
            <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed pt-2 tabular-nums">
              <li>
                <strong className="text-slate-800 dark:text-slate-200">F1 (punta):</strong> Lun–Ven
                08:00–19:00.
              </li>
              <li>
                <strong className="text-slate-800 dark:text-slate-200">F2 (intermedia):</strong>{' '}
                Lun–Ven 07–08 e 19–23; Sabato 07–23.
              </li>
              <li>
                <strong className="text-slate-800 dark:text-slate-200">F3 (fuori punta):</strong>{' '}
                Lun–Sab 23–07; Domenica e festivi h24.
              </li>
              <li>
                <strong className="text-slate-800 dark:text-slate-200">Tariffa Octopus Fissa:</strong>{' '}
                <span className="font-mono text-emerald-700 dark:text-emerald-300">
                  0,1595 €/kWh
                </span>{' '}
                + 6 €/mese.
              </li>
              <li>
                <strong className="text-slate-800 dark:text-slate-200">Soglia 6 kW:</strong> fino a{' '}
                <strong>6,6 kW</strong> continui e <strong>8,0 kW</strong> fino a 3h.
              </li>
            </ul>
          </MobileGuideAccordion>

          <MobileGuideAccordion
            id="edist_sync"
            title="Database Unico Firebase & CSV Giornalieri"
            subtitle="Progetto gen-lang-client-0721850501 e Vault su B2"
            icon={ShieldCheck}
            iconColorClass="text-emerald-600 dark:text-emerald-400"
            isOpen={Boolean(q) || Boolean(openCards.edist_sync)}
            onToggle={toggleCard}
          >
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed pt-2">
              Consumi, bollette, PDF su Backblaze B2, documenti, tariffe e promemoria si
              sincronizzano in automatico sul progetto Firebase{' '}
              <span className="font-mono text-sky-700 dark:text-sky-300">
                gen-lang-client-0721850501
              </span>
              .
            </p>
          </MobileGuideAccordion>

          <MobileGuideAccordion
            id="edist_auto"
            title="Automazioni 24/7 (Apps Script + Failover)"
            subtitle="Bollette INBOX, CSV Enel, Promemoria & Monitor Tariffe"
            icon={CheckCircle2}
            iconColorClass="text-sky-600 dark:text-sky-400"
            isOpen={Boolean(q) || Boolean(openCards.edist_auto)}
            onToggle={toggleCard}
          >
            <div className="space-y-2.5 pt-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              <div>
                <strong className="text-emerald-700 dark:text-emerald-300">1. Bollette:</strong>{' '}
                scansiona PDF/ZIP/XML, archivia su B2 e invia Email + WhatsApp (mai spostate da INBOX).
              </div>
              <div>
                <strong className="text-sky-700 dark:text-sky-300">2. Consumi kWh:</strong>{' '}
                importa i CSV e-distribuzione e sposta nel Cestino solo queste email.
              </div>
              <div>
                <strong className="text-amber-700 dark:text-amber-300">3. Tariffe Octopus:</strong>{' '}
                avvisa solo per risparmi ≥ 5 €/anno rispetto a 0,1595 €/kWh.
              </div>
              <div>
                <strong className="text-indigo-700 dark:text-indigo-300">4. Promemoria:</strong>{' '}
                controllo quotidiano casa + Panda EA218ES con failover automatico GitHub Actions.
              </div>
              <a
                href={APPS_SCRIPT_PROJECT_URL}
                target="_blank"
                rel="noreferrer"
                className="min-h-[44px] w-full inline-flex items-center justify-center gap-1.5 px-4 rounded-xl bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950 font-semibold text-xs"
              >
                <span>Apri Google Apps Script</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </MobileGuideAccordion>

          <MobileGuideAccordion
            id="edist_senders"
            title="Altri domini Gmail monitorati (Octopus & Acqua)"
            subtitle="octopusenergy.it e acegasapsamga.it"
            icon={AlertCircle}
            iconColorClass="text-slate-500 dark:text-slate-400"
            isOpen={Boolean(q) || Boolean(openCards.edist_senders)}
            onToggle={toggleCard}
          >
            <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400 pt-2">
              <li>
                <strong className="text-emerald-700 dark:text-emerald-300">Octopus Energy:</strong>{' '}
                <span className="font-mono">octopusenergy.it</span> (Luce dal 2027 · INBOX).
              </li>
              <li>
                <strong className="text-cyan-700 dark:text-cyan-300">Acqua Acegas:</strong>{' '}
                <span className="font-mono">acegasapsamga.it</span> (Servizio idrico · INBOX).
              </li>
            </ul>
          </MobileGuideAccordion>
        </section>
      )}

      {!hasAnySection && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-8 text-center space-y-2">
          <Search className="w-7 h-7 text-slate-400 mx-auto" />
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            Nessuna guida corrisponde a &quot;{searchQuery}&quot;
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Prova con offset, ACS, rugiada, VMC, F1, POD o Edison.
          </p>
        </div>
      )}

      {typeof document !== 'undefined' ? createPortal(bottomDockPortalNode, document.body) : null}
    </div>
  );
}
