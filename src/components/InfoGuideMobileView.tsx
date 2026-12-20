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
  Layers,
  LayoutGrid,
  List,
  Lock,
  Moon,
  Power,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Snowflake,
  Sun,
  Tag,
  Thermometer,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import {
  getAppSettings,
  subscribeAppSettings,
  updateAppSettings,
} from '../utils/appSettings';
import { triggerHaptic } from '../utils/haptics';
import { scheduleResetLockedMobileViewportScroll } from '../utils/mobileKeyboardScroll';
import { SwipeableSheet } from './SwipeableSheet';

type GuideTab = 'all' | 'neasmart' | 'ariston' | 'edistribuzione' | 'vmc';
type InfoMobileLayoutMode = 'grid' | 'list';
type InfoArtKind = 'neasmart' | 'ariston' | 'edistribuzione' | 'vmc';

const INFO_MOBILE_LAYOUT_KEY = 'myhome_info_mobile_layout_v1';
const INFO_MOBILE_SHOW_KPI_KEY = 'myhome_info_mobile_show_kpi_v1';

const APPS_SCRIPT_PROJECT_URL =
  'https://script.google.com/u/1/home/projects/1Xv8LKzCxqu2n05njAGj9iMZLEETUD-uyUkaSkzThum6FmOStyTFiq5kh/edit';

function readStoredLayout(key: string): InfoMobileLayoutMode {
  if (typeof window === 'undefined') return 'grid';
  try {
    return window.localStorage.getItem(key) === 'list' ? 'list' : 'grid';
  } catch {
    return 'grid';
  }
}

function readStoredBool(key: string, defaultValue: boolean): boolean {
  if (typeof window === 'undefined') return defaultValue;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
    return defaultValue;
  } catch {
    return defaultValue;
  }
}

const CARD_SURFACE_NEUTRAL =
  'border-slate-200/95 dark:border-spesa-border-strong/85 bg-white dark:bg-spesa-card/95 shadow-[0_4px_12px_-3px_rgba(15,23,42,0.09),0_1px_3px_0_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.92)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.52),0_1px_3px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.09)]';

const CARD_SURFACE_AMBER =
  'border-amber-400/80 dark:border-amber-400/45 bg-gradient-to-b from-amber-50/90 to-amber-100/45 dark:from-amber-950/40 dark:to-amber-900/45 shadow-[0_5px_14px_-3px_rgba(245,158,11,0.15),0_1px_3px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(253,230,138,0.14)]';

const CARD_SURFACE_ROSE =
  'border-rose-400/75 dark:border-rose-400/45 bg-gradient-to-b from-rose-50/90 to-rose-100/45 dark:from-rose-950/40 dark:to-rose-900/45 shadow-[0_5px_14px_-3px_rgba(244,63,94,0.15),0_1px_3px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(253,164,175,0.14)]';

const CARD_SURFACE_SKY =
  'border-sky-400/75 dark:border-sky-400/45 bg-gradient-to-b from-sky-50/90 to-sky-100/45 dark:from-sky-950/40 dark:to-sky-900/45 shadow-[0_5px_14px_-3px_rgba(14,165,233,0.15),0_1px_3px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(125,211,252,0.14)]';

const CARD_SURFACE_FUCHSIA =
  'border-fuchsia-400/75 dark:border-fuchsia-400/45 bg-gradient-to-b from-fuchsia-50/90 to-fuchsia-100/45 dark:from-fuchsia-950/40 dark:to-fuchsia-900/45 shadow-[0_5px_14px_-3px_rgba(217,70,239,0.15),0_1px_3px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(240,171,252,0.14)]';

const InfoGuideMetricArt = React.memo(function InfoGuideMetricArt({
  kind,
  className = 'w-11 h-11',
}: {
  kind: InfoArtKind;
  className?: string;
}) {
  const renderArt = () => {
    switch (kind) {
      case 'neasmart':
        return (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#fef3c7" stroke="#d97706" strokeWidth="1.3" />
            <rect
              x="17.8"
              y="11.5"
              width="4.4"
              height="12.5"
              rx="2.2"
              fill="#fffbeb"
              stroke="#b45309"
              strokeWidth="1.2"
            />
            <circle cx="20" cy="25.2" r="3.6" fill="#f59e0b" stroke="#b45309" strokeWidth="1.2" />
            <path d="M20 16.5 V24" stroke="#d97706" strokeWidth="1.7" strokeLinecap="round" />
          </>
        );
      case 'ariston':
        return (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#ffe4e6" stroke="#e11d48" strokeWidth="1.3" />
            <path
              d="M20 11.8 C23.2 15.6 25.5 18.2 25.5 21.5 C25.5 24.8 23 27.3 20 27.3 C17 27.3 14.5 24.8 14.5 21.5 C14.5 18.2 16.8 15.6 20 11.8 Z"
              fill="#fb7185"
              stroke="#be123c"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <circle cx="20" cy="22.4" r="2.2" fill="#fff1f2" />
          </>
        );
      case 'vmc':
        return (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#fae8ff" stroke="#c026d3" strokeWidth="1.3" />
            <path
              d="M12.5 17.2 H22.5 C24.4 17.2 25.5 15.9 25.5 14.6 C25.5 13.3 24.2 12.4 22.8 12.7"
              fill="none"
              stroke="#a21caf"
              strokeWidth="1.7"
              strokeLinecap="round"
            />
            <path
              d="M11.5 20.6 H26 C27.4 20.6 28.2 21.7 28 22.9 C27.8 24.1 26.6 24.8 25.3 24.5"
              fill="none"
              stroke="#c026d3"
              strokeWidth="1.7"
              strokeLinecap="round"
            />
            <path
              d="M13.5 24.2 H21.2 C22.5 24.2 23.4 25.2 23.2 26.3"
              fill="none"
              stroke="#a21caf"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </>
        );
      case 'edistribuzione':
      default:
        return (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.3" />
            <path
              d="M21.2 11.8 L14.5 21 H20 L18.8 28.2 L25.5 19 H20 Z"
              fill="#38bdf8"
              stroke="#0369a1"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
          </>
        );
    }
  };

  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      {renderArt()}
    </svg>
  );
});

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
    <div className="rounded-2xl border border-slate-200/90 dark:border-spesa-border bg-slate-50/75 dark:bg-spesa-canvas/65 overflow-hidden">
      <button
        type="button"
        onClick={() => {
          triggerHaptic('selection');
          onToggle(id);
        }}
        aria-expanded={isOpen}
        className="w-full min-h-[54px] px-3.5 py-3 flex items-center justify-between gap-3 text-left active:bg-slate-100/80 dark:active:bg-spesa-subtle/60 transition-colors"
      >
        <div className="flex items-start gap-2.5 min-w-0">
          <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${iconColorClass}`} />
          <div className="min-w-0">
            <div className="text-[13px] font-semibold text-slate-900 dark:text-stone-100 leading-snug">
              {title}
            </div>
            {subtitle && !isOpen && (
              <div className="text-[11px] text-slate-500 dark:text-stone-400 truncate mt-0.5">
                {subtitle}
              </div>
            )}
          </div>
        </div>
        <ChevronDown
          className={`w-4 h-4 text-slate-400 dark:text-stone-400 shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div className="px-3.5 pb-3.5 pt-1 border-t border-slate-200/70 dark:border-spesa-border">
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

