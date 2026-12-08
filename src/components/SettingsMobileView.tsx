import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  Clock,
  Cloud,
  CloudUpload,
  Database,
  Download,
  ExternalLink,
  FlaskConical,
  Globe,
  HardDrive,
  Home,
  Laptop,
  Loader2,
  Mail,
  Moon,
  MoreHorizontal,
  Palette,
  RefreshCw,
  RotateCcw,
  Search,
  Server,
  ShieldAlert,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
  Sun,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import {
  clearDailyFirestoreUsageHistory,
  clearSimulatedFirestoreOps,
  DAILY_FREE_READS_LIMIT,
  DAILY_FREE_WRITES_LIMIT,
  DailyFirestoreUsageEntry,
  dismissSimulatedFlushResult,
  FIREBASE_PROJECT_ID,
  FIRESTORE_DATABASE_ID,
  FirestoreWriteStats,
  flushSimulatedFirestoreOps,
  resetFirestoreWriteStats,
  SimulatedFirestoreOp,
  SimulatedFlushState,
} from '../firebase';
import { BillRecord, HomeSystemConfig } from '../types/home';
import {
  AppAccentPalette,
  AppSettings,
  DARK_BG_PRESETS,
  DEFAULT_DARK_BG_COLOR,
  DEFAULT_LIGHT_BG_COLOR,
  DefaultStartSection,
  LIGHT_BG_PRESETS,
} from '../utils/appSettings';
import {
  CleanupCandidateCategory,
  FirestoreCleanupAuditReport,
} from '../utils/dbCleanup';
import { triggerHaptic } from '../utils/haptics';
import { BrowserTelemetryDevice, TelemetryPeriodMode } from '../utils/telemetrySync';
import { SimulatedOpsQueueList, SimulatedQueueContext } from './SimulatedOpsQueueList';
import { SwipeableSheet } from './SwipeableSheet';

export type SettingsMobileTabId = 'test_quota' | 'aspetto' | 'sync_casa' | 'manutenzione';

export interface MobileCloudQuotaInfo {
  ok: boolean;
  source?: 'cloud_monitoring' | 'multi_browser_sync';
  activeDays?: number;
  projectId?: string;
  fetchedAt?: number;
  limits?: { readUnits: number; writeUnits: number; deletes: number };
  metrics?: {
    totalReadUnits: number;
    totalWriteUnits: number;
    readOpsCount: number;
    writeOpsCount: number;
    deleteOpsCount: number;
  };
  errorCode?: string;
  message?: string;
}

export interface SettingsMobileViewProps {
  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => void;
  onResetAllSettings: () => void;
  onExportBackup: () => void;
  readOnly: boolean;
  userEmail: string | null;
  feedback: { tone: 'ok' | 'info' | 'warn'; text: string } | null;
  onDismissFeedback: () => void;
  onSetFeedback: (fb: { tone: 'ok' | 'info' | 'warn'; text: string }) => void;

  // Test mode & flush
  simulatedOps: SimulatedFirestoreOp[];
  flushState: SimulatedFlushState;
  writeStats: FirestoreWriteStats;
  onRequestEnableFirestoreWrites?: () => void;
  onRequestFlushFirestoreOps?: () => void;
  queueContext?: SimulatedQueueContext;

  // Quota & telemetry
  quotaExceeded: boolean;
  todayPtDate: string;
  todayUsage: DailyFirestoreUsageEntry;
  todayWriteOps: number;
  telemetryPeriodMode: TelemetryPeriodMode;
  setTelemetryPeriodMode: (mode: TelemetryPeriodMode) => void;
  selectedTelemetryDay: string;
  setSelectedTelemetryDay: (day: string) => void;
  selectedTelemetryMonth: string;
  setSelectedTelemetryMonth: (month: string) => void;
  selectedTelemetryYear: string;
  setSelectedTelemetryYear: (year: string) => void;
  availableTelemetryYears: string[];
  selectedPeriodValue: string;
  selectedPeriodLabel: string;
  isDailyTelemetryMode: boolean;
  isSelectedTodayPt: boolean;
  filteredBrowserRows: DailyFirestoreUsageEntry[];
  selectedBrowserSummary: {
    writes: number;
    deletes: number;
    reads: number;
    readUnits: number;
    writeUnits: number;
    savedInTestMode: number;
    quotaHit: boolean;
    quotaHitAt?: number;
    activeDays: number;
  };
  browserWriteOps: number;
  browserAvgReadUnits: number;
  browserAvgWriteUnits: number;
  readPct: number;
  readRemaining: number;
  writePct: number;
  writeRemaining: number;
  cloudQuota: MobileCloudQuotaInfo | null;
  loadingCloudQuota: boolean;
  cloudQuotaError: string | null;
  onRefreshCloudQuota: () => void;
  mergedFreeBrowsers: BrowserTelemetryDevice[];
  currentBrowserId: string;
  firebaseConsoleUsageUrl: string;
  gcpMonitoringApiUrl: string;
  gcpIamUrl: string;

  // Casa & Sync
  homeConfig: HomeSystemConfig;
  autoPlantMeta: {
    latestBill: BillRecord | null;
    podFromPdf: boolean;
    tariffFromBill: boolean;
    variableRateEurPerKwh: number | null;
  };
  isGmailConnected: boolean;
  gmailSyncing: boolean;
  onConnectOrSyncGmail: () => void;
  appsScriptProjectUrl: string;
  isStaticHost: boolean;
  backendUrlInput: string;
  setBackendUrlInput: (val: string) => void;
  testingBackend: boolean;
  onTestAndSaveBackendUrl: () => void;
  onClearBackendUrl: () => void;

  // Database & Cache
  storageFormatted: string;
  storageStats: { keyCount: number; researchKeys: number };
  totalRecords: number;
  countsSummary: { readings: number; researches: number; documents: number };
  onClearResearchCaches: () => void;
  cleanupAudit: FirestoreCleanupAuditReport | null;
  selectedCleanupKeys: Set<string>;
  setSelectedCleanupKeys: (next: Set<string>) => void;
  cleanAppSettingsField: boolean;
  setCleanAppSettingsField: (val: boolean) => void;
  auditingDb: boolean;
  cleaningDb: boolean;
  onRunDbCleanupAudit: () => void;
  onExecuteDbCleanup: () => void;

  // Appearance helpers
  accentOptions: ReadonlyArray<{
    id: AppAccentPalette;
    label: string;
    hint: string;
    swatchHex: string;
  }>;
  startSectionOptions: ReadonlyArray<{ value: DefaultStartSection; label: string }>;
  focusRequest?: { section: 'start_page'; nonce: number } | null;
}

const JUMP_ITEMS: Array<{
  title: string;
  subtitle: string;
  keywords: string;
  tab: SettingsMobileTabId;
}> = [
  {
    title: 'Modalità Test Browser & Coda Locale',
    subtitle: 'Blocca scritture DB o invia operazioni in coda',
    keywords: 'test browser coda firestore blocca scritture',
    tab: 'test_quota',
  },
  {
    title: 'Telemetria Quota Firebase (R / W)',
    subtitle: 'Conteggio finestra PT · dispositivi e limiti Spark',
    keywords: 'quota letture scritture telemetria pt reset spark',
    tab: 'test_quota',
  },
  {
    title: 'Tema Dark / Light & Colore Principale',
    subtitle: 'Sfondo, pagina iniziale (Base o Spesa) e colori',
    keywords: 'tema dark light colore sfondo personalizzato pagina base spesa iniziale apertura smartphone dispositivo accento blu ambra verde ottanio indaco sidebar',
    tab: 'aspetto',
  },
  {
    title: 'Gmail INBOX & Google Apps Script 24/7',
    subtitle: 'Controllo automatico server e sync manuale',
    keywords: 'gmail inbox apps script sincronizza bollette',
    tab: 'sync_casa',
  },
  {
    title: 'Contatore POD & Tariffa Luce',
    subtitle: 'POD IT001E11251419 e prezzo €/kWh da bolletta',
    keywords: 'pod contatore tariffa octopus edison bolletta kwh',
    tab: 'sync_casa',
  },
  {
    title: 'Server Backend Ricerche (Render)',
    subtitle: 'URL HTTPS per parsing siti con blocco CORS',
    keywords: 'backend server render api url cors ricerche',
    tab: 'sync_casa',
  },
  {
    title: 'Pulizia & Coerenza Database Firestore',
    subtitle: 'Scansione record obsoleti, chunk e allegati orfani',
    keywords: 'pulizia database db cleanup firestore obsoleti chunk',
    tab: 'manutenzione',
  },
  {
    title: 'Cache Locale & Stato Progetto Firebase',
    subtitle: 'Spazio localStorage e ID progetto / database',
    keywords: 'cache locale storage firebase progetto stato',
    tab: 'manutenzione',
  },
];