const TAB_LABELS: Record<GuideTab, string> = {
  all: 'Tutte',
  neasmart: 'Nea Smart',
  ariston: 'Ariston',
  edistribuzione: 'Contatore',
  vmc: 'VMC',
};

const ALL_ACCORDION_IDS = [
  'nea_home',
  'nea_room',
  'nea_settings',
  'nea_diag',
  'nea_tips',
  'ariston_off',
  'ariston_other',
  'edist_bands',
  'edist_sync',
  'edist_auto',
  'edist_senders',
] as const;

export function InfoGuideMobileView() {
  const [activeTab, setActiveTab] = useState<GuideTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [quickCopyOpen, setQuickCopyOpen] = useState(false);

  const [layoutMode, setLayoutMode] = useState<InfoMobileLayoutMode>(
    () => getAppSettings().infoMobileLayout
  );
  const [showKpis, setShowKpis] = useState<boolean>(
    () => getAppSettings().infoMobileShowKpis
  );
  const layoutModeRef = useRef(layoutMode);
  layoutModeRef.current = layoutMode;
  const showKpisRef = useRef(showKpis);
  showKpisRef.current = showKpis;

  useEffect(() => {
    return subscribeAppSettings((next) => {
      if (next.infoMobileLayout !== layoutModeRef.current) {
        setLayoutMode(next.infoMobileLayout);
      }
      if (next.infoMobileShowKpis !== showKpisRef.current) {
        setShowKpis(next.infoMobileShowKpis);
      }
    });
  }, []);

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

  // Bottom Liquid-Glass Search Capsule & Swipeable Drawer
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const idleFormRef = useRef<HTMLFormElement | null>(null);
  const portalRef = useRef<HTMLDivElement | null>(null);
  const resultsScrollRef = useRef<HTMLDivElement | null>(null);
  const idleTapStartRef = useRef<{ x: number; y: number } | null>(null);
  const lastTouchActivateRef = useRef(0);
  const touchStartYRef = useRef<number | null>(null);
  const touchStartTimeRef = useRef<number>(0);
  const dragAllowedRef = useRef<boolean>(false);

  const toggleLayoutMode = (next: InfoMobileLayoutMode) => {
    triggerHaptic('selection');
    setLayoutMode(next);
    try {
      window.localStorage.setItem(INFO_MOBILE_LAYOUT_KEY, next);
    } catch {
      // ignore storage quota errors
    }
    updateAppSettings({ infoMobileLayout: next });
  };

  const toggleShowKpis = () => {
    triggerHaptic('selection');
    setShowKpis((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(INFO_MOBILE_SHOW_KPI_KEY, String(next));
      } catch {
        // ignore
      }
      updateAppSettings({ infoMobileShowKpis: next });
      return next;
    });
  };

  // Android back gesture closes active overlay
  const overlayOpen = Boolean(drawerOpen || settingsOpen || quickCopyOpen);
  const wasOverlayOpenRef = useRef(false);
  const closedByPopstateRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (overlayOpen && !wasOverlayOpenRef.current) {
      wasOverlayOpenRef.current = true;
      closedByPopstateRef.current = false;
      try {
        window.history.pushState({ myhomeInfoMobileOverlay: true }, '');
      } catch {
        // ignore
      }
    } else if (!overlayOpen && wasOverlayOpenRef.current) {
      wasOverlayOpenRef.current = false;
      scheduleResetLockedMobileViewportScroll();
      if (!closedByPopstateRef.current && window.history.state?.myhomeInfoMobileOverlay) {
        try {
          window.history.back();
        } catch {
          // ignore
        }
      }
      closedByPopstateRef.current = false;
    }
  }, [overlayOpen]);

  useEffect(() => {
    if (!overlayOpen || typeof window === 'undefined') return;
    const onPopState = () => {
      closedByPopstateRef.current = true;
      if (quickCopyOpen) {
        setQuickCopyOpen(false);
      } else if (settingsOpen) {
        setSettingsOpen(false);
      } else if (drawerOpen) {
        inputRef.current?.blur();
        setDrawerOpen(false);
        setDragOffsetY(0);
        setIsDragging(false);
      }
      scheduleResetLockedMobileViewportScroll();
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [overlayOpen, quickCopyOpen, settingsOpen, drawerOpen]);

  useEffect(() => {
    const portalEl = portalRef.current;
    if (!portalEl) return;

    if (!drawerOpen) {
      portalEl.style.top = '';
      portalEl.style.height = '';
      delete portalEl.dataset.kb;
      return;
    }

    const vv = window.visualViewport;
    if (!vv) return;

    let rafId: number | null = null;
    const applyViewport = () => {
      rafId = null;
      const top = Math.max(0, Math.round(vv.offsetTop));
      const height = Math.max(220, Math.round(vv.height));
      portalEl.style.top = `${top}px`;
      portalEl.style.height = `${height}px`;
      portalEl.dataset.kb = window.innerHeight - vv.height > 100 ? '1' : '0';
    };

    const scheduleSync = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(applyViewport);
    };

    applyViewport();
    const settleTimers = [120, 320].map((ms) => window.setTimeout(scheduleSync, ms));
    vv.addEventListener('resize', scheduleSync);
    vv.addEventListener('scroll', scheduleSync);
    window.addEventListener('resize', scheduleSync);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      settleTimers.forEach((t) => window.clearTimeout(t));
      vv.removeEventListener('resize', scheduleSync);
      vv.removeEventListener('scroll', scheduleSync);
      window.removeEventListener('resize', scheduleSync);
      portalEl.style.top = '';
      portalEl.style.height = '';
      delete portalEl.dataset.kb;
    };
  }, [drawerOpen]);

  // First-tap instant focus on iOS
  useEffect(() => {
    const formEl = idleFormRef.current;
    if (!formEl || drawerOpen) return;

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      idleTapStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    };

    const handleTouchEnd = (e: TouchEvent) => {
      const start = idleTapStartRef.current;
      idleTapStartRef.current = null;
      if (!start || e.changedTouches.length === 0) return;
      const touch = e.changedTouches[0];
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      if (dx * dx + dy * dy > 16 * 16) return;

      const target = e.target as HTMLElement | null;
      if (target?.closest('button[data-bar-action="true"]')) return;

      e.preventDefault();
      lastTouchActivateRef.current = Date.now();
      triggerHaptic('light');
      setDrawerOpen(true);
      inputRef.current?.focus({ preventScroll: true });
    };

    const handleTouchCancel = () => {
      idleTapStartRef.current = null;
    };

    formEl.addEventListener('touchstart', handleTouchStart, { passive: true });
    formEl.addEventListener('touchend', handleTouchEnd, { passive: false });
    formEl.addEventListener('touchcancel', handleTouchCancel, { passive: true });
    return () => {
      formEl.removeEventListener('touchstart', handleTouchStart);
      formEl.removeEventListener('touchend', handleTouchEnd);
      formEl.removeEventListener('touchcancel', handleTouchCancel);
    };
  }, [drawerOpen]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  function activateDrawerFromClick(e: React.MouseEvent<HTMLFormElement>) {
    if (drawerOpen) return;
    if (Date.now() - lastTouchActivateRef.current < 450) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button[data-bar-action="true"]')) return;
    triggerHaptic('light');
    setDrawerOpen(true);
    inputRef.current?.focus({ preventScroll: true });
  }

  function closeDrawer() {
    inputRef.current?.blur();
    setDrawerOpen(false);
    setDragOffsetY(0);
    setIsDragging(false);
    scheduleResetLockedMobileViewportScroll();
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

  function handleSearchFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    closeDrawer();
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

  function setAllAccordions(open: boolean) {
    triggerHaptic('selection');
    const next: Record<string, boolean> = {};
    ALL_ACCORDION_IDS.forEach((k) => {
      next[k] = open;
    });
    setOpenCards(next);
  }

  const q = searchQuery.trim().toLowerCase();
  const hasActiveFilter = activeTab !== 'all' || Boolean(q);
  const activeFilterBadgeCount = (activeTab !== 'all' ? 1 : 0) + (q ? 1 : 0);

  const matchesKeyword = useMemo(() => {
    return (keywords: string) => {
      if (!q) return true;
      return keywords.toLowerCase().includes(q);
    };
  }, [q]);

  const showVmc =
    (activeTab === 'all' || activeTab === 'vmc') &&
    matchesKeyword(
      'vmc ventilazione meccanica controllata ricambio aria calore umidità condensa kwh velocità ventole 20-40 w filtri sportelli vano caldaia terrazza est'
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

  const heroSystemCards = useMemo(
    () => [
      {
        id: 'neasmart' as GuideTab,
        art: 'neasmart' as InfoArtKind,
        cornerLabel: activeTab === 'neasmart' ? 'Attivo' : '6 stanze',
        cornerClass:
          activeTab === 'neasmart'
            ? 'border-amber-300/80 bg-amber-100/90 text-amber-900 dark:border-amber-400/35 dark:bg-amber-500/20 dark:text-amber-200'
            : 'border-amber-200/80 bg-amber-50/90 text-amber-800 dark:border-amber-400/30 dark:bg-amber-500/15 dark:text-amber-200',
        surfaceClass: activeTab === 'neasmart' ? CARD_SURFACE_AMBER : CARD_SURFACE_NEUTRAL,
        title: 'Nea Smart 2.0',
        value: 'Termostati',
        subtitle: 'Zone, fasce & rugiada',
        subToneClass: 'text-amber-700 dark:text-amber-300',
      },
      {
        id: 'ariston' as GuideTab,
        art: 'ariston' as InfoArtKind,
        cornerLabel: activeTab === 'ariston' ? 'Attivo' : 'Centrale',
        cornerClass:
          activeTab === 'ariston'
            ? 'border-rose-300/80 bg-rose-100/90 text-rose-900 dark:border-rose-400/35 dark:bg-rose-500/20 dark:text-rose-200'
            : 'border-rose-200/80 bg-rose-50/90 text-rose-800 dark:border-rose-400/30 dark:bg-rose-500/15 dark:text-rose-200',
        surfaceClass: activeTab === 'ariston' ? CARD_SURFACE_ROSE : CARD_SURFACE_NEUTRAL,
        title: 'Ariston NET',
        value: 'Pompa & ACS',
        subtitle: 'Mandata 32–38°C & OFF',
        subToneClass: 'text-rose-700 dark:text-rose-300',
      },
      {
        id: 'edistribuzione' as GuideTab,
        art: 'edistribuzione' as InfoArtKind,
        cornerLabel: activeTab === 'edistribuzione' ? 'Attivo' : '6 kW',
        cornerClass:
          activeTab === 'edistribuzione'
            ? 'border-sky-300/80 bg-sky-100/90 text-sky-900 dark:border-sky-400/35 dark:bg-sky-500/20 dark:text-sky-200'
            : 'border-sky-200/80 bg-sky-50/90 text-sky-800 dark:border-sky-400/30 dark:bg-sky-500/15 dark:text-sky-200',
        surfaceClass: activeTab === 'edistribuzione' ? CARD_SURFACE_SKY : CARD_SURFACE_NEUTRAL,
        title: 'e-distribuzione',
        value: '0,1595 €/kWh',
        subtitle: 'POD · Fasce · Sync 24/7',
        subToneClass: 'text-sky-700 dark:text-sky-300',
      },
      {
        id: 'vmc' as GuideTab,
        art: 'vmc' as InfoArtKind,
        cornerLabel: activeTab === 'vmc' ? 'Attivo' : 'h24',
        cornerClass:
          activeTab === 'vmc'
            ? 'border-fuchsia-300/80 bg-fuchsia-100/90 text-fuchsia-900 dark:border-fuchsia-400/35 dark:bg-fuchsia-500/20 dark:text-fuchsia-200'
            : 'border-fuchsia-200/80 bg-fuchsia-50/90 text-fuchsia-800 dark:border-fuchsia-400/30 dark:bg-fuchsia-500/15 dark:text-fuchsia-200',
        surfaceClass: activeTab === 'vmc' ? CARD_SURFACE_FUCHSIA : CARD_SURFACE_NEUTRAL,
        title: 'VMC Casa',
        value: '~20–40 W',
        subtitle: 'Ricambio & recupero',
        subToneClass: 'text-fuchsia-700 dark:text-fuchsia-300',
      },
    ],
    [activeTab]
  );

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

  function handleResetFilters() {
    triggerHaptic('selection');
    setActiveTab('all');
    setSearchQuery('');
  }

  // ==================== SETTINGS & VIEW SHEET (z-[80]) ====================
  const settingsSheetNode = settingsOpen ? (
    <SwipeableSheet
      mobileBreakpoint="md"
      portal
      onDismiss={() => setSettingsOpen(false)}
      backdropClassName="fixed inset-0 z-[80] flex items-end justify-center bg-stone-950/60 backdrop-blur-[2px] animate-sheet-backdrop-in"
      sheetClassName="w-full max-w-lg max-h-[85dvh] flex flex-col bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong rounded-t-3xl px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 shadow-2xl animate-sheet-slide-up"
      ariaLabel="Vista e impostazioni guida Info Utili"
    >
      <div className="w-10 h-1.5 bg-slate-300 dark:bg-spesa-strong rounded-full mx-auto shrink-0" />
      <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-spesa-border">
        <h3 className="text-base font-bold text-slate-900 dark:text-stone-50">
          Vista &amp; Impostazioni
        </h3>
        <button
          type="button"
          onClick={() => setSettingsOpen(false)}
          aria-label="Chiudi impostazioni"
          className="w-10 h-10 -mr-1.5 inline-flex items-center justify-center rounded-xl text-slate-500 dark:text-stone-400"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="space-y-4 overflow-y-auto overscroll-contain" data-no-sheet-swipe="true">
        <div className="space-y-1.5">
          <div className="px-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-stone-400">
            Layout schede impianti
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => toggleLayoutMode('grid')}
              className={`min-h-[46px] px-3.5 rounded-2xl border flex items-center justify-center gap-2 text-xs font-semibold transition-colors ${
                layoutMode === 'grid'
                  ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-400/70 dark:border-emerald-400/50 text-emerald-900 dark:text-emerald-100'
                  : 'bg-slate-50 dark:bg-spesa-canvas/65 border-slate-200 dark:border-spesa-border text-slate-700 dark:text-stone-300'
              }`}
            >
              <LayoutGrid className="w-4 h-4 shrink-0" />
              <span>Griglia</span>
            </button>
            <button
              type="button"
              onClick={() => toggleLayoutMode('list')}
              className={`min-h-[46px] px-3.5 rounded-2xl border flex items-center justify-center gap-2 text-xs font-semibold transition-colors ${
                layoutMode === 'list'
                  ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-400/70 dark:border-emerald-400/50 text-emerald-900 dark:text-emerald-100'
                  : 'bg-slate-50 dark:bg-spesa-canvas/65 border-slate-200 dark:border-spesa-border text-slate-700 dark:text-stone-300'
              }`}
            >
              <List className="w-4 h-4 shrink-0" />
              <span>Elenco</span>
            </button>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={showKpis}
          onClick={toggleShowKpis}
          className="w-full min-h-[52px] px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-spesa-border bg-slate-50 dark:bg-spesa-canvas/65 flex items-center justify-between gap-3 text-left"
        >
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900 dark:text-stone-100">
              Mostra schede impianti
            </div>
            <div className="text-[11px] text-slate-500 dark:text-stone-400">
              Nea Smart 2.0, Ariston NET, e-distribuzione e VMC
            </div>
          </div>
          <span
            aria-hidden="true"
            className={`relative inline-flex h-6 w-11 shrink-0 rounded-full p-0.5 transition-colors ${
              showKpis ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-spesa-strong'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                showKpis ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </span>
        </button>

        <div className="space-y-1.5">
          <div className="px-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-stone-400">
            Sezione attiva
          </div>
          <div className="flex flex-wrap gap-1.5">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setActiveTab(tab.id);
                    setSettingsOpen(false);
                  }}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-stone-950'
                      : 'bg-slate-100 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-1 border-t border-slate-100 dark:border-spesa-border space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setAllAccordions(true);
                setSettingsOpen(false);
              }}
              className="min-h-[44px] px-3 rounded-2xl border border-slate-200 dark:border-spesa-border bg-slate-50 dark:bg-spesa-canvas/65 text-xs font-semibold text-slate-800 dark:text-stone-100"
            >
              Espandi schede
            </button>
            <button
              type="button"
              onClick={() => {
                setAllAccordions(false);
                setSettingsOpen(false);
              }}
              className="min-h-[44px] px-3 rounded-2xl border border-slate-200 dark:border-spesa-border bg-slate-50 dark:bg-spesa-canvas/65 text-xs font-semibold text-slate-800 dark:text-stone-100"
            >
              Comprimi schede
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setSettingsOpen(false);
              setQuickCopyOpen(true);
            }}
            className="w-full min-h-[46px] px-3.5 rounded-2xl border border-slate-200 dark:border-spesa-border bg-slate-50 dark:bg-spesa-canvas/65 flex items-center gap-3 text-xs font-semibold text-slate-800 dark:text-stone-100"
          >
            <Copy className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>Copia rapida POD &amp; email Gmail</span>
          </button>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={() => {
                handleResetFilters();
                setSettingsOpen(false);
              }}
              className="w-full min-h-[46px] px-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-500/35 flex items-center justify-center gap-2 text-xs font-semibold text-rose-700 dark:text-rose-300"
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              <span>Mostra tutte le sezioni</span>
            </button>
          )}
        </div>
      </div>
    </SwipeableSheet>
  ) : null;

  // ==================== QUICK COPY POD & GMAIL SHEET (z-[80]) ====================
  const quickCopySheetNode = quickCopyOpen ? (
    <SwipeableSheet
      mobileBreakpoint="md"
      portal
      onDismiss={() => setQuickCopyOpen(false)}
      backdropClassName="fixed inset-0 z-[80] flex items-end justify-center bg-stone-950/60 backdrop-blur-[2px] animate-sheet-backdrop-in"
      sheetClassName="w-full max-w-lg max-h-[85dvh] flex flex-col bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong rounded-t-3xl shadow-2xl overflow-hidden animate-sheet-slide-up"
      ariaLabel="Copia rapida POD e caselle email"
    >
      <div className="w-10 h-1.5 bg-slate-300 dark:bg-spesa-strong rounded-full mx-auto mt-2.5 shrink-0" />
      <div className="px-4 py-3.5 border-b border-slate-100 dark:border-spesa-border flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <h3 className="text-base font-bold text-slate-900 dark:text-stone-50 truncate">
            Codici &amp; Indirizzi Rapidi
          </h3>
          <p className="text-xs text-slate-500 dark:text-stone-400">
            POD contatore e caselle Gmail monitorate
          </p>
        </div>
        <button
          type="button"
          onClick={() => setQuickCopyOpen(false)}
          aria-label="Chiudi finestra copia rapida"
          className="w-10 h-10 -mr-1.5 inline-flex items-center justify-center rounded-xl text-slate-500 dark:text-stone-400 shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] overflow-y-auto space-y-3.5" data-no-sheet-swipe="true">
        <div className="rounded-2xl border border-slate-200/80 dark:border-spesa-border bg-slate-50/75 dark:bg-spesa-canvas/65 divide-y divide-slate-200/70 dark:divide-spesa-border overflow-hidden">
          {QUICK_COPY_ITEMS.map((item) => {
            const isCopied = copiedId === item.id;
            return (
              <div
                key={item.id}
                className="px-3.5 py-3 flex items-center justify-between gap-2.5"
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-stone-400">
                    {item.label}
                  </div>
                  <div className="text-xs font-mono font-bold text-slate-900 dark:text-stone-100 truncate">
                    {item.value}
                  </div>
                  <div className="text-[10.5px] text-slate-500 dark:text-stone-400 truncate">
                    {item.hint}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopy(item.id, item.value)}
                  aria-label={`Copia ${item.label}`}
                  className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors ${
                    isCopied
                      ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-stone-950'
                      : 'bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong text-slate-700 dark:text-stone-200'
                  }`}
                >
                  {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{isCopied ? 'Copiato' : 'Copia'}</span>
                </button>
              </div>
            );
          })}
        </div>

        <a
          href={APPS_SCRIPT_PROJECT_URL}
          target="_blank"
          rel="noreferrer"
          className="min-h-[46px] w-full inline-flex items-center justify-center gap-2 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white dark:bg-emerald-500 dark:text-stone-950 font-semibold text-xs transition-colors"
        >
          <span>Apri progetto Google Apps Script</span>
          <ExternalLink className="w-4 h-4" />
        </a>
      </div>
    </SwipeableSheet>
  ) : null;

  // ==================== PORTALED LIQUID-GLASS FLOATING BOTTOM CAPSULE (z-[70] / z-[75]) ====================
  const bottomDockPortalNode = (
    <div
      ref={portalRef}
      className={`group/portal md:hidden fixed inset-x-0 bottom-0 flex flex-col justify-end pointer-events-none ${
        drawerOpen
          ? 'top-0 z-[75]'
          : 'z-[70] px-3 pb-[calc(0.65rem+env(safe-area-inset-bottom))]'
      }`}
      style={!drawerOpen ? { transform: 'translate3d(0, 0, 0)' } : undefined}
    >
      {drawerOpen && (
        <button
          type="button"
          tabIndex={-1}
          aria-label="Chiudi ricerca"
          onTouchMove={(e) => e.preventDefault()}
          onClick={(e) => {
            e.stopPropagation();
            closeDrawer();
          }}
          className="absolute inset-0 w-full h-full appearance-none border-0 p-0 m-0 touch-none select-none !cursor-default pointer-events-auto bg-stone-950/60 backdrop-blur-[2px] animate-sheet-backdrop-in"
        />
      )}

      <div
        className={`pointer-events-auto touch-manipulation ${
          drawerOpen
            ? `relative z-10 max-h-[calc(100%-max(3.5rem,env(safe-area-inset-top)))] min-h-0 flex flex-col bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong rounded-t-3xl shadow-[0_-10px_28px_-8px_rgba(15,23,42,0.22)] dark:shadow-[0_-10px_28px_-8px_rgba(0,0,0,0.75)] ${
                !isDragging && dragOffsetY === 0 ? 'animate-search-drawer-up' : ''
              }`
            : 'contents'
        }`}
        style={{
          transform:
            drawerOpen && dragOffsetY > 0 ? `translate3d(0, ${dragOffsetY}px, 0)` : undefined,
          transition: isDragging ? 'none' : 'transform 210ms cubic-bezier(0.32, 0.72, 0, 1)',
        }}
      >
        {drawerOpen && (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <div
              onTouchStart={(e) => handleSwipeStart(e, false)}
              onTouchMove={(e) => handleSwipeMove(e, false)}
              onTouchEnd={handleSwipeEnd}
              className="pt-2.5 pb-1.5 px-4 border-b border-slate-100 dark:border-spesa-border select-none touch-none shrink-0"
            >
              <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-spesa-strong mx-auto mb-1.5" />
              <div className="flex items-center justify-between gap-2 min-h-[28px]">
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-stone-400">
                  <ChevronDown className="w-3.5 h-3.5" />
                  <span>Scorri giù per chiudere</span>
                </div>
                <button
                  type="button"
                  onClick={closeDrawer}
                  className="min-h-[40px] -my-1 px-3 text-xs font-semibold text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-stone-100 rounded-xl shrink-0"
                >
                  Chiudi
                </button>
              </div>
            </div>

            <div
              ref={resultsScrollRef}
              onTouchStart={(e) => handleSwipeStart(e, true)}
              onTouchMove={(e) => handleSwipeMove(e, true)}
              onTouchEnd={handleSwipeEnd}
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-3.5 space-y-3.5"
            >
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-slate-500 dark:text-stone-400 px-0.5">
                  Parole chiave frequenti
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {['Offset', 'ACS', 'Rugiada', 'F1', 'VMC', 'Edison', 'POD'].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => {
                        triggerHaptic('selection');
                        setSearchQuery(chip);
                      }}
                      className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold transition-colors ${
                        searchQuery.toLowerCase() === chip.toLowerCase()
                          ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-stone-950'
                          : 'bg-slate-100 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200'
                      }`}
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>

              {quickTopicResults.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50/75 dark:bg-spesa-canvas/65 p-5 text-center text-xs text-slate-500 dark:text-stone-400">
                  Nessuna sezione rapida trovata, chiudi per filtrare l&apos;intera guida.
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50/75 dark:bg-spesa-canvas/65 divide-y divide-slate-200/75 dark:divide-spesa-border overflow-hidden">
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
                      className="w-full min-h-[54px] px-3.5 py-2.5 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
                    >
                      <div className="text-xs font-bold text-slate-900 dark:text-stone-100">
                        {topic.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-stone-400 mt-0.5">
                        {topic.subtitle}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Open Drawer Search Input OR Floating Liquid-Glass Capsule */}
        {drawerOpen ? (
          <form
            ref={idleFormRef}
            onSubmit={handleSearchFormSubmit}
            onTouchStart={(e) => handleSwipeStart(e, false)}
            onTouchMove={(e) => handleSwipeMove(e, false)}
            onTouchEnd={handleSwipeEnd}
            className="relative z-10 px-3.5 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] group-data-[kb=1]/portal:py-2 border-t border-slate-100 dark:border-spesa-border bg-white dark:bg-spesa-card"
          >
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 dark:text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={inputRef}
                type="search"
                enterKeyHint="search"
                value={searchQuery}
                onFocus={() => setDrawerOpen(true)}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cerca: offset, ACS, rugiada, F1, POD..."
                className="w-full h-11 pl-10 pr-9 rounded-2xl bg-slate-100 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border-strong text-base text-slate-900 dark:text-stone-100 placeholder:text-slate-400 dark:placeholder:text-stone-500 font-normal focus:outline-none focus:border-emerald-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  data-bar-action="true"
                  aria-label="Svuota ricerca"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSearchQuery('');
                    inputRef.current?.focus({ preventScroll: true });
                  }}
                  className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:text-stone-400 dark:hover:text-stone-200 rounded-xl shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </form>
        ) : (
          <div
            className="w-full max-w-lg mx-auto pointer-events-auto rounded-full backdrop-blur-2xl backdrop-saturate-[190%] bg-gradient-to-b from-white/88 via-white/76 to-white/70 dark:from-spesa-strong/76 dark:via-spesa-subtle/70 dark:to-spesa-card/82 border border-white/95 dark:border-white/[0.24] ring-1 ring-slate-900/[0.09] dark:ring-black/35 shadow-[0_14px_34px_-6px_rgba(15,23,42,0.24),0_4px_12px_-2px_rgba(15,23,42,0.10),inset_0_1.5px_0_rgba(255,255,255,0.96),inset_0_-1px_0_rgba(15,23,42,0.05)] dark:shadow-[0_16px_38px_-6px_rgba(0,0,0,0.80),0_4px_14px_-2px_rgba(0,0,0,0.45),inset_0_1.5px_0_rgba(255,255,255,0.22),inset_0_-1px_0_rgba(0,0,0,0.35)] pl-2 pr-1.5 py-1.5 flex items-center gap-1.5 overflow-hidden"
            style={{ transform: 'translate3d(0, 0, 0)' }}
          >
            <form
              ref={idleFormRef}
              onSubmit={handleSearchFormSubmit}
              onClick={activateDrawerFromClick}
              className="flex-1 min-w-0 min-h-[38px] pr-1 rounded-full flex items-center gap-2 cursor-text touch-manipulation active:scale-[0.99] transition-transform"
            >
              <span
                className="w-8 h-8 rounded-full shrink-0 inline-flex items-center justify-center border bg-brand-500/14 dark:bg-brand-400/20 border-brand-500/25 dark:border-brand-300/25 text-brand-700 dark:text-brand-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]"
                aria-hidden="true"
              >
                <Search className="w-[15px] h-[15px]" strokeWidth={2.3} />
              </span>

              <input
                ref={inputRef}
                type="search"
                size={1}
                enterKeyHint="search"
                value={searchQuery}
                onFocus={() => setDrawerOpen(true)}
                onChange={(e) => {
                  if (!drawerOpen) setDrawerOpen(true);
                  setSearchQuery(e.target.value);
                }}
                placeholder="Cerca..."
                className="w-0 flex-1 min-w-0 min-h-[34px] bg-transparent text-base text-slate-900 dark:text-stone-100 placeholder:text-slate-500 dark:placeholder:text-stone-400 font-normal focus:outline-none"
              />

              {searchQuery && (
                <button
                  type="button"
                  data-bar-action="true"
                  aria-label="Svuota ricerca"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSearchQuery('');
                  }}
                  className="w-8 h-8 inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:text-stone-400 dark:hover:text-stone-200 rounded-full shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </form>

            <button
              type="button"
              data-bar-action="true"
              onClick={() => {
                triggerHaptic('light');
                setSettingsOpen(true);
              }}
              aria-label="Scegli sezione guida"
              className={`shrink-0 max-w-[116px] min-[390px]:max-w-[132px] min-h-[38px] px-2.5 min-[390px]:px-3 rounded-full border inline-flex items-center gap-1.5 text-xs font-semibold active:scale-[0.97] transition-transform ${
                activeTab !== 'all'
                  ? 'bg-emerald-500/18 dark:bg-emerald-400/20 border-emerald-400/60 dark:border-emerald-400/40 text-emerald-900 dark:text-emerald-100'
                  : 'bg-white/70 dark:bg-spesa-subtle/75 border-slate-200/80 dark:border-white/[0.14] text-slate-800 dark:text-stone-100'
              }`}
            >
              {activeTab !== 'all' ? (
                <Tag className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Layers className="w-3.5 h-3.5 shrink-0 text-slate-400 dark:text-stone-400" />
              )}
              <span className="truncate">{TAB_LABELS[activeTab]}</span>
              <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-60 rotate-180" />
            </button>

            <button
              type="button"
              data-bar-action="true"
              onClick={() => {
                triggerHaptic('light');
                setQuickCopyOpen(true);
              }}
              aria-label="Copia rapida POD ed email"
              title="Copia POD & Email"
              className="shrink-0 w-9 h-9 rounded-full bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:text-stone-950 text-white inline-flex items-center justify-center shadow-xs active:scale-95 transition-all"
            >
              <Copy className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] select-none [-webkit-touch-callout:none]">
      {/* ==================== COMPACT MOBILE HEADER ==================== */}
      <header className="space-y-1.5 pt-0.5">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-stone-100 truncate">
            Info Utili
          </h1>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setQuickCopyOpen(true);
              }}
              aria-label="Copia rapida POD ed email Gmail"
              title="Copia POD & Email"
              className="w-11 h-11 inline-flex items-center justify-center rounded-xl bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong text-emerald-600 dark:text-emerald-400 active:scale-[0.97] transition-transform"
            >
              <Copy className="w-[18px] h-[18px]" />
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setSettingsOpen(true);
              }}
              aria-label="Vista e impostazioni Info Utili"
              title="Vista e impostazioni Info Utili"
              className="relative w-11 h-11 inline-flex items-center justify-center rounded-xl bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong text-slate-700 dark:text-stone-200 active:scale-[0.97] transition-transform"
            >
              <Settings className="w-[18px] h-[18px] text-slate-600 dark:text-stone-300 shrink-0" />
              {activeFilterBadgeCount > 0 && (
                <span
                  className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-600 dark:bg-emerald-500 text-white dark:text-stone-950 text-[10px] font-bold tabular-nums inline-flex items-center justify-center leading-none"
                  aria-hidden="true"
                >
                  {activeFilterBadgeCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Clean Unboxed Summary Strip */}
        <div className="text-[13px] text-slate-500 dark:text-stone-400 tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span>
            <strong className="text-slate-900 dark:text-stone-100 font-semibold">4</strong> sistemi
          </span>
          <span aria-hidden="true">·</span>
          <span>Nea Smart 2.0</span>
          <span aria-hidden="true">·</span>
          <span>Ariston NET</span>
          <span aria-hidden="true">·</span>
          <span>6 kW</span>
        </div>
      </header>

      {/* ==================== BEVELED HERO ARCHITECTURE BENTO ==================== */}
      {showKpis && (
        <section aria-label="Sistemi di casa">
          {layoutMode === 'grid' ? (
            <div className="grid grid-cols-2 gap-2.5">
              {heroSystemCards.map((card) => (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setActiveTab((prev) => (prev === card.id ? 'all' : card.id));
                  }}
                  className={`relative overflow-hidden min-h-[132px] rounded-2xl border ${card.surfaceClass} px-3 pt-7 pb-3 flex flex-col items-center justify-between text-center active:scale-[0.96] transition-all touch-manipulation select-none`}
                >
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute top-0 left-0 z-10 max-w-[78%] truncate rounded-br-xl border-b border-r px-2 py-1 text-[10px] font-bold uppercase tracking-wide leading-none tabular-nums ${card.cornerClass}`}
                  >
                    {card.cornerLabel}
                  </span>

                  <InfoGuideMetricArt kind={card.art} className="w-11 h-11" />

                  <div className="w-full space-y-0.5">
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-stone-400 truncate">
                      {card.title}
                    </div>
                    <div className="text-[15.5px] font-bold tracking-tight text-slate-900 dark:text-stone-50 leading-tight truncate tabular-nums">
                      {card.value}
                    </div>
                    <div className={`text-[10.5px] truncate tabular-nums ${card.subToneClass}`}>
                      {card.subtitle}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card/95 divide-y divide-slate-100 dark:divide-spesa-border overflow-hidden shadow-xs">
              {heroSystemCards.map((card) => (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setActiveTab((prev) => (prev === card.id ? 'all' : card.id));
                  }}
                  className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-50 dark:active:bg-spesa-subtle transition-colors touch-manipulation"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <InfoGuideMetricArt kind={card.art} className="w-8 h-8 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-stone-100 truncate">
                        {card.title}
                      </div>
                      <div className={`text-[11px] truncate tabular-nums ${card.subToneClass}`}>
                        {card.subtitle}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-stone-50 tabular-nums">
                      {card.value}
                    </div>
                    <span
                      className={`inline-block mt-0.5 px-1.5 py-0.5 rounded-md border text-[9.5px] font-bold uppercase tracking-wide leading-none ${card.cornerClass}`}
                    >
                      {card.cornerLabel}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ==================== ACTIVE FILTER BANNER ==================== */}
      {hasActiveFilter && (
        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-emerald-50/75 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-500/35">
          <div className="text-xs text-emerald-950 dark:text-emerald-100 truncate">
            <span className="font-semibold">Filtro: </span>
            <span>
              {[
                activeTab !== 'all' ? TAB_LABELS[activeTab] : '',
                q ? `“${searchQuery.trim()}”` : '',
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
          </div>
          <button
            type="button"
            onClick={handleResetFilters}
            className="min-h-[36px] px-2.5 py-1 rounded-xl bg-white dark:bg-spesa-card border border-emerald-200 dark:border-emerald-500/40 text-xs font-semibold text-emerald-700 dark:text-emerald-300 shrink-0"
          >
            Azzera
          </button>
        </div>
      )}

      {/* ==================== SCROLLABLE SEGMENTED TAB STRIP ==================== */}
      <div className="-mx-3 px-3 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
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
                className={`min-h-[40px] px-3.5 py-1.5 text-xs font-semibold rounded-2xl transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-stone-100 dark:text-stone-950'
                    : 'bg-white dark:bg-spesa-card text-slate-600 dark:text-stone-300 border border-slate-200/90 dark:border-spesa-border-strong'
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
        <div className="rounded-2xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card/95 p-3.5 flex items-start gap-2.5 text-xs text-slate-600 dark:text-stone-300 leading-relaxed">
          <Info className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
          <span>
            <strong className="text-slate-900 dark:text-stone-100">Integrazione:</strong> Nea Smart
            2.0 e Ariston NET usano cloud privati; le accensioni si annotano in Clima &amp; Domotica,
            mentre contatore e bollette si sincronizzano in automatico.
          </span>
        </div>
      )}

      {/* ==================== SECTION: VMC ==================== */}
      {showVmc && (
        <section className="rounded-2xl border border-fuchsia-200 dark:border-fuchsia-500/30 bg-white dark:bg-spesa-card/95 p-4 space-y-3">
          <div className="flex items-center gap-2.5 pb-2.5 border-b border-slate-100 dark:border-spesa-border">
            <div className="w-9 h-9 rounded-xl bg-fuchsia-50 dark:bg-fuchsia-500/15 flex items-center justify-center text-fuchsia-700 dark:text-fuchsia-300 shrink-0">
              <Wind className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-fuchsia-700 dark:text-fuchsia-300">
                Ricambio d&apos;aria casa · 24/7
              </div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-stone-100">
                VMC — Ventilazione Meccanica Controllata
              </h2>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="rounded-xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border p-3 space-y-1">
              <div className="font-semibold text-slate-900 dark:text-stone-100">A cosa serve</div>
              <p className="text-slate-600 dark:text-stone-300 leading-relaxed">
                Ricambio d&apos;aria continuo 24 ore su 24: aspira aria umida da bagni e cucina e
                immette aria filtrata riducendo umidità, odori, CO₂ e rischio muffe.
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border p-3 space-y-1">
              <div className="font-semibold text-slate-900 dark:text-stone-100">
                Recupero di calore
              </div>
              <p className="text-slate-600 dark:text-stone-300 leading-relaxed">
                Lo scambiatore trasferisce calore dall&apos;aria uscente a quella entrante: in inverno
                non entra aria gelida e in estate non entra aria bollente.
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border p-3 space-y-1">
              <div className="font-semibold text-fuchsia-700 dark:text-fuchsia-300">
                Impatto sui kWh
              </div>
              <p className="text-slate-600 dark:text-stone-300 leading-relaxed">
                A velocità normale consuma pochissimo (<span className="font-mono">~20–40 W</span>,
                meno di 1 kWh/gg). A velocità massima h24 assorbe molto di più anche a clima spento.
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border p-3 space-y-1">
              <div className="font-semibold text-slate-900 dark:text-stone-100">
                Dove sono i filtri
              </div>
              <p className="text-slate-600 dark:text-stone-300 leading-relaxed">
                Negli sportelli del vano caldaia in Terrazza Est (parete nord di Camera Maurizio).
              </p>
            </div>
          </div>
        </section>
      )}

      {/* ==================== SECTION: NEA SMART 2.0 ==================== */}
      {showNea && (
        <section className="rounded-2xl border border-amber-200 dark:border-amber-500/30 bg-white dark:bg-spesa-card/95 p-4 space-y-2.5">
          <div className="flex items-center gap-2.5 pb-2.5 border-b border-slate-100 dark:border-spesa-border">
            <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-500/15 flex items-center justify-center text-amber-700 dark:text-amber-300 shrink-0">
              <Thermometer className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                Termostati di zona · 6 stanze
              </div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-stone-100">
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
            <ul className="space-y-2 text-xs text-slate-600 dark:text-stone-300 leading-relaxed pt-2">
              <li>
                <strong className="text-slate-800 dark:text-stone-100">In alto a sinistra:</strong>{' '}
                temperatura esterna e modalità (sole/fiamma = inverno; fiocco = estate; goccia =
                deumidifica).
              </li>
              <li>
                <strong className="text-slate-800 dark:text-stone-100">In alto a destra:</strong>{' '}
                stato globale (<strong>Presente, Assenza/Vacanza, Party, Standby</strong>).
              </li>
              <li>
                <strong className="text-slate-800 dark:text-stone-100">Righe stanze:</strong>{' '}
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
            <ul className="space-y-2 text-xs text-slate-600 dark:text-stone-300 leading-relaxed pt-2">
              <li className="flex items-start gap-2">
                <Sun className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-slate-800 dark:text-stone-100">Sole (Comfort):</strong>{' '}
                  20,5–21 °C inverno / 25–26 °C estate.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Moon className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-300 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-slate-800 dark:text-stone-100">Luna (Eco):</strong> ridotta
                  entro 1,5–2 °C dal Sole (ideale sul radiante).
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Clock className="w-3.5 h-3.5 text-sky-600 dark:text-sky-300 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-slate-800 dark:text-stone-100">Orologio (Auto):</strong>{' '}
                  segue le fasce orarie settimanali.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Droplets className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-300 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-slate-800 dark:text-stone-100">Goccia (% UR):</strong>{' '}
                  avvia deumidifica o ferma acqua fredda oltre la soglia condensa.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Lock className="w-3.5 h-3.5 text-rose-600 dark:text-rose-300 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-slate-800 dark:text-stone-100">Lucchetto / Mano:</strong>{' '}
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
            <ul className="space-y-2 text-xs text-slate-600 dark:text-stone-300 leading-relaxed pt-2">
              <li>
                <strong className="text-slate-800 dark:text-stone-100">
                  Offset in K limite riscaldamento (<span className="font-mono">-2</span>):
                </strong>{' '}
                anticipa di <strong>2 °C</strong> lo spegnimento nelle mezze stagioni (es. ferma a
                16 °C esterni invece di 18 °C) evitando sprechi.
              </li>
              <li>
                <strong className="text-slate-800 dark:text-stone-100">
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
              <p className="text-slate-600 dark:text-stone-300">
                Asse Y: °C reali · Asse X (00–24): stato valvola nella fascia oraria:
              </p>
              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                <div className="flex items-center gap-2 rounded-xl border border-sky-200 dark:border-sky-500/30 bg-white dark:bg-spesa-card px-2.5 py-2">
                  <span className="w-2.5 h-2.5 rounded-xs bg-sky-500 shrink-0" />
                  <span>
                    <strong className="text-sky-700 dark:text-sky-300">Azzurro:</strong> Eco
                  </span>
                </div>
                <div className="flex items-center gap-2 rounded-xl border border-amber-200 dark:border-amber-400/30 bg-white dark:bg-spesa-card px-2.5 py-2">
                  <span className="w-2.5 h-2.5 rounded-xs bg-amber-400 shrink-0" />
                  <span>
                    <strong className="text-amber-700 dark:text-amber-300">Giallo:</strong> Comfort
                  </span>
                </div>
                <div className="flex items-center gap-2 rounded-xl border border-purple-200 dark:border-purple-400/30 bg-white dark:bg-spesa-card px-2.5 py-2">
                  <span className="w-2.5 h-2.5 rounded-xs bg-purple-500 shrink-0" />
                  <span>
                    <strong className="text-purple-700 dark:text-purple-300">Viola:</strong> Manuale
                  </span>
                </div>
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card px-2.5 py-2">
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
            <ul className="space-y-2 text-xs text-slate-600 dark:text-stone-300 leading-relaxed pt-2">
              <li>
                <strong className="text-slate-800 dark:text-stone-100">
                  Evita accendi-spegni:
                </strong>{' '}
                il 1° giorno di avvio consuma di più; a regime il radiante cala drasticamente.
              </li>
              <li>
                <strong className="text-slate-800 dark:text-stone-100">Cambio stagione:</strong>{' '}
                allinea sempre Inverno/Estate su <strong>entrambe le app</strong>.
              </li>
              <li>
                <strong className="text-slate-800 dark:text-stone-100">Estate &amp; Umidità:</strong>{' '}
                oltre il 60–65% il sistema limita l&apos;acqua fredda anti-condensa.
              </li>
            </ul>
          </MobileGuideAccordion>
        </section>
      )}

      {/* ==================== SECTION: ARISTON NET ==================== */}
      {showAriston && (
        <section className="rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-white dark:bg-spesa-card/95 p-4 space-y-2.5">
          <div className="flex items-center gap-2.5 pb-2.5 border-b border-slate-100 dark:border-spesa-border">
            <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-500/15 flex items-center justify-center text-rose-700 dark:text-rose-300 shrink-0">
              <Power className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-rose-700 dark:text-rose-300">
                Impianto centrale · Pompa di calore &amp; ACS
              </div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-stone-100">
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
            <ul className="space-y-2 text-xs text-slate-600 dark:text-stone-300 leading-relaxed pt-2">
              <li>
                <strong className="text-slate-800 dark:text-stone-100">
                  Solo Acqua Calda (Estate / ACS):
                </strong>{' '}
                spegne riscaldamento e raffrescamento mantenendo doccia e rubinetti caldi.
              </li>
              <li>
                <strong className="text-slate-800 dark:text-stone-100">OFF totale (Standby):</strong>{' '}
                spegne anche l&apos;ACS (solo antigelo). Solo per lunghe assenze.
              </li>
              <li>
                <strong className="text-slate-800 dark:text-stone-100">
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
            <ul className="space-y-2 text-xs text-slate-600 dark:text-stone-300 leading-relaxed pt-2">
              <li>
                <strong className="text-slate-800 dark:text-stone-100">Mandata bassa:</strong> 32–38
                °C su radiante garantisce massima efficienza (COP).
              </li>
              <li>
                <strong className="text-slate-800 dark:text-stone-100">Profilo ACS:</strong>{' '}
                <em>Eco</em> scalda su fascia/richiesta; <em>Comfort</em> mantiene il bollitore
                sempre caldo.
              </li>
              <li>
                <strong className="text-slate-800 dark:text-stone-100">Notifiche errori:</strong>{' '}
                segnalazione immediata su pressione impianto o blocchi.
              </li>
            </ul>
          </MobileGuideAccordion>
        </section>
      )}

      {/* ==================== SECTION: E-DISTRIBUZIONE & QUICK COPY ==================== */}
      {showEdist && (
        <section className="rounded-2xl border border-sky-200 dark:border-sky-500/30 bg-white dark:bg-spesa-card/95 p-4 space-y-2.5">
          <div className="flex items-center gap-2.5 pb-2.5 border-b border-slate-100 dark:border-spesa-border">
            <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-500/15 flex items-center justify-center text-sky-700 dark:text-sky-300 shrink-0">
              <Zap className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-mono text-sky-700 dark:text-sky-300 tabular-nums">
                POD IT001E11251419 · 6,0 kW
              </div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-stone-100">
                e-distribuzione &amp; Caselle Gmail
              </h2>
            </div>
          </div>

          {/* One-Tap Copy Hardware & Gmail Cards */}
          <div className="rounded-2xl border border-slate-200/80 dark:border-spesa-border bg-slate-50/75 dark:bg-spesa-canvas/65 divide-y divide-slate-200/70 dark:divide-spesa-border overflow-hidden">
            {QUICK_COPY_ITEMS.map((item) => {
              const isCopied = copiedId === item.id;
              return (
                <div
                  key={item.id}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-slate-500 dark:text-stone-400">
                      {item.label}
                    </div>
                    <div className="text-xs font-mono font-bold text-slate-900 dark:text-stone-100 truncate">
                      {item.value}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-stone-400 truncate">
                      {item.hint}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopy(item.id, item.value)}
                    aria-label={`Copia ${item.label}`}
                    className={`min-h-[38px] px-2.5 rounded-xl text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 transition-colors ${
                      isCopied
                        ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-stone-950'
                        : 'bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong text-slate-700 dark:text-stone-200'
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
            <ul className="space-y-1.5 text-xs text-slate-600 dark:text-stone-300 leading-relaxed pt-2 tabular-nums">
              <li>
                <strong className="text-slate-800 dark:text-stone-100">F1 (punta):</strong> Lun–Ven
                08:00–19:00.
              </li>
              <li>
                <strong className="text-slate-800 dark:text-stone-100">F2 (intermedia):</strong>{' '}
                Lun–Ven 07–08 e 19–23; Sabato 07–23.
              </li>
              <li>
                <strong className="text-slate-800 dark:text-stone-100">F3 (fuori punta):</strong>{' '}
                Lun–Sab 23–07; Domenica e festivi h24.
              </li>
              <li>
                <strong className="text-slate-800 dark:text-stone-100">Tariffa Octopus Fissa:</strong>{' '}
                <span className="font-mono text-emerald-700 dark:text-emerald-300">
                  0,1595 €/kWh
                </span>{' '}
                + 6 €/mese.
              </li>
              <li>
                <strong className="text-slate-800 dark:text-stone-100">Soglia 6 kW:</strong> fino a{' '}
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
            <p className="text-xs text-slate-600 dark:text-stone-300 leading-relaxed pt-2">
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
            <div className="space-y-2.5 pt-2 text-xs text-slate-600 dark:text-stone-300 leading-relaxed">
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
                className="min-h-[44px] w-full inline-flex items-center justify-center gap-1.5 px-4 rounded-xl bg-emerald-600 text-white dark:bg-emerald-500 dark:text-stone-950 font-semibold text-xs"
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
            iconColorClass="text-slate-500 dark:text-stone-400"
            isOpen={Boolean(q) || Boolean(openCards.edist_senders)}
            onToggle={toggleCard}
          >
            <ul className="space-y-1.5 text-xs text-slate-600 dark:text-stone-300 pt-2">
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
        <div className="rounded-2xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card/95 p-8 text-center space-y-2.5">
          <Search className="w-7 h-7 text-slate-400 dark:text-stone-400 mx-auto" />
          <p className="text-sm font-semibold text-slate-800 dark:text-stone-100">
            Nessuna guida corrisponde a &quot;{searchQuery}&quot;
          </p>
          <p className="text-xs text-slate-500 dark:text-stone-400">
            Prova con offset, ACS, rugiada, VMC, F1, POD o Edison.
          </p>
          <button
            type="button"
            onClick={handleResetFilters}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-100 dark:bg-spesa-subtle text-xs font-semibold text-slate-800 dark:text-stone-100"
          >
            Mostra tutta la guida
          </button>
        </div>
      )}

      {settingsSheetNode}
      {quickCopySheetNode}
      {typeof document !== 'undefined' ? createPortal(bottomDockPortalNode, document.body) : null}
    </div>
  );
}