export function SettingsMobileView(props: SettingsMobileViewProps) {
  const {
    settings,
    updateSettings,
    onResetAllSettings,
    onExportBackup,
    readOnly,
    userEmail,
    feedback,
    onDismissFeedback,
    onSetFeedback,
    simulatedOps,
    flushState,
    writeStats,
    onRequestEnableFirestoreWrites,
    onRequestFlushFirestoreOps,
    queueContext,
    quotaExceeded,
    todayPtDate,
    todayUsage,
    todayWriteOps,
    telemetryPeriodMode,
    setTelemetryPeriodMode,
    selectedTelemetryDay,
    setSelectedTelemetryDay,
    selectedTelemetryMonth,
    setSelectedTelemetryMonth,
    selectedTelemetryYear,
    setSelectedTelemetryYear,
    availableTelemetryYears,
    selectedPeriodValue,
    selectedPeriodLabel,
    isDailyTelemetryMode,
    isSelectedTodayPt,
    filteredBrowserRows,
    selectedBrowserSummary,
    browserWriteOps,
    browserAvgReadUnits,
    browserAvgWriteUnits,
    readPct,
    readRemaining,
    writePct,
    writeRemaining,
    cloudQuota,
    loadingCloudQuota,
    cloudQuotaError,
    onRefreshCloudQuota,
    mergedFreeBrowsers,
    currentBrowserId,
    firebaseConsoleUsageUrl,
    gcpMonitoringApiUrl,
    gcpIamUrl,
    homeConfig,
    autoPlantMeta,
    isGmailConnected,
    gmailSyncing,
    onConnectOrSyncGmail,
    appsScriptProjectUrl,
    isStaticHost,
    backendUrlInput,
    setBackendUrlInput,
    testingBackend,
    onTestAndSaveBackendUrl,
    onClearBackendUrl,
    storageFormatted,
    storageStats,
    totalRecords,
    countsSummary,
    onClearResearchCaches,
    cleanupAudit,
    selectedCleanupKeys,
    setSelectedCleanupKeys,
    cleanAppSettingsField,
    setCleanAppSettingsField,
    auditingDb,
    cleaningDb,
    onRunDbCleanupAudit,
    onExecuteDbCleanup,
    accentOptions,
    startSectionOptions,
    focusRequest,
  } = props;

  const [activeTab, setActiveTab] = useState<SettingsMobileTabId>(() =>
    focusRequest?.section === 'start_page' ? 'aspetto' : 'test_quota'
  );
  const [highlightStartPage, setHighlightStartPage] = useState(false);
  const startPageSectionRef = useRef<HTMLDivElement | null>(null);
  const [showQueueSheet, setShowQueueSheet] = useState(false);
  const [showMoreSheet, setShowMoreSheet] = useState(false);
  const [confirmResetSheet, setConfirmResetSheet] = useState(false);
  const [confirmClearUsage, setConfirmClearUsage] = useState(false);

  useEffect(() => {
    if (!focusRequest || focusRequest.section !== 'start_page') return;
    setActiveTab('aspetto');
    setHighlightStartPage(true);
    const scrollTimer = window.setTimeout(() => {
      startPageSectionRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'end',
      });
    }, 80);
    const clearHighlightTimer = window.setTimeout(() => {
      setHighlightStartPage(false);
    }, 1800);
    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearHighlightTimer);
    };
  }, [focusRequest]);

  // Bottom Thumb-Dock Search Drawer
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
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

  function handleToggleTestMode() {
    triggerHaptic('selection');
    const next = !settings.firestoreWritesDisabled;
    if (!next && onRequestEnableFirestoreWrites) {
      onRequestEnableFirestoreWrites();
      return;
    }
    const pendingBefore = simulatedOps.length;
    updateSettings({ firestoreWritesDisabled: next });
    onSetFeedback({
      tone: next ? 'info' : 'ok',
      text: next
        ? 'Modalità Test attivata: ogni modifica verrà salvata in coda locale con 0 scritture Firestore.'
        : pendingBefore > 0
          ? `Modalità Test disattivata: invio in blocco di ${pendingBefore} operazioni simulate su Firestore in corso...`
          : 'Modalità Test disattivata: le modifiche salvano direttamente su Firestore.',
    });
  }

  const jumpHits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return JUMP_ITEMS;
    return JUMP_ITEMS.filter((item) =>
      `${item.title} ${item.subtitle} ${item.keywords}`.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const isCloudMonitoring =
    isSelectedTodayPt &&
    cloudQuota?.source === 'cloud_monitoring' &&
    cloudQuota?.ok &&
    Boolean(cloudQuota.metrics && cloudQuota.limits);

  const freeReadUnits = mergedFreeBrowsers.reduce((s, b) => s + b.readUnits, 0);
  const freeReadOps = mergedFreeBrowsers.reduce((s, b) => s + b.reads, 0);
  const freeWriteUnits = mergedFreeBrowsers.reduce((s, b) => s + b.writeUnits, 0);
  const freeWriteOps = mergedFreeBrowsers.reduce((s, b) => s + b.writes, 0);
  const freeDeleteOps = mergedFreeBrowsers.reduce((s, b) => s + b.deletes, 0);
  const globalActiveDays = isDailyTelemetryMode
    ? mergedFreeBrowsers.length > 0
      ? 1
      : 0
    : Math.max(
        cloudQuota?.activeDays || 0,
        selectedBrowserSummary.activeDays,
        ...mergedFreeBrowsers.map((b) => b.activeDays || 0)
      );

  const gRead = isCloudMonitoring ? cloudQuota!.metrics!.totalReadUnits : freeReadUnits;
  const gReadLimit = isCloudMonitoring ? cloudQuota!.limits!.readUnits : DAILY_FREE_READS_LIMIT;
  const gReadAvgDaily = globalActiveDays > 0 ? Math.round(gRead / globalActiveDays) : 0;
  const gReadPct = Math.min(
    100,
    ((isDailyTelemetryMode ? gRead : gReadAvgDaily) / gReadLimit) * 100
  );
  const gReadRem = Math.max(0, gReadLimit - gRead);

  const gWrite = isCloudMonitoring ? cloudQuota!.metrics!.totalWriteUnits : freeWriteUnits;
  const gWriteLimit = isCloudMonitoring ? cloudQuota!.limits!.writeUnits : DAILY_FREE_WRITES_LIMIT;
  const gWriteAvgDaily = globalActiveDays > 0 ? Math.round(gWrite / globalActiveDays) : 0;
  const gWritePct = Math.min(
    100,
    ((isDailyTelemetryMode ? gWrite : gWriteAvgDaily) / gWriteLimit) * 100
  );
  const gWriteRem = Math.max(0, gWriteLimit - gWrite);

  const tabs: Array<{ id: SettingsMobileTabId; label: string; badge?: number }> = [
    {
      id: 'test_quota',
      label: 'Test & Quota',
      badge: simulatedOps.length > 0 ? simulatedOps.length : undefined,
    },
    { id: 'aspetto', label: 'Aspetto' },
    { id: 'sync_casa', label: 'Casa & Sync' },
    { id: 'manutenzione', label: 'Database' },
  ];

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
                {['Test', 'Quota', 'Dark', 'Gmail', 'POD', 'Database'].map((chip) => (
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

              {jumpHits.length === 0 ? (
                <div className="py-5 text-center text-xs text-slate-500 dark:text-slate-400">
                  Nessuna impostazione corrisponde a &quot;{searchQuery}&quot;.
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
                  {jumpHits.map((item) => (
                    <button
                      key={item.title}
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        setActiveTab(item.tab);
                        closeDrawer();
                      }}
                      className="w-full min-h-[52px] px-3.5 py-2.5 text-left active:bg-slate-50 dark:active:bg-slate-800/60"
                    >
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        {item.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {item.subtitle}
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
                  placeholder="Cerca impostazione..."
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
            <>
              <button
                type="button"
                onClick={openDrawer}
                className="flex-1 min-w-0 min-h-[46px] px-3.5 rounded-2xl bg-slate-100/95 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-2.5 text-left active:scale-[0.99] transition-transform"
              >
                <Search className="w-4 h-4 text-slate-400 shrink-0" />
                <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  Vai a: Test, Tema, Gmail, DB...
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  onExportBackup();
                  onSetFeedback({
                    tone: 'ok',
                    text: 'Backup JSON completo esportato con successo.',
                  });
                }}
                aria-label="Esporta Backup JSON"
                className="min-h-[46px] px-3.5 rounded-2xl bg-sky-600 hover:bg-sky-700 dark:bg-sky-400 dark:hover:bg-sky-300 text-white dark:text-slate-950 font-semibold text-xs inline-flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-transform shrink-0"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>Backup</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setShowMoreSheet(true);
                }}
                aria-label="Altre azioni impostazioni"
                className="min-h-[46px] min-w-[46px] rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center active:scale-95 transition-transform shrink-0"
              >
                <MoreHorizontal className="w-5 h-5" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-4 pb-28">
      {/* ==================== COMPACT MOBILE HEADER ==================== */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[22px] font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2 leading-tight">
            <SlidersHorizontal className="w-5 h-5 text-brand-600 dark:text-brand-400 shrink-0" />
            <span>Impostazioni</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
            {userEmail || 'Modalità sola lettura'} · {FIREBASE_PROJECT_ID}
          </p>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          role="status"
          className={`px-3.5 py-3 rounded-2xl border text-xs flex items-center justify-between gap-2.5 ${
            feedback.tone === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-500/10 dark:border-emerald-500/30 dark:text-emerald-200'
              : feedback.tone === 'warn'
                ? 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-500/10 dark:border-rose-500/30 dark:text-rose-200'
                : 'bg-sky-50 border-sky-200 text-sky-800 dark:bg-sky-500/10 dark:border-sky-500/30 dark:text-sky-200'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span className="leading-relaxed">{feedback.text}</span>
          </div>
          <button
            type="button"
            aria-label="Chiudi avviso"
            onClick={onDismissFeedback}
            className="min-w-[36px] min-h-[36px] flex items-center justify-center opacity-75 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ==================== HERO LIVE SYSTEM CARD ==================== */}
      <section
        className={`rounded-2xl border p-4 space-y-3 ${
          !settings.firestoreWritesDisabled
            ? 'bg-amber-50/85 border-amber-300 dark:bg-amber-950/25 dark:border-amber-500/40'
            : 'bg-white dark:bg-slate-900/90 border-slate-200/90 dark:border-slate-800'
        }`}
      >
        <button
          type="button"
          role="switch"
          aria-checked={settings.firestoreWritesDisabled}
          disabled={flushState.flushing}
          onClick={handleToggleTestMode}
          className="w-full flex items-center justify-between gap-3 text-left"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                settings.firestoreWritesDisabled
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-amber-500 text-slate-950'
              }`}
            >
              <FlaskConical className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Modalità Test Browser
              </div>
              <div
                className={`text-[11px] font-semibold truncate ${
                  settings.firestoreWritesDisabled
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : 'text-amber-700 dark:text-amber-300'
                }`}
              >
                {settings.firestoreWritesDisabled
                  ? 'Attiva · 0 Quota · Salva in coda locale'
                  : 'Disattiva · Scritture dirette su Firestore'}
              </div>
            </div>
          </div>

          <span
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
              settings.firestoreWritesDisabled
                ? 'bg-emerald-600 dark:bg-emerald-400'
                : 'bg-amber-500 dark:bg-amber-500'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                settings.firestoreWritesDisabled ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </span>
        </button>

        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200/80 dark:border-slate-800/80 text-xs tabular-nums">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setShowQueueSheet(true);
            }}
            className="text-left rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 px-2.5 py-2"
          >
            <div className="text-[10px] text-slate-500 dark:text-slate-400">In coda</div>
            <div className="text-sm font-bold font-mono text-amber-700 dark:text-amber-300">
              {simulatedOps.length} op
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              setActiveTab('test_quota');
            }}
            className="text-left rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 px-2.5 py-2"
          >
            <div className="text-[10px] text-slate-500 dark:text-slate-400">Letture PT</div>
            <div className="text-sm font-bold font-mono text-sky-700 dark:text-sky-300 truncate">
              {gRead.toLocaleString('it-IT')}
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              setActiveTab('test_quota');
            }}
            className="text-left rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 px-2.5 py-2"
          >
            <div className="text-[10px] text-slate-500 dark:text-slate-400">Scritture PT</div>
            <div className="text-sm font-bold font-mono text-indigo-700 dark:text-indigo-300 truncate">
              {gWrite.toLocaleString('it-IT')}
            </div>
          </button>
        </div>
      </section>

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
                {tab.badge !== undefined ? ` · ${tab.badge}` : ''}
              </button>
            );
          })}
        </div>
      </div>

      {/* ==================== TAB 1: TEST & QUOTA ==================== */}
      {activeTab === 'test_quota' && (
        <div className="space-y-3.5">
          {/* Pending Queue Card */}
          <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
                <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>Coda operazioni simulate ({simulatedOps.length})</span>
              </div>
              {(writeStats.writesSavedCount > 0 || writeStats.writesExecutedCount > 0) && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    resetFirestoreWriteStats();
                  }}
                  aria-label="Azzera contatori sessione"
                  className="min-h-[34px] px-2.5 rounded-lg text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Azzera sess.
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 px-3 py-2">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Risparmiate oggi</div>
                <div className="text-sm font-bold font-mono text-amber-700 dark:text-amber-300 mt-0.5">
                  {todayUsage.savedInTestMode} op
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 px-3 py-2">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Scritte oggi</div>
                <div className="text-sm font-bold font-mono text-slate-900 dark:text-slate-100 mt-0.5">
                  {todayWriteOps} ({todayUsage.writeUnits} u.)
                </div>
              </div>
            </div>

            {(flushState.flushing || flushState.lastResult) && (
              <div
                className={`px-3 py-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                  flushState.flushing
                    ? 'bg-sky-50 border-sky-200 text-sky-900 dark:bg-sky-500/10 dark:border-sky-500/30 dark:text-sky-200'
                    : flushState.lastResult?.failed
                      ? 'bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-500/10 dark:border-amber-500/30 dark:text-amber-200'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-500/10 dark:border-emerald-500/30 dark:text-emerald-200'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {flushState.flushing ? (
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  ) : (
                    <CloudUpload className="w-4 h-4 shrink-0" />
                  )}
                  <span className="truncate">
                    {flushState.flushing
                      ? 'Invio in blocco su Firestore...'
                      : flushState.lastResult?.failed
                        ? `${flushState.lastResult.flushed}/${flushState.lastResult.total} salvate`
                        : `${flushState.lastResult?.flushed || 0} operazioni salvate su DB`}
                  </span>
                </div>
                {!flushState.flushing && flushState.lastResult && (
                  <button
                    type="button"
                    onClick={() => dismissSimulatedFlushResult()}
                    className="text-xs font-semibold opacity-75 px-2 py-1"
                  >
                    Chiudi
                  </button>
                )}
              </div>
            )}

            {simulatedOps.length === 0 ? (
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 px-3 py-2.5 text-xs text-slate-500 dark:text-slate-400">
                Nessuna operazione in coda: le modifiche fatte in Test Browser appariranno qui.
              </div>
            ) : (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={flushState.flushing || readOnly}
                    onClick={() => {
                      triggerHaptic('selection');
                      if (onRequestFlushFirestoreOps) onRequestFlushFirestoreOps();
                      else void flushSimulatedFirestoreOps();
                    }}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 text-xs font-semibold rounded-xl bg-emerald-600 text-white dark:bg-emerald-400 dark:text-slate-950 disabled:opacity-50"
                  >
                    <CloudUpload className="w-4 h-4" />
                    <span>Salva DB ({simulatedOps.length})</span>
                  </button>
                  <button
                    type="button"
                    disabled={flushState.flushing}
                    onClick={() => {
                      triggerHaptic('light');
                      clearSimulatedFirestoreOps();
                    }}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                    <span>Svuota coda</span>
                  </button>
                </div>

                <SimulatedOpsQueueList
                  ops={simulatedOps}
                  context={queueContext}
                  flushing={flushState.flushing}
                  maxHeightClass="max-h-56"
                />
              </div>
            )}
          </section>

          {/* Quota & Telemetry Section */}
          <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 space-y-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Database className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                  <span>Quota Reale &amp; Dispositivi</span>
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Reset giornaliero Firebase ore 09:00 IT (00:00 PT)
                </p>
              </div>
              <a
                href={firebaseConsoleUsageUrl}
                target="_blank"
                rel="noreferrer"
                className="min-h-[36px] px-2.5 rounded-xl bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"
              >
                <span>Console</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            {(quotaExceeded || todayUsage.quotaHit) && (
              <div className="px-3 py-2.5 rounded-xl border border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-500/40 dark:bg-rose-950/35 dark:text-rose-100 text-xs flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                <span>
                  <strong>Quota Free Tier raggiunta</strong> (50.000 Read · 20.000 Write/gg).
                </span>
              </div>
            )}

            {/* Period selector */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-2.5 space-y-2">
              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                {(
                  [
                    { id: 'day', label: 'Giorno' },
                    { id: 'month', label: 'Mese' },
                    { id: 'year', label: 'Anno' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      setTelemetryPeriodMode(tab.id);
                    }}
                    className={`min-h-[38px] text-xs font-semibold rounded-lg transition-colors ${
                      telemetryPeriodMode === tab.id
                        ? 'bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                {telemetryPeriodMode === 'day' && (
                  <>
                    <input
                      type="date"
                      value={selectedTelemetryDay}
                      max={todayPtDate}
                      onChange={(e) => {
                        if (/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) {
                          setSelectedTelemetryDay(e.target.value);
                        }
                      }}
                      className="flex-1 h-11 px-3 text-base font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 [color-scheme:light] dark:[color-scheme:dark]"
                    />
                    {selectedTelemetryDay !== todayPtDate && (
                      <button
                        type="button"
                        onClick={() => setSelectedTelemetryDay(todayPtDate)}
                        className="min-h-[44px] px-3 rounded-xl border border-sky-300 dark:border-sky-500/40 text-xs font-semibold text-sky-700 dark:text-sky-300"
                      >
                        Oggi
                      </button>
                    )}
                  </>
                )}
                {telemetryPeriodMode === 'month' && (
                  <input
                    type="month"
                    value={selectedTelemetryMonth}
                    max={todayPtDate.slice(0, 7)}
                    onChange={(e) => {
                      if (/^\d{4}-\d{2}$/.test(e.target.value)) {
                        setSelectedTelemetryMonth(e.target.value);
                      }
                    }}
                    className="w-full h-11 px-3 text-base font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 [color-scheme:light] dark:[color-scheme:dark]"
                  />
                )}
                {telemetryPeriodMode === 'year' && (
                  <select
                    value={selectedTelemetryYear}
                    onChange={(e) => setSelectedTelemetryYear(e.target.value)}
                    className="w-full h-11 px-3 text-base font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 [color-scheme:light] dark:[color-scheme:dark]"
                  >
                    {availableTelemetryYears.map((yr) => (
                      <option key={yr} value={yr}>
                        {yr}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            {/* Global Quota Block */}
            <div className="rounded-2xl border border-sky-200 dark:border-sky-500/30 bg-sky-50/50 dark:bg-sky-950/20 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                    Piano Spark · Gratis
                  </div>
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                    <span className="truncate">
                      {isCloudMonitoring
                        ? 'Cloud Monitoring Globale'
                        : `Totale Multi-Browser (${selectedPeriodLabel})`}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={loadingCloudQuota}
                  onClick={() => {
                    triggerHaptic('light');
                    onRefreshCloudQuota();
                  }}
                  aria-label="Aggiorna telemetria totale"
                  className="min-h-[40px] px-3 rounded-xl border border-sky-300 dark:border-sky-500/40 bg-white dark:bg-slate-900 text-xs font-semibold text-sky-700 dark:text-sky-300 inline-flex items-center gap-1.5 shrink-0 disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingCloudQuota ? 'animate-spin' : ''}`} />
                  <span>Aggiorna</span>
                </button>
              </div>

              {cloudQuota?.source === 'cloud_monitoring' &&
              isSelectedTodayPt &&
              cloudQuota.ok === false &&
              !/requires billing|billing to be enabled|billing_required/i.test(
                `${cloudQuota.errorCode || ''} ${cloudQuota.message || ''}`
              ) ? (
                <div className="rounded-xl border border-rose-300 dark:border-rose-500/40 bg-rose-50/80 dark:bg-rose-950/30 px-3 py-2 text-xs text-rose-900 dark:text-rose-200 space-y-1">
                  <div>{cloudQuota.message || 'Errore Cloud Monitoring.'}</div>
                  {cloudQuota.errorCode === 'api_disabled' && (
                    <a href={gcpMonitoringApiUrl} target="_blank" rel="noreferrer" className="underline font-semibold block">
                      Abilita Cloud Monitoring API
                    </a>
                  )}
                  {cloudQuota.errorCode === 'permission_denied' && (
                    <a href={gcpIamUrl} target="_blank" rel="noreferrer" className="underline font-semibold block">
                      Apri permessi IAM
                    </a>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  {/* Global Reads */}
                  <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 space-y-1.5">
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        Letture ({isDailyTelemetryMode ? 'oggi PT' : 'media/gg'})
                      </span>
                      <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                        {gRead.toLocaleString('it-IT')}
                        {isDailyTelemetryMode ? ` / ${gReadLimit.toLocaleString('it-IT')}` : ' u.'}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          gReadPct >= 90
                            ? 'bg-rose-500'
                            : gReadPct >= 70
                              ? 'bg-amber-500'
                              : 'bg-emerald-500 dark:bg-emerald-400'
                        }`}
                        style={{
                          width: `${(isDailyTelemetryMode ? gRead : gReadAvgDaily) > 0 ? Math.max(1.5, gReadPct) : 0}%`,
                        }}
                      />
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {gReadPct.toFixed(1).replace('.', ',')}% · Rimaste {gReadRem.toLocaleString('it-IT')} u. (
                      {isCloudMonitoring
                        ? `${cloudQuota!.metrics!.readOpsCount.toLocaleString('it-IT')} ops`
                        : `${freeReadOps.toLocaleString('it-IT')} doc`}
                      )
                    </div>
                  </div>

                  {/* Global Writes */}
                  <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 space-y-1.5">
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        Scritture ({isDailyTelemetryMode ? 'oggi PT' : 'media/gg'})
                      </span>
                      <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                        {gWrite.toLocaleString('it-IT')}
                        {isDailyTelemetryMode ? ` / ${gWriteLimit.toLocaleString('it-IT')}` : ' u.'}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          gWritePct >= 90
                            ? 'bg-rose-500'
                            : gWritePct >= 70
                              ? 'bg-amber-500'
                              : 'bg-indigo-500 dark:bg-indigo-400'
                        }`}
                        style={{
                          width: `${(isDailyTelemetryMode ? gWrite : gWriteAvgDaily) > 0 ? Math.max(1.5, gWritePct) : 0}%`,
                        }}
                      />
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {gWritePct.toFixed(1).replace('.', ',')}% · Rimaste {gWriteRem.toLocaleString('it-IT')} u. ·{' '}
                      {(isCloudMonitoring ? cloudQuota!.metrics!.writeOpsCount : freeWriteOps).toLocaleString('it-IT')}W /{' '}
                      {(isCloudMonitoring ? cloudQuota!.metrics!.deleteOpsCount : freeDeleteOps).toLocaleString('it-IT')}D
                    </div>
                  </div>

                  {!isCloudMonitoring && mergedFreeBrowsers.length > 0 && (
                    <div className="rounded-xl bg-white/85 dark:bg-slate-900/75 border border-slate-200 dark:border-slate-800 p-2.5 space-y-1.5">
                      <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                        Per dispositivo ({selectedPeriodLabel})
                      </div>
                      <div className="space-y-1 text-[11px]">
                        {mergedFreeBrowsers.map((dev) => (
                          <div
                            key={dev.browserId}
                            className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950/60"
                          >
                            <span className="truncate text-slate-700 dark:text-slate-200">
                              {dev.browserLabel}
                              {dev.browserId === currentBrowserId ? ' (questo)' : ''}
                            </span>
                            <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100 shrink-0">
                              {dev.readUnits.toLocaleString('it-IT')}R · {dev.writeUnits.toLocaleString('it-IT')}W
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {cloudQuotaError &&
                    cloudQuotaError !== 'no_backend' &&
                    cloudQuotaError !== 'auth_required' && (
                      <div className="text-[11px] text-amber-700 dark:text-amber-300">
                        {cloudQuotaError}
                      </div>
                    )}
                </div>
              )}
            </div>

            {/* Single-browser local quota */}
            <div className="grid grid-cols-1 gap-2">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-3 space-y-1.5">
                <div className="flex items-center justify-between text-xs tabular-nums">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    Questo browser · Letture
                  </span>
                  <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                    {selectedBrowserSummary.readUnits.toLocaleString('it-IT')} u.
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      (isSelectedTodayPt && quotaExceeded) ||
                      selectedBrowserSummary.quotaHit ||
                      readPct >= 90
                        ? 'bg-rose-500'
                        : readPct >= 70
                          ? 'bg-amber-500'
                          : 'bg-sky-500 dark:bg-sky-400'
                    }`}
                    style={{
                      width: `${(isDailyTelemetryMode ? selectedBrowserSummary.readUnits : browserAvgReadUnits) > 0 ? Math.max(1.5, readPct) : 0}%`,
                    }}
                  />
                </div>
                <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {readPct.toFixed(1).replace('.', ',')}% · Rimaste{' '}
                  {readRemaining.toLocaleString('it-IT')} u.
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-3 space-y-1.5">
                <div className="flex items-center justify-between text-xs tabular-nums">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    Questo browser · Scritture
                  </span>
                  <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                    {selectedBrowserSummary.writeUnits.toLocaleString('it-IT')} u.
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      (isSelectedTodayPt && quotaExceeded) ||
                      selectedBrowserSummary.quotaHit ||
                      writePct >= 90
                        ? 'bg-rose-500'
                        : writePct >= 70
                          ? 'bg-amber-500'
                          : 'bg-indigo-500 dark:bg-indigo-400'
                    }`}
                    style={{
                      width: `${(isDailyTelemetryMode ? selectedBrowserSummary.writeUnits : browserAvgWriteUnits) > 0 ? Math.max(1.5, writePct) : 0}%`,
                    }}
                  />
                </div>
                <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {writePct.toFixed(1).replace('.', ',')}% · {browserWriteOps.toLocaleString('it-IT')} op · Risp.{' '}
                  {selectedBrowserSummary.savedInTestMode.toLocaleString('it-IT')}
                </div>
              </div>
            </div>

            {filteredBrowserRows.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Storico giorni PT ({filteredBrowserRows.length})
                  </span>
                  {confirmClearUsage ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          clearDailyFirestoreUsageHistory();
                          setConfirmClearUsage(false);
                          onSetFeedback({
                            tone: 'info',
                            text: 'Storico giornaliero Firestore azzerato su questo browser.',
                          });
                        }}
                        className="min-h-[34px] px-2.5 rounded-lg bg-rose-600 text-white text-xs font-semibold"
                      >
                        Conferma
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearUsage(false)}
                        className="min-h-[34px] px-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs text-slate-600 dark:text-slate-300"
                      >
                        No
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmClearUsage(true)}
                      className="min-h-[34px] px-2.5 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400"
                    >
                      Azzera storico
                    </button>
                  )}
                </div>

                <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden bg-slate-50/50 dark:bg-slate-950/40 max-h-60 overflow-y-auto">
                  {filteredBrowserRows.map((row) => {
                    const [y, m, d] = row.date.split('-');
                    const isRowSelected =
                      isDailyTelemetryMode && row.date === selectedTelemetryDay;
                    return (
                      <button
                        key={`mob-${row.date}`}
                        type="button"
                        onClick={() => {
                          triggerHaptic('selection');
                          setTelemetryPeriodMode('day');
                          setSelectedTelemetryDay(row.date);
                        }}
                        className={`w-full min-h-[54px] px-3.5 py-2.5 text-left flex items-center justify-between gap-3 ${
                          isRowSelected ? 'bg-sky-50/80 dark:bg-sky-950/35' : ''
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                            {d}/{m}/{y}
                            {row.date === todayPtDate ? ' · Attiva' : ''}
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            {row.readUnits.toLocaleString('it-IT')}R ·{' '}
                            {row.writeUnits.toLocaleString('it-IT')}W · Risp.{' '}
                            {row.savedInTestMode.toLocaleString('it-IT')}
                          </div>
                        </div>
                        <span
                          className={`text-[11px] font-semibold shrink-0 ${
                            row.quotaHit
                              ? 'text-rose-700 dark:text-rose-300'
                              : 'text-emerald-700 dark:text-emerald-300'
                          }`}
                        >
                          {row.quotaHit ? 'Esaurita' : 'OK'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* ==================== TAB 2: ASPETTO ==================== */}
      {activeTab === 'aspetto' && (
        <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 space-y-4">
          <div className="flex items-center gap-2">
            {settings.theme === 'dark' ? (
              <Moon className="w-4 h-4 text-brand-600 dark:text-brand-400" />
            ) : (
              <Sun className="w-4 h-4 text-brand-600 dark:text-brand-400" />
            )}
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Tema Visivo &amp; Colori
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                updateSettings({ theme: 'dark' });
              }}
              className={`min-h-[86px] p-3 rounded-2xl border text-left transition-all active:scale-[0.98] ${
                settings.theme === 'dark'
                  ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/12 ring-2 ring-brand-500/30'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between gap-1 mb-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
                  <Moon className="w-3.5 h-3.5 text-brand-500" />
                  Dark Mode
                </span>
                {settings.theme === 'dark' && (
                  <span className="text-[10px] font-semibold text-brand-700 dark:text-brand-300">
                    Attiva
                  </span>
                )}
              </div>
              <div
                className="h-7 rounded-lg border border-white/10 p-1.5 flex items-center gap-1.5"
                style={{ backgroundColor: settings.darkBgColor }}
              >
                <span className="w-2.5 h-full rounded-xs bg-brand-400" />
                <span className="flex-1 h-2 rounded-xs bg-white/15" />
                <span className="w-5 h-2 rounded-xs bg-emerald-500/70" />
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                Predefinita
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                updateSettings({ theme: 'light' });
              }}
              className={`min-h-[86px] p-3 rounded-2xl border text-left transition-all active:scale-[0.98] ${
                settings.theme === 'light'
                  ? 'border-brand-600 bg-brand-50 dark:bg-brand-500/12 ring-2 ring-brand-500/30'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between gap-1 mb-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
                  <Sun className="w-3.5 h-3.5 text-brand-600" />
                  Light Mode
                </span>
                {settings.theme === 'light' && (
                  <span className="text-[10px] font-semibold text-brand-700 dark:text-brand-300">
                    Attiva
                  </span>
                )}
              </div>
              <div
                className="h-7 rounded-lg border border-slate-300 p-1.5 flex items-center gap-1.5"
                style={{ backgroundColor: settings.lightBgColor }}
              >
                <span className="w-2.5 h-full rounded-xs bg-brand-600" />
                <span className="flex-1 h-2 rounded-xs bg-white border border-slate-200" />
                <span className="w-5 h-2 rounded-xs bg-emerald-600/80" />
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                Alta leggibilità
              </div>
            </button>
          </div>

          {(() => {
            const isDark = settings.theme === 'dark';
            const presets = isDark ? DARK_BG_PRESETS : LIGHT_BG_PRESETS;
            const activeBg = isDark ? settings.darkBgColor : settings.lightBgColor;
            const defaultBg = isDark ? DEFAULT_DARK_BG_COLOR : DEFAULT_LIGHT_BG_COLOR;
            const isPresetMatch = presets.some(
              (p) => p.hex.toLowerCase() === activeBg.toLowerCase()
            );
            const setBgColor = (hex: string) => {
              updateSettings(isDark ? { darkBgColor: hex } : { lightBgColor: hex });
            };
            return (
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/20 dark:border-white/25 shrink-0"
                      style={{ backgroundColor: activeBg }}
                    />
                    <span>Colore sfondo ({isDark ? 'Dark' : 'Light'})</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono uppercase text-slate-500 dark:text-slate-400">
                      {activeBg}
                    </span>
                    {activeBg.toLowerCase() !== defaultBg.toLowerCase() && (
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('selection');
                          setBgColor(defaultBg);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 active:scale-95 transition-transform"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Ripristina</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {presets.map((preset) => {
                    const selected = activeBg.toLowerCase() === preset.hex.toLowerCase();
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          triggerHaptic('selection');
                          setBgColor(preset.hex);
                        }}
                        className={`min-h-[50px] px-3 py-2 rounded-2xl border text-left transition-all flex items-center gap-2.5 active:scale-[0.98] ${
                          selected
                            ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/15 ring-2 ring-brand-500/25'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60'
                        }`}
                      >
                        <span
                          className="w-5 h-5 rounded-lg shrink-0 border border-black/15 dark:border-white/25"
                          style={{ backgroundColor: preset.hex }}
                        />
                        <span className="min-w-0">
                          <span className="block text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {preset.label}
                          </span>
                          <span className="block text-[10px] text-slate-500 dark:text-slate-400 truncate">
                            {selected ? 'Attivo' : preset.hint}
                          </span>
                        </span>
                      </button>
                    );
                  })}

                  <label
                    className={`min-h-[50px] px-3 py-2 rounded-2xl border text-left transition-all flex items-center gap-2.5 cursor-pointer active:scale-[0.98] ${
                      !isPresetMatch
                        ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/15 ring-2 ring-brand-500/25'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60'
                    }`}
                  >
                    <input
                      type="color"
                      aria-label="Scegli colore sfondo personalizzato"
                      value={activeBg}
                      onChange={(e) => setBgColor(e.target.value)}
                      className="sr-only"
                    />
                    <span
                      className="w-5 h-5 rounded-lg shrink-0 border border-black/20 dark:border-white/30"
                      style={{
                        background: !isPresetMatch
                          ? activeBg
                          : 'conic-gradient(from 0deg, #ef4444, #f59e0b, #10b981, #0ea5e9, #6366f1, #ec4899, #ef4444)',
                      }}
                    />
                    <span className="min-w-0">
                      <span className="block text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        Personalizzato
                      </span>
                      <span className="block text-[10px] font-mono uppercase text-slate-500 dark:text-slate-400 truncate">
                        {!isPresetMatch ? activeBg : 'Scegli'}
                      </span>
                    </span>
                  </label>
                </div>
              </div>
            );
          })()}

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <Palette className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
              <span>Colore principale</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {accentOptions.map((opt) => {
                const selected = settings.accentPalette === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      updateSettings({ accentPalette: opt.id });
                    }}
                    className={`min-h-[50px] px-3 py-2 rounded-2xl border text-left transition-all flex items-center gap-2.5 active:scale-[0.98] ${
                      selected
                        ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/15 ring-2 ring-brand-500/25'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60'
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-full shrink-0 border border-black/15 dark:border-white/20"
                      style={{ backgroundColor: opt.swatchHex }}
                    />
                    <span className="min-w-0">
                      <span className="block text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {opt.label}
                      </span>
                      <span className="block text-[10px] text-slate-500 dark:text-slate-400 truncate">
                        {selected ? 'Attivo' : opt.hint}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800 pt-1 border-t border-slate-200 dark:border-slate-800">
            {[
              {
                title: 'Sidebar desktop sempre espansa',
                desc: 'Mostra le etichette laterali su computer.',
                checked: settings.sidebarAlwaysExpanded,
                onChange: (val: boolean) => updateSettings({ sidebarAlwaysExpanded: val }),
              },
              {
                title: 'Densità layout compatta',
                desc: 'Ottimizza gli spazi esterni per più dati.',
                checked: settings.compactDensity,
                onChange: (val: boolean) => updateSettings({ compactDensity: val }),
              },
              {
                title: 'Mostra suggerimenti operativi',
                desc: 'Guide rapide e regole email nelle pagine.',
                checked: settings.showInlineTooltips,
                onChange: (val: boolean) => updateSettings({ showInlineTooltips: val }),
              },
            ].map((item) => (
              <button
                key={item.title}
                type="button"
                role="switch"
                aria-checked={item.checked}
                onClick={() => {
                  triggerHaptic('selection');
                  item.onChange(!item.checked);
                }}
                className="w-full min-h-[58px] py-2.5 flex items-center justify-between gap-3 text-left"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {item.title}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">{item.desc}</div>
                </div>
                <span
                  className={`w-11 h-6 rounded-full p-0.5 flex items-center transition-colors shrink-0 ${
                    item.checked
                      ? 'bg-brand-600 dark:bg-brand-400 justify-end'
                      : 'bg-slate-300 dark:bg-slate-700 justify-start'
                  }`}
                >
                  <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
                </span>
              </button>
            ))}
          </div>

          <div
            ref={startPageSectionRef}
            className={`pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5 scroll-mb-6 rounded-2xl transition-all duration-300 ${
              highlightStartPage
                ? 'ring-2 ring-brand-500/60 bg-brand-500/[0.06] p-2.5 -mx-2.5'
                : ''
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Pagina iniziale su questo telefono
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Solo questo dispositivo
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  updateSettings({ defaultStartSection: 'home' });
                }}
                className={`min-h-[76px] p-3 rounded-2xl border text-left transition-all active:scale-[0.98] flex flex-col justify-between gap-1.5 ${
                  settings.defaultStartSection === 'home'
                    ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/15 ring-2 ring-brand-500/25'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60'
                }`}
              >
                <span className="w-8 h-8 rounded-xl bg-brand-500/15 text-brand-600 dark:text-brand-300 flex items-center justify-center shrink-0">
                  <Home className="w-4 h-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                    Pagina Base
                  </span>
                  <span className="block text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    Tutte le pagine
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  updateSettings({ defaultStartSection: 'spesa' });
                }}
                className={`min-h-[76px] p-3 rounded-2xl border text-left transition-all active:scale-[0.98] flex flex-col justify-between gap-1.5 ${
                  settings.defaultStartSection === 'spesa'
                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/15 ring-2 ring-emerald-500/25'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60'
                }`}
              >
                <span className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
                  <ShoppingCart className="w-4 h-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                    Pagina Spesa
                  </span>
                  <span className="block text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    Apre subito Spesa
                  </span>
                </span>
              </button>
            </div>

            <div>
              <label
                htmlFor="mobile-settings-start-page"
                className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
              >
                Oppure un&apos;altra pagina
              </label>
              <select
                id="mobile-settings-start-page"
                value={settings.defaultStartSection}
                onChange={(e) =>
                  updateSettings({
                    defaultStartSection: e.target.value as DefaultStartSection,
                  })
                }
                className="w-full h-11 px-3 text-base rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 [color-scheme:light] dark:[color-scheme:dark]"
              >
                {startSectionOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>
      )}

      {/* ==================== TAB 3: CASA & SYNC ==================== */}
      {activeTab === 'sync_casa' && (
        <div className="space-y-3.5">
          {/* Gmail Sync */}
          <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 space-y-3">
            <div>
              <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                Apps Script 24/7 · Controllo automatico
              </div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 mt-0.5">
                <Mail className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                <span>Sincronizzazione Gmail INBOX</span>
              </h2>
            </div>

            <div className="rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-950/20 p-3.5 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-950 dark:text-emerald-200">
                <Cloud className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Controllo attivo sui server Google</span>
              </div>
              <p className="text-[11px] leading-relaxed text-emerald-900/85 dark:text-emerald-100/80">
                La INBOX viene controllata anche a browser spento salvando i dati direttamente su
                Firestore.
              </p>
              <a
                href={appsScriptProjectUrl}
                target="_blank"
                rel="noreferrer"
                className="min-h-[44px] w-full inline-flex items-center justify-center gap-1.5 px-3.5 rounded-xl bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950 text-xs font-semibold"
              >
                <span>Apri Apps Script</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                onConnectOrSyncGmail();
              }}
              disabled={gmailSyncing || readOnly}
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 rounded-xl bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950 text-xs font-semibold disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${gmailSyncing ? 'animate-spin' : ''}`} />
              <span>{isGmailConnected ? 'Controlla INBOX ora' : 'Sincronizza Gmail'}</span>
            </button>
          </section>

          {/* POD & Tariff */}
          <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 space-y-3">
            <div>
              <div className="text-[11px] font-medium text-sky-700 dark:text-sky-300">
                Rilevamento automatico bollette
              </div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 mt-0.5">
                <Zap className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                <span>Contatore POD &amp; Tariffa</span>
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-3">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  POD · {autoPlantMeta.podFromPdf ? 'Da PDF' : 'Impianto'}
                </div>
                <div className="text-xs font-bold font-mono text-slate-900 dark:text-slate-100 mt-0.5 break-all">
                  {homeConfig.podCode}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-3">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Tariffa · {autoPlantMeta.tariffFromBill ? 'Bolletta' : 'Default'}
                </div>
                <div className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                  {homeConfig.tariffEurPerKwh.toFixed(3).replace('.', ',')} €/kWh
                </div>
              </div>
            </div>

            {autoPlantMeta.latestBill && (
              <div className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Ultima Luce: <strong>{autoPlantMeta.latestBill.supplier}</strong> ·{' '}
                {autoPlantMeta.latestBill.period}
                {autoPlantMeta.variableRateEurPerKwh !== null &&
                  ` · Quota energia ${autoPlantMeta.variableRateEurPerKwh
                    .toFixed(3)
                    .replace('.', ',')} €/kWh`}
              </div>
            )}
          </section>

          {/* Backend Server */}
          <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 space-y-3">
            <div>
              <div className="text-[11px] font-medium flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">
                <Globe className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {!isStaticHost
                    ? 'Server attivo su questo dominio'
                    : settings.backendApiUrl
                      ? 'Backend remoto configurato'
                      : 'Modalità browser (Icecat attivo)'}
                </span>
              </div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 mt-0.5">
                <Server className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                <span>Server Backend Render</span>
              </h2>
            </div>

            <input
              type="url"
              value={backendUrlInput}
              onChange={(e) => setBackendUrlInput(e.target.value)}
              placeholder="https://tuo-server-myhome.onrender.com"
              className="w-full h-11 px-3 text-base bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-sky-500"
            />

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={testingBackend}
                onClick={() => {
                  triggerHaptic('selection');
                  onTestAndSaveBackendUrl();
                }}
                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 text-xs font-semibold text-white bg-sky-600 dark:text-slate-950 dark:bg-sky-400 rounded-xl disabled:opacity-50"
              >
                {testingBackend ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
                <span>{backendUrlInput.trim() ? 'Testa e salva' : 'Predefinito'}</span>
              </button>

              {settings.backendApiUrl && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    onClearBackendUrl();
                  }}
                  className="min-h-[44px] px-3.5 text-xs font-medium text-rose-600 dark:text-rose-400 border border-slate-200 dark:border-slate-700 rounded-xl"
                >
                  Rimuovi
                </button>
              )}
            </div>
          </section>
        </div>
      )}

      {/* ==================== TAB 4: DATABASE & MANUTENZIONE ==================== */}
      {activeTab === 'manutenzione' && (
        <div className="space-y-3.5">
          {/* Local Storage */}
          <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Cache Locale &amp; Memoria
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-3">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Cache browser</div>
                <div className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                  {storageFormatted}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {storageStats.keyCount} chiavi
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-3">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Record in app</div>
                <div className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                  {totalRecords}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {countsSummary.readings} gg · {countsSummary.documents} doc
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onClearResearchCaches();
              }}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-3.5 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
            >
              <Trash2 className="w-4 h-4 text-rose-500" />
              <span>Pulisci cache locale prodotti ({storageStats.researchKeys})</span>
            </button>
          </section>

          {/* Firebase Status */}
          <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 space-y-2.5">
            <div className="flex items-center gap-2 mb-1">
              <Database className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Stato Progetto Firebase
              </h2>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-xs">
              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Progetto</span>
                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {FIREBASE_PROJECT_ID}
                </span>
              </div>
              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Database ID</span>
                <span className="font-mono text-[11px] text-slate-800 dark:text-slate-200 truncate">
                  {FIRESTORE_DATABASE_ID}
                </span>
              </div>
              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Laptop className="w-3.5 h-3.5" />
                  <span>Stato quota</span>
                </span>
                <span
                  className={`font-semibold ${
                    quotaExceeded
                      ? 'text-amber-700 dark:text-amber-300'
                      : 'text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {quotaExceeded ? 'Quota esaurita' : 'Operativa'}
                </span>
              </div>
            </div>
          </section>

          {/* DB Cleanup Audit */}
          <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 space-y-3">
            <div className="space-y-1">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Trash2 className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                <span>Pulizia &amp; Coerenza Firestore</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Individua vecchi Articoli, allegati orfani e chunk Firestore già migrati su Backblaze
                B2.
              </p>
            </div>

            <button
              type="button"
              disabled={readOnly || auditingDb || cleaningDb}
              onClick={() => {
                triggerHaptic('selection');
                onRunDbCleanupAudit();
              }}
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 text-xs font-semibold rounded-xl bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950 disabled:opacity-50"
            >
              {auditingDb ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4" />
              )}
              <span>{auditingDb ? 'Analisi in corso...' : 'Analizza DB Firestore'}</span>
            </button>

            {readOnly && (
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 px-3 py-2.5 text-xs text-slate-500 dark:text-slate-400">
                Accedi con il tuo account Google proprietario per analizzare il DB.
              </div>
            )}

            {!readOnly && cleanupAudit && (
              <div className="space-y-3 pt-2 border-t border-slate-200/80 dark:border-slate-800/80">
                <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 px-3 py-2">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Prodotti / Documenti
                    </div>
                    <div className="font-bold font-mono text-slate-900 dark:text-slate-100">
                      {cleanupAudit.activeSummary.products} / {cleanupAudit.activeSummary.documents}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 px-3 py-2">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Obsoleti</div>
                    <div
                      className={`font-bold font-mono ${
                        cleanupAudit.candidates.length > 0 ||
                        cleanupAudit.legacyAppSettingsFieldPresent
                          ? 'text-amber-700 dark:text-amber-300'
                          : 'text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      {cleanupAudit.candidates.length +
                        (cleanupAudit.legacyAppSettingsFieldPresent ? 1 : 0)}
                    </div>
                  </div>
                </div>

                {cleanupAudit.candidates.length === 0 &&
                !cleanupAudit.legacyAppSettingsFieldPresent ? (
                  <div className="rounded-xl border border-emerald-200 dark:border-emerald-500/35 bg-emerald-50/70 dark:bg-emerald-950/25 px-3 py-2.5 text-xs text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span>Database già pulito, nessun record obsoleto trovato.</span>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCleanupKeys(new Set(cleanupAudit.candidates.map((c) => c.key)));
                          setCleanAppSettingsField(cleanupAudit.legacyAppSettingsFieldPresent);
                        }}
                        className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-medium"
                      >
                        Seleziona tutti
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCleanupKeys(new Set());
                          setCleanAppSettingsField(false);
                        }}
                        className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-medium"
                      >
                        Deseleziona
                      </button>
                    </div>

                    <div className="max-h-60 overflow-y-auto divide-y divide-slate-200/80 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
                      {cleanupAudit.legacyAppSettingsFieldPresent && (
                        <label className="flex items-start gap-3 px-3 py-2.5 min-h-[50px] text-xs cursor-pointer">
                          <input
                            type="checkbox"
                            checked={cleanAppSettingsField}
                            onChange={(e) => setCleanAppSettingsField(e.target.checked)}
                            className="w-4 h-4 mt-0.5 rounded shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              Ripulisci campo legacy su app_settings_state
                            </div>
                          </div>
                        </label>
                      )}
                      {cleanupAudit.candidates.map((item) => {
                        const checked = selectedCleanupKeys.has(item.key);
                        const labelByCat: Record<CleanupCandidateCategory, string> = {
                          legacy_article: 'Vecchio Articolo',
                          legacy_article_doc: 'Allegato Articolo',
                          orphan_research_doc: 'Allegato orfano',
                          energy_label_doc: 'Etichetta energetica',
                          orphan_vault_chunk: 'Chunk residuo',
                          legacy_vault_file: 'File Vault obsoleto',
                        };
                        return (
                          <label
                            key={item.key}
                            className="flex items-start gap-3 px-3 py-2.5 min-h-[52px] text-xs cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                const next = new Set(selectedCleanupKeys);
                                if (e.target.checked) next.add(item.key);
                                else next.delete(item.key);
                                setSelectedCleanupKeys(next);
                              }}
                              className="w-4 h-4 mt-0.5 rounded shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                                {labelByCat[item.category]}
                              </div>
                              <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {item.title}
                              </div>
                            </div>
                          </label>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      disabled={
                        cleaningDb ||
                        (selectedCleanupKeys.size === 0 &&
                          !(cleanupAudit.legacyAppSettingsFieldPresent && cleanAppSettingsField))
                      }
                      onClick={() => {
                        triggerHaptic('medium');
                        onExecuteDbCleanup();
                      }}
                      className="w-full min-h-[46px] inline-flex items-center justify-center gap-1.5 px-4 text-xs font-semibold rounded-xl bg-rose-600 text-white disabled:opacity-50"
                    >
                      {cleaningDb ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                      <span>
                        {cleaningDb
                          ? 'Pulizia...'
                          : `Elimina selezionati (${
                              selectedCleanupKeys.size +
                              (cleanupAudit.legacyAppSettingsFieldPresent && cleanAppSettingsField
                                ? 1
                                : 0)
                            })`}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ==================== QUEUE INSPECTOR SHEET (z-[80]) ==================== */}
      {showQueueSheet && (
        <SwipeableSheet
          portal
          mobileBreakpoint="md"
          onDismiss={() => setShowQueueSheet(false)}
          backdropClassName="fixed inset-0 z-[80] flex items-end bg-slate-950/60 backdrop-blur-xs animate-sheet-backdrop-in"
          sheetClassName="w-full max-h-[85dvh] flex flex-col bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 rounded-t-3xl p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-3 shadow-2xl animate-sheet-slide-up"
          ariaLabel="Operazioni simulate in coda"
        >
          <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto shrink-0" />
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800 shrink-0">
            <div>
              <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Coda Locale ({simulatedOps.length})
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Modifiche salvate in locale in attesa di invio DB
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowQueueSheet(false)}
              className="w-10 h-10 -mr-1 rounded-xl flex items-center justify-center text-slate-400"
              aria-label="Chiudi"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto">
            {simulatedOps.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                La coda è vuota.
              </div>
            ) : (
              <SimulatedOpsQueueList
                ops={simulatedOps}
                context={queueContext}
                flushing={flushState.flushing}
                maxHeightClass="max-h-72"
              />
            )}
          </div>
          {simulatedOps.length > 0 && (
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 shrink-0">
              <button
                type="button"
                disabled={flushState.flushing || readOnly}
                onClick={() => {
                  setShowQueueSheet(false);
                  if (onRequestFlushFirestoreOps) onRequestFlushFirestoreOps();
                  else void flushSimulatedFirestoreOps();
                }}
                className="min-h-[46px] rounded-xl bg-emerald-600 text-white dark:bg-emerald-400 dark:text-slate-950 text-xs font-semibold"
              >
                Salva tutto su DB
              </button>
              <button
                type="button"
                disabled={flushState.flushing}
                onClick={() => {
                  clearSimulatedFirestoreOps();
                  setShowQueueSheet(false);
                }}
                className="min-h-[46px] rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-rose-600 dark:text-rose-400"
              >
                Svuota coda
              </button>
            </div>
          )}
        </SwipeableSheet>
      )}

      {/* ==================== MORE ACTIONS SHEET (z-[80]) ==================== */}
      {showMoreSheet && (
        <SwipeableSheet
          portal
          mobileBreakpoint="md"
          onDismiss={() => setShowMoreSheet(false)}
          backdropClassName="fixed inset-0 z-[80] flex items-end bg-slate-950/60 backdrop-blur-xs animate-sheet-backdrop-in"
          sheetClassName="w-full max-h-[85dvh] overflow-y-auto bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 rounded-t-3xl p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-1.5 shadow-2xl animate-sheet-slide-up"
          ariaLabel="Azioni sistema"
        >
          <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-2" />
          <div className="px-2 pb-2 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Azioni Impostazioni
            </div>
            <button
              type="button"
              onClick={() => setShowMoreSheet(false)}
              className="w-10 h-10 -mr-1 rounded-xl flex items-center justify-center text-slate-400"
              aria-label="Chiudi menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setShowMoreSheet(false);
              onExportBackup();
              onSetFeedback({ tone: 'ok', text: 'Backup JSON completo esportato.' });
            }}
            className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-semibold text-sky-700 dark:text-sky-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>Esporta Backup JSON completo</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowMoreSheet(false);
              setConfirmResetSheet(true);
            }}
            className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
          >
            <RotateCcw className="w-4 h-4 shrink-0" />
            <span>Ripristina impostazioni predefinite</span>
          </button>

          <button
            type="button"
            onClick={() => setShowMoreSheet(false)}
            className="min-h-[44px] w-full rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 mt-1"
          >
            Annulla
          </button>
        </SwipeableSheet>
      )}

      {/* ==================== CONFIRM RESET SHEET (z-[85]) ==================== */}
      {confirmResetSheet && (
        <SwipeableSheet
          portal
          mobileBreakpoint="md"
          onDismiss={() => setConfirmResetSheet(false)}
          backdropClassName="fixed inset-0 z-[85] flex items-end bg-slate-950/60 backdrop-blur-xs animate-sheet-backdrop-in"
          sheetClassName="w-full bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 rounded-t-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 shadow-2xl animate-sheet-slide-up"
          ariaLabel="Conferma ripristino impostazioni"
        >
          <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto" />
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Ripristinare le impostazioni predefinite?
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Verranno riattivate Dark Mode, Modalità Test Browser e Densità compatta. I dati
              salvati nel database non vengono toccati.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setConfirmResetSheet(false)}
              className="min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              Annulla
            </button>
            <button
              type="button"
              onClick={() => {
                triggerHaptic('medium');
                setConfirmResetSheet(false);
                onResetAllSettings();
              }}
              className="min-h-[44px] rounded-xl bg-rose-600 text-white text-xs font-semibold"
            >
              Ripristina
            </button>
          </div>
        </SwipeableSheet>
      )}

      {typeof document !== 'undefined' ? createPortal(bottomDockPortalNode, document.body) : null}
    </div>
  );
}
