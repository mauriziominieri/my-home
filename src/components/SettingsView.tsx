import { useEffect, useMemo, useRef, useState } from 'react';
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
  Palette,
  RefreshCw,
  RotateCcw,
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
  auth,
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
  getFirestoreQuotaDayIsoDate,
  isFirestoreQuotaExceededActive,
  resetFirestoreWriteStats,
  SimulatedFirestoreOp,
  SimulatedFlushState,
  subscribeDailyFirestoreUsage,
  subscribeFirestoreQuotaExceeded,
  subscribeFirestoreWriteStats,
  subscribeSimulatedFirestoreOps,
  subscribeSimulatedFlushState,
} from '../firebase';
import {
  SimulatedOpsQueueList,
  SimulatedQueueContext,
} from './SimulatedOpsQueueList';
import { SettingsMobileView } from './SettingsMobileView';
import { BillRecord, HomeArticleRecord, HomeSystemConfig } from '../types/home';
import {
  AppAccentPalette,
  DARK_BG_PRESETS,
  DEFAULT_DARK_BG_COLOR,
  DEFAULT_LIGHT_BG_COLOR,
  DefaultStartSection,
  LIGHT_BG_PRESETS,
  sanitizeBackendApiUrl,
  useAppSettings,
} from '../utils/appSettings';
import {
  isStaticHostingOrigin,
  markSameOriginBackendUnavailable,
  resetBackendAvailabilityCache,
  resolveApiUrl,
} from '../utils/apiBase';
import {
  BrowserTelemetryDevice,
  checkRenderTelemetrySupport,
  doesPtDateMatchPeriod,
  entryToBrowserTelemetryDevice,
  getBrowserDeviceInfo,
  invalidateRenderTelemetrySupportCache,
  mergeBrowserTelemetryForPeriod,
  parseAllBrowserTelemetryFromArticles,
  TelemetryPeriodMode,
} from '../utils/telemetrySync';
import {
  auditFirestoreCleanup,
  CleanupCandidateCategory,
  executeFirestoreCleanup,
  FirestoreCleanupAuditReport,
} from '../utils/dbCleanup';

const ITALIAN_MONTH_NAMES = [
  'Gennaio',
  'Febbraio',
  'Marzo',
  'Aprile',
  'Maggio',
  'Giugno',
  'Luglio',
  'Agosto',
  'Settembre',
  'Ottobre',
  'Novembre',
  'Dicembre',
];

function formatTelemetryPeriodLabel(
  mode: TelemetryPeriodMode,
  value: string,
  todayKey: string
): string {
  if (mode === 'day') {
    const [y, m, d] = value.split('-');
    const dateIt = y && m && d ? `${d}/${m}/${y}` : value;
    return value === todayKey ? `oggi PT · ${dateIt}` : dateIt;
  }
  if (mode === 'month') {
    const [y, m] = value.split('-');
    const monthIdx = Number(m) - 1;
    const monthName = ITALIAN_MONTH_NAMES[monthIdx] || m;
    return y ? `${monthName} ${y}` : value;
  }
  return `Anno ${value}`;
}

type SettingsSectionId =
  | 'test_mode'
  | 'quota'
  | 'appearance'
  | 'gmail_sync'
  | 'pod_tariff'
  | 'backend_server'
  | 'local_cache'
  | 'firebase_status'
  | 'db_cleanup';

const DEFAULT_SETTINGS_SECTIONS: readonly SettingsSectionId[] = [
  'test_mode',
  'quota',
  'appearance',
  'gmail_sync',
  'pod_tariff',
  'backend_server',
  'local_cache',
  'firebase_status',
  'db_cleanup',
];

const WIDE_SETTINGS_SECTIONS = new Set<SettingsSectionId>([
  'test_mode',
  'quota',
  'backend_server',
  'db_cleanup',
]);

interface CloudFirestoreQuotaPayload {
  ok: boolean;
  configured?: boolean;
  source?: 'cloud_monitoring' | 'multi_browser_sync';
  freeSparkFallbackReason?: 'missing_service_account' | 'billing_required';
  periodMode?: TelemetryPeriodMode;
  periodValue?: string;
  activeDays?: number;
  ptDate?: string;
  windowStartIso?: string;
  windowEndIso?: string;
  resetIso?: string;
  projectId?: string;
  databaseId?: string;
  usedDedicatedReadOnlyVar?: boolean;
  fetchedAt?: number;
  cached?: boolean;
  limits?: {
    readUnits: number;
    writeUnits: number;
    deletes: number;
  };
  metrics?: {
    billableReadUnits: number;
    billableRealtimeReadUnits: number;
    totalReadUnits: number;
    billableWriteUnits: number;
    totalWriteUnits: number;
    readOpsCount: number;
    writeOpsCount: number;
    deleteOpsCount: number;
  };
  browsers?: BrowserTelemetryDevice[];
  dailyRecords?: BrowserTelemetryDevice[];
  hasEnterpriseBillingMetrics?: boolean;
  diagnostics?: {
    totalSeriesCount: number;
    failedQueriesCount: number;
    firstError?: string;
    detectedResourceTypes?: string[];
    detectedDatabaseIds?: string[];
    matchedMetrics?: string[];
    availableFirestoreMetricsSample?: string[];
  };
  reason?: string;
  errorCode?: string;
  message?: string;
}

const ACCENT_PALETTE_OPTIONS: {
  id: AppAccentPalette;
  label: string;
  hint: string;
  swatchHex: string;
}[] = [
  { id: 'sky', label: 'Blu Cielo', hint: 'Predefinita', swatchHex: '#0ea5e9' },
  { id: 'amber', label: 'Giallo Ambra', hint: 'Calda', swatchHex: '#f59e0b' },
  { id: 'emerald', label: 'Verde Smeraldo', hint: 'Naturale', swatchHex: '#10b981' },
  { id: 'teal', label: 'Ottanio', hint: 'Riposante', swatchHex: '#14b8a6' },
  { id: 'indigo', label: 'Indaco', hint: 'Moderna', swatchHex: '#6366f1' },
];

const APPS_SCRIPT_PROJECT_URL =
  'https://script.google.com/u/1/home/projects/1Xv8LKzCxqu2n05njAGj9iMZLEETUD-uyUkaSkzThum6FmOStyTFiq5kh/edit';

interface SettingsViewProps {
  homeConfig: HomeSystemConfig;
  autoPlantMeta: {
    latestBill: BillRecord | null;
    podFromPdf: boolean;
    tariffFromBill: boolean;
    variableRateEurPerKwh: number | null;
  };
  readOnly: boolean;
  userEmail: string | null;
  isGmailConnected: boolean;
  gmailSyncing: boolean;
  onConnectOrSyncGmail: () => void;
  onExportBackup: () => void;
  onRequestEnableFirestoreWrites?: () => void;
  onRequestFlushFirestoreOps?: () => void;
  queueContext?: SimulatedQueueContext;
  telemetryArticles?: HomeArticleRecord[];
  countsSummary: {
    readings: number;
    climateLogs: number;
    electricityBills: number;
    waterBills: number;
    tariBills: number;
    gsePayments: number;
    researches: number;
    documents: number;
    carLogs: number;
    reminders?: number;
    vintedSales?: number;
    workPayslips?: number;
    groceries: number;
  };
  focusRequest?: { section: 'start_page'; nonce: number } | null;
}

type SettingsTabId = 'test_quota' | 'aspetto' | 'sync_casa' | 'manutenzione' | 'tutte';

function getInitialSettingsTab(): SettingsTabId {
  if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
    return 'tutte';
  }
  return 'test_quota';
}

const START_SECTION_OPTIONS: { value: DefaultStartSection; label: string }[] = [
  { value: 'home', label: 'Pagina Base (menu principale)' },
  { value: 'spesa', label: 'Spesa' },
  { value: 'ricette', label: 'Ricette' },
  { value: 'remember_last', label: 'Ricorda ultima pagina aperta' },
  { value: 'panoramica', label: 'Panoramica' },
  { value: 'consumi', label: 'Consumi Annuali' },
  { value: 'domotica', label: 'Clima & Domotica' },
  { value: 'mappa', label: 'Mappa Casa' },
  { value: 'mappa2', label: 'Mappa 2 (3D)' },
  { value: 'bollette', label: 'Bollette' },
  { value: 'ricerche', label: 'Prodotti' },
  { value: 'documenti', label: 'Documenti' },
  { value: 'macchina', label: 'Macchina' },
  { value: 'promemoria', label: 'Promemoria' },
  { value: 'vinted', label: 'Vinted' },
  { value: 'pasticci', label: 'Pasticci' },
  { value: 'lavoro', label: 'Lavoro' },
  { value: 'info', label: 'Info Utili' },
];

function measureLocalStorageBytes(): { totalBytes: number; keyCount: number; researchKeys: number } {
  if (typeof window === 'undefined') return { totalBytes: 0, keyCount: 0, researchKeys: 0 };
  try {
    let totalBytes = 0;
    let keyCount = 0;
    let researchKeys = 0;
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (!k) continue;
      if (k.startsWith('myhome_') || k.startsWith('research_')) {
        const val = window.localStorage.getItem(k) || '';
        totalBytes += (k.length + val.length) * 2;
        keyCount += 1;
        if (k.includes('research') || k.includes('ricerche')) {
          researchKeys += 1;
        }
      }
    }
    return { totalBytes, keyCount, researchKeys };
  } catch {
    return { totalBytes: 0, keyCount: 0, researchKeys: 0 };
  }
}

export function SettingsView({
  homeConfig,
  autoPlantMeta,
  readOnly,
  userEmail,
  isGmailConnected,
  gmailSyncing,
  onConnectOrSyncGmail,
  onExportBackup,
  onRequestEnableFirestoreWrites,
  onRequestFlushFirestoreOps,
  queueContext,
  telemetryArticles = [],
  countsSummary,
  focusRequest,
}: SettingsViewProps) {
  const { settings, updateSettings, resetSettings } = useAppSettings();
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => setIsMobileViewport(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const [activeTab, setActiveTab] = useState<SettingsTabId>(() =>
    focusRequest?.section === 'start_page' ? 'aspetto' : getInitialSettingsTab()
  );
  const [highlightStartPage, setHighlightStartPage] = useState(false);
  const startPageSectionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isMobileViewport || !focusRequest || focusRequest.section !== 'start_page') return;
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
  }, [focusRequest, isMobileViewport]);

  const [writeStats, setWriteStats] = useState<FirestoreWriteStats>({
    writesDisabled: settings.firestoreWritesDisabled,
    writesSavedCount: 0,
    writesExecutedCount: 0,
    lastActionLabel: null,
    lastActionAt: null,
  });
  const [quotaExceeded, setQuotaExceeded] = useState(() => isFirestoreQuotaExceededActive());
  const [simulatedOps, setSimulatedOps] = useState<SimulatedFirestoreOp[]>([]);
  const [flushState, setFlushState] = useState<SimulatedFlushState>({
    flushing: false,
    lastResult: null,
  });
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'info' | 'warn'; text: string } | null>(
    null
  );
  const [storageStats, setStorageStats] = useState(() => measureLocalStorageBytes());
  const [dailyUsage, setDailyUsage] = useState<DailyFirestoreUsageEntry[]>([]);
  const [confirmClearUsageHistory, setConfirmClearUsageHistory] = useState(false);
  const [backendUrlInput, setBackendUrlInput] = useState(() => settings.backendApiUrl || '');
  const [testingBackend, setTestingBackend] = useState(false);
  const [cloudQuota, setCloudQuota] = useState<CloudFirestoreQuotaPayload | null>(null);
  const [loadingCloudQuota, setLoadingCloudQuota] = useState(false);
  const [cloudQuotaError, setCloudQuotaError] = useState<string | null>(null);
  const initialPtDay = useMemo(() => getFirestoreQuotaDayIsoDate(), []);
  const [telemetryPeriodMode, setTelemetryPeriodMode] = useState<TelemetryPeriodMode>('day');
  const [selectedTelemetryDay, setSelectedTelemetryDay] = useState(initialPtDay);
  const [selectedTelemetryMonth, setSelectedTelemetryMonth] = useState(() =>
    initialPtDay.slice(0, 7)
  );
  const [selectedTelemetryYear, setSelectedTelemetryYear] = useState(() =>
    initialPtDay.slice(0, 4)
  );
  const selectedPeriodValue =
    telemetryPeriodMode === 'day'
      ? selectedTelemetryDay
      : telemetryPeriodMode === 'month'
        ? selectedTelemetryMonth
        : selectedTelemetryYear;
  const isStaticHost = useMemo(() => isStaticHostingOrigin(), []);
  const [cleanupAudit, setCleanupAudit] = useState<FirestoreCleanupAuditReport | null>(null);
  const [selectedCleanupKeys, setSelectedCleanupKeys] = useState<Set<string>>(() => new Set());
  const [cleanAppSettingsField, setCleanAppSettingsField] = useState(true);
  const [auditingDb, setAuditingDb] = useState(false);
  const [cleaningDb, setCleaningDb] = useState(false);

  useEffect(() => {
    setBackendUrlInput(settings.backendApiUrl || '');
  }, [settings.backendApiUrl]);

  async function handleRunDbCleanupAudit() {
    if (auditingDb || readOnly) return;
    setAuditingDb(true);
    try {
      const report = await auditFirestoreCleanup();
      setCleanupAudit(report);
      setSelectedCleanupKeys(new Set(report.candidates.map((c) => c.key)));
      setCleanAppSettingsField(report.legacyAppSettingsFieldPresent);
      if (report.candidates.length === 0 && !report.legacyAppSettingsFieldPresent) {
        setFeedback({
          tone: 'ok',
          text: `Analisi completata (${report.totalScannedDocs} record verificati): il database Firestore è già pulito e coerente con le sezioni attuali di my-home.`,
        });
      }
    } catch (err) {
      setFeedback({
        tone: 'warn',
        text: err instanceof Error ? err.message : 'Errore durante la scansione del database Firestore.',
      });
    } finally {
      setAuditingDb(false);
    }
  }

  async function handleExecuteDbCleanup() {
    if (!cleanupAudit || cleaningDb || readOnly) return;
    if (settings.firestoreWritesDisabled) {
      setFeedback({
        tone: 'warn',
        text: 'Disattiva temporaneamente la Modalità Test Browser per poter cancellare i vecchi record da Firestore.',
      });
      return;
    }
    const chosen = cleanupAudit.candidates.filter((c) => selectedCleanupKeys.has(c.key));
    const cleanField = cleanupAudit.legacyAppSettingsFieldPresent && cleanAppSettingsField;
    if (chosen.length === 0 && !cleanField) return;
    setCleaningDb(true);
    try {
      const res = await executeFirestoreCleanup(chosen, {
        cleanLegacyAppSettingsField: cleanField,
      });
      const updatedReport = await auditFirestoreCleanup();
      setCleanupAudit(updatedReport);
      setSelectedCleanupKeys(new Set(updatedReport.candidates.map((c) => c.key)));
      setCleanAppSettingsField(updatedReport.legacyAppSettingsFieldPresent);
      setFeedback({
        tone: 'ok',
        text: `Pulizia Firestore completata: ${res.deletedDocs} record obsoleti eliminati${
          res.deletedExternalS3Keys > 0 ? ` (+ ${res.deletedExternalS3Keys} file su Backblaze B2)` : ''
        }${res.updatedSettingsDoc ? ' · impostazioni app ripulite' : ''}.`,
      });
    } catch (err) {
      setFeedback({
        tone: 'warn',
        text: err instanceof Error ? err.message : 'Errore durante la pulizia del database Firestore.',
      });
    } finally {
      setCleaningDb(false);
    }
  }

  const currentDevice = useMemo(() => getBrowserDeviceInfo(), []);

  async function fetchCloudMonitoringQuota(
    forceRefresh = false,
    modeOverride: TelemetryPeriodMode = telemetryPeriodMode,
    valueOverride: string = selectedPeriodValue
  ) {
    const query = new URLSearchParams();
    if (forceRefresh) query.set('refresh', '1');
    query.set('period', modeOverride);
    query.set('value', valueOverride);
    const endpoint = resolveApiUrl(`/api/firestore/quota?${query.toString()}`);
    if (!endpoint) {
      setCloudQuota(null);
      setCloudQuotaError('no_backend');
      return;
    }
    const currentUser = auth.currentUser;
    if (!currentUser || !userEmail) {
      setCloudQuota(null);
      setCloudQuotaError('auth_required');
      return;
    }

    setLoadingCloudQuota(true);
    setCloudQuotaError(null);
    try {
      const idToken = await currentUser.getIdToken();
      const healthEndpoint = resolveApiUrl('/api/health');
      if (forceRefresh && healthEndpoint) {
        invalidateRenderTelemetrySupportCache(healthEndpoint);
      }
      const telemetrySupported = await checkRenderTelemetrySupport(healthEndpoint);
      const telemetryEndpoint = resolveApiUrl('/api/firestore/telemetry');
      if (telemetrySupported && telemetryEndpoint) {
        await fetch(telemetryEndpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            ptDate: todayUsage.date,
            browserId: currentDevice.browserId,
            browserLabel: currentDevice.browserLabel,
            reads: todayUsage.reads,
            readUnits: todayUsage.readUnits,
            writes: todayUsage.writes,
            deletes: todayUsage.deletes,
            writeUnits: todayUsage.writeUnits,
            savedInTestMode: todayUsage.savedInTestMode,
            quotaHit: Boolean(todayUsage.quotaHit),
            ...(dailyUsage.length > 0 ? { entries: dailyUsage } : {}),
          }),
          signal: AbortSignal.timeout(12_000),
        }).catch(() => null);
      }

      const resp = await fetch(endpoint, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${idToken}`,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(45_000),
      });
      const contentType = (resp.headers.get('content-type') || '').toLowerCase();
      if (!contentType.includes('application/json')) {
        if (!settings.backendApiUrl && !isStaticHost && (resp.status === 404 || resp.status === 405)) {
          markSameOriginBackendUnavailable();
        }
        throw new Error(
          resp.status === 404
            ? 'Endpoint /api/firestore/quota non ancora presente sul server backend collegato (esegui il push/deploy di server.ts).'
            : `Risposta non valida dal backend (HTTP ${resp.status})`
        );
      }
      const data = (await resp.json().catch(() => null)) as CloudFirestoreQuotaPayload | null;
      if (!data || typeof data.ok !== 'boolean') {
        throw new Error(`Risposta JSON non valida (HTTP ${resp.status})`);
      }

      const rawQuotaErr = `${data.errorCode || ''} ${data.message || ''}`;
      const isBillingErr = /requires billing|billing to be enabled|billing_required/i.test(
        rawQuotaErr
      );
      if (data.ok === false && isBillingErr) {
        setCloudQuota({
          ok: true,
          configured: true,
          source: 'multi_browser_sync',
          freeSparkFallbackReason: 'billing_required',
          ptDate: todayUsage.date,
          fetchedAt: Date.now(),
        });
        if (!telemetrySupported) {
          setCloudQuotaError(
            'Backend Render in attesa di aggiornamento di server.ts: intanto è attiva la sincronizzazione gratuita via Firestore.'
          );
        }
      } else {
        setCloudQuota(data);
        if (!telemetrySupported && data.source !== 'cloud_monitoring') {
          setCloudQuotaError(
            'Backend Render in attesa di aggiornamento di server.ts: intanto è attiva la sincronizzazione gratuita via Firestore.'
          );
        }
      }
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : '';
      const isNetworkOrCors =
        err instanceof TypeError || /failed to fetch|networkerror|load failed/i.test(rawMsg);
      if (isNetworkOrCors) {
        const healthUrl = resolveApiUrl('/api/health');
        let healthOk = false;
        if (healthUrl) {
          try {
            const healthResp = await fetch(healthUrl, {
              method: 'GET',
              mode: 'cors',
              signal: AbortSignal.timeout(10_000),
            });
            healthOk = healthResp.ok;
          } catch {
            healthOk = false;
          }
        }
        setCloudQuotaError(
          healthOk
            ? 'Il server Render è acceso, ma ha bloccato /api/firestore/quota: attendi il termine del deploy di server.ts su Render.'
            : 'Backend Render non raggiungibile al momento: uso il riepilogo sincronizzato locale/Firestore.'
        );
      } else if (err instanceof DOMException && err.name === 'TimeoutError') {
        setCloudQuotaError(
          'Timeout attesa backend Render (avvio da stand-by): uso il riepilogo sincronizzato locale/Firestore.'
        );
      } else {
        setCloudQuotaError(rawMsg || 'Impossibile contattare il backend Render.');
      }
    } finally {
      setLoadingCloudQuota(false);
    }
  }

  useEffect(() => {
    void fetchCloudMonitoringQuota(false, telemetryPeriodMode, selectedPeriodValue);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userEmail, settings.backendApiUrl, telemetryPeriodMode, selectedPeriodValue]);

  useEffect(() => subscribeFirestoreWriteStats(setWriteStats), []);
  useEffect(() => subscribeDailyFirestoreUsage(setDailyUsage), []);
  useEffect(() => subscribeFirestoreQuotaExceeded(setQuotaExceeded), []);
  useEffect(() => subscribeSimulatedFirestoreOps(setSimulatedOps), []);
  useEffect(() => subscribeSimulatedFlushState(setFlushState), []);

  const todayPtDate = getFirestoreQuotaDayIsoDate();
  const todayUsage = useMemo(() => {
    return (
      dailyUsage.find((d) => d.date === todayPtDate) ?? {
        date: todayPtDate,
        writes: 0,
        deletes: 0,
        reads: 0,
        readUnits: 0,
        writeUnits: 0,
        savedInTestMode: 0,
        settingsWrites: 0,
      }
    );
  }, [dailyUsage, todayPtDate]);
  const todayWriteOps = todayUsage.writes + todayUsage.deletes;

  const allFirestoreTelemetryRecords = useMemo(
    () => parseAllBrowserTelemetryFromArticles(telemetryArticles),
    [telemetryArticles]
  );

  const availableTelemetryYears = useMemo(() => {
    const years = new Set<string>([todayPtDate.slice(0, 4)]);
    const prevYear = Number(todayPtDate.slice(0, 4)) - 1;
    if (Number.isFinite(prevYear) && prevYear >= 2020) years.add(String(prevYear));
    for (const d of dailyUsage) {
      if (/^\d{4}-/.test(d.date)) years.add(d.date.slice(0, 4));
    }
    for (const rec of allFirestoreTelemetryRecords) {
      if (/^\d{4}-/.test(rec.ptDate)) years.add(rec.ptDate.slice(0, 4));
    }
    return [...years].sort((a, b) => b.localeCompare(a));
  }, [dailyUsage, allFirestoreTelemetryRecords, todayPtDate]);

  const filteredBrowserRows = useMemo(() => {
    if (telemetryPeriodMode === 'day') return dailyUsage;
    return dailyUsage.filter((row) =>
      doesPtDateMatchPeriod(row.date, telemetryPeriodMode, selectedPeriodValue)
    );
  }, [dailyUsage, telemetryPeriodMode, selectedPeriodValue]);

  const selectedBrowserSummary = useMemo(() => {
    const matching = dailyUsage.filter((row) =>
      doesPtDateMatchPeriod(row.date, telemetryPeriodMode, selectedPeriodValue)
    );
    return matching.reduce(
      (acc, row) => ({
        writes: acc.writes + row.writes,
        deletes: acc.deletes + row.deletes,
        reads: acc.reads + row.reads,
        readUnits: acc.readUnits + row.readUnits,
        writeUnits: acc.writeUnits + row.writeUnits,
        savedInTestMode: acc.savedInTestMode + row.savedInTestMode,
        settingsWrites: acc.settingsWrites + row.settingsWrites,
        quotaHit: acc.quotaHit || Boolean(row.quotaHit),
        quotaHitAt: Math.max(acc.quotaHitAt || 0, row.quotaHitAt || 0) || undefined,
        activeDays: acc.activeDays + 1,
      }),
      {
        writes: 0,
        deletes: 0,
        reads: 0,
        readUnits: 0,
        writeUnits: 0,
        savedInTestMode: 0,
        settingsWrites: 0,
        quotaHit: false,
        quotaHitAt: undefined as number | undefined,
        activeDays: 0,
      }
    );
  }, [dailyUsage, telemetryPeriodMode, selectedPeriodValue]);

  const isDailyTelemetryMode = telemetryPeriodMode === 'day';
  const isSelectedTodayPt = isDailyTelemetryMode && selectedPeriodValue === todayPtDate;
  const selectedPeriodLabel = formatTelemetryPeriodLabel(
    telemetryPeriodMode,
    selectedPeriodValue,
    todayPtDate
  );

  const browserWriteOps = selectedBrowserSummary.writes + selectedBrowserSummary.deletes;
  const browserAvgReadUnits =
    selectedBrowserSummary.activeDays > 0
      ? Math.round(selectedBrowserSummary.readUnits / selectedBrowserSummary.activeDays)
      : 0;
  const browserAvgWriteUnits =
    selectedBrowserSummary.activeDays > 0
      ? Math.round(selectedBrowserSummary.writeUnits / selectedBrowserSummary.activeDays)
      : 0;
  const readPct = Math.min(
    100,
    ((isDailyTelemetryMode ? selectedBrowserSummary.readUnits : browserAvgReadUnits) /
      DAILY_FREE_READS_LIMIT) *
      100
  );
  const readRemaining = Math.max(0, DAILY_FREE_READS_LIMIT - selectedBrowserSummary.readUnits);
  const writePct = Math.min(
    100,
    ((isDailyTelemetryMode ? selectedBrowserSummary.writeUnits : browserAvgWriteUnits) /
      DAILY_FREE_WRITES_LIMIT) *
      100
  );
  const writeRemaining = Math.max(0, DAILY_FREE_WRITES_LIMIT - selectedBrowserSummary.writeUnits);

  const mergedFreeBrowsers = useMemo(() => {
    const localDevices = dailyUsage.map((entry) =>
      entryToBrowserTelemetryDevice(entry, currentDevice.browserId, currentDevice.browserLabel)
    );
    const renderDevices =
      Array.isArray(cloudQuota?.dailyRecords) && cloudQuota.dailyRecords.length > 0
        ? cloudQuota.dailyRecords
        : Array.isArray(cloudQuota?.browsers)
          ? cloudQuota.browsers
          : [];
    return mergeBrowserTelemetryForPeriod(
      [allFirestoreTelemetryRecords, renderDevices, localDevices],
      telemetryPeriodMode,
      selectedPeriodValue
    );
  }, [
    dailyUsage,
    currentDevice,
    allFirestoreTelemetryRecords,
    cloudQuota?.dailyRecords,
    cloudQuota?.browsers,
    telemetryPeriodMode,
    selectedPeriodValue,
  ]);

  const firebaseConsoleUsageUrl = `https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/firestore/databases/${FIRESTORE_DATABASE_ID}/usage`;
  const gcpMonitoringApiUrl = `https://console.cloud.google.com/apis/library/monitoring.googleapis.com?project=${encodeURIComponent(cloudQuota?.projectId || FIREBASE_PROJECT_ID)}`;
  const gcpIamUrl = `https://console.cloud.google.com/iam-admin/iam?project=${encodeURIComponent(cloudQuota?.projectId || FIREBASE_PROJECT_ID)}`;

  const totalRecords = useMemo(
    () =>
      Object.values(countsSummary).reduce((sum, n) => sum + (Number.isFinite(n) ? n : 0), 0),
    [countsSummary]
  );

  const storageFormatted = useMemo(() => {
    if (storageStats.totalBytes < 1024) return `${storageStats.totalBytes} B`;
    if (storageStats.totalBytes < 1024 * 1024) {
      return `${(storageStats.totalBytes / 1024).toFixed(1).replace('.', ',')} KB`;
    }
    return `${(storageStats.totalBytes / (1024 * 1024)).toFixed(2).replace('.', ',')} MB`;
  }, [storageStats.totalBytes]);

  function handleClearResearchCaches() {
    if (typeof window === 'undefined') return;
    let removed = 0;
    try {
      const toRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const key = window.localStorage.key(i);
        if (!key) continue;
        if (
          key.startsWith('myhome_research_') ||
          key.startsWith('myhome_ricerche_') ||
          key.startsWith('research_variants_')
        ) {
          toRemove.push(key);
        }
      }
      for (const k of toRemove) {
        window.localStorage.removeItem(k);
        removed += 1;
      }
    } catch {
      // ignore
    }
    setStorageStats(measureLocalStorageBytes());
    setFeedback({
      tone: 'info',
      text:
        removed > 0
          ? `Cache locale prodotti pulita (${removed} voci rimosse).`
          : 'Nessuna cache locale prodotti da rimuovere.',
    });
  }

  function handleResetAllSettings() {
    resetSettings();
    setStorageStats(measureLocalStorageBytes());
    setFeedback({
      tone: 'ok',
      text: 'Impostazioni ripristinate ai valori predefiniti (Dark Mode, Modalità Test e Densità compatta attive) e sincronizzate sul cloud.',
    });
  }

  async function handleTestAndSaveBackendUrl() {
    const cleaned = sanitizeBackendApiUrl(backendUrlInput);
    if (backendUrlInput.trim() && !cleaned) {
      setFeedback({
        tone: 'warn',
        text: 'Inserisci un URL HTTPS/HTTP valido (es. https://mio-server.onrender.com).',
      });
      return;
    }
    if (!cleaned) {
      updateSettings({ backendApiUrl: '' });
      resetBackendAvailabilityCache();
      setFeedback({
        tone: 'info',
        text: 'URL server backend rimosso: resta attiva la ricerca diretta browser.',
      });
      return;
    }
    setTestingBackend(true);
    try {
      const resp = await fetch(`${cleaned}/api/health`, {
        method: 'GET',
        mode: 'cors',
        signal: AbortSignal.timeout(7_000),
      });
      const ct = (resp.headers.get('content-type') || '').toLowerCase();
      if (!resp.ok || !ct.includes('application/json')) {
        throw new Error(`Risposta non valida (HTTP ${resp.status})`);
      }
      const data = (await resp.json()) as { ok?: boolean };
      if (!data.ok) throw new Error('Healthcheck negativo');
      updateSettings({ backendApiUrl: cleaned });
      resetBackendAvailabilityCache();
      setBackendUrlInput(cleaned);
      setFeedback({
        tone: 'ok',
        text: `Backend connesso e salvato (${cleaned}).`,
      });
    } catch (err) {
      updateSettings({ backendApiUrl: cleaned });
      resetBackendAvailabilityCache();
      setFeedback({
        tone: 'warn',
        text: `URL salvato (${cleaned}), ma il test di connessione non ha risposto (${
          err instanceof Error ? err.message : 'errore rete/CORS'
        }).`,
      });
    } finally {
      setTestingBackend(false);
    }
  }

  function handleClearBackendUrl() {
    setBackendUrlInput('');
    updateSettings({ backendApiUrl: '' });
    resetBackendAvailabilityCache();
    setFeedback({
      tone: 'info',
      text: 'URL backend remoto scollegato.',
    });
  }

  const cardCls =
    'bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 transition-colors';
  const subSurfaceCls =
    'bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-xl';
  const selectCls =
    'w-full h-11 md:h-9 px-3 text-base md:text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-500';

  const showTestQuota = activeTab === 'tutte' || activeTab === 'test_quota';
  const showAspetto = activeTab === 'tutte' || activeTab === 'aspetto';
  const showSyncCasa = activeTab === 'tutte' || activeTab === 'sync_casa';
  const showManutenzione = activeTab === 'tutte' || activeTab === 'manutenzione';

  const isSectionVisibleForTab = (secId: SettingsSectionId): boolean => {
    switch (secId) {
      case 'test_mode':
      case 'quota':
        return showTestQuota;
      case 'appearance':
        return showAspetto;
      case 'gmail_sync':
      case 'pod_tariff':
      case 'backend_server':
        return showSyncCasa;
      case 'local_cache':
      case 'firebase_status':
      case 'db_cleanup':
        return showManutenzione;
    }
  };

  const visibleSettingsSections = DEFAULT_SETTINGS_SECTIONS.filter((secId) =>
    isSectionVisibleForTab(secId)
  );

  const getSettingsSpanClass = (secId: SettingsSectionId, idx: number): string => {
    if (WIDE_SETTINGS_SECTIONS.has(secId)) return 'lg:col-span-2';
    let runStart = idx;
    while (runStart > 0 && !WIDE_SETTINGS_SECTIONS.has(visibleSettingsSections[runStart - 1])) {
      runStart -= 1;
    }
    let runEnd = idx;
    while (
      runEnd + 1 < visibleSettingsSections.length &&
      !WIDE_SETTINGS_SECTIONS.has(visibleSettingsSections[runEnd + 1])
    ) {
      runEnd += 1;
    }
    const runLen = runEnd - runStart + 1;
    if (runLen % 2 === 1 && idx === runEnd) {
      return 'lg:col-span-2';
    }
    return 'lg:col-span-1';
  };

  const settingsTabs: { id: SettingsTabId; label: string; badge?: number }[] = [
    { id: 'test_quota', label: 'Test & Quota', badge: simulatedOps.length > 0 ? simulatedOps.length : undefined },
    { id: 'aspetto', label: 'Aspetto' },
    { id: 'sync_casa', label: 'Sync & Casa' },
    { id: 'manutenzione', label: 'Manutenzione DB' },
    { id: 'tutte', label: 'Tutte' },
  ];

  if (isMobileViewport) {
    return (
      <SettingsMobileView
        settings={settings}
        updateSettings={updateSettings}
        focusRequest={focusRequest}
        onResetAllSettings={handleResetAllSettings}
        onExportBackup={onExportBackup}
        readOnly={readOnly}
        userEmail={userEmail}
        feedback={feedback}
        onDismissFeedback={() => setFeedback(null)}
        onSetFeedback={setFeedback}
        simulatedOps={simulatedOps}
        flushState={flushState}
        writeStats={writeStats}
        onRequestEnableFirestoreWrites={onRequestEnableFirestoreWrites}
        onRequestFlushFirestoreOps={onRequestFlushFirestoreOps}
        queueContext={queueContext}
        quotaExceeded={quotaExceeded}
        todayPtDate={todayPtDate}
        todayUsage={todayUsage}
        todayWriteOps={todayWriteOps}
        telemetryPeriodMode={telemetryPeriodMode}
        setTelemetryPeriodMode={setTelemetryPeriodMode}
        selectedTelemetryDay={selectedTelemetryDay}
        setSelectedTelemetryDay={setSelectedTelemetryDay}
        selectedTelemetryMonth={selectedTelemetryMonth}
        setSelectedTelemetryMonth={setSelectedTelemetryMonth}
        selectedTelemetryYear={selectedTelemetryYear}
        setSelectedTelemetryYear={setSelectedTelemetryYear}
        availableTelemetryYears={availableTelemetryYears}
        selectedPeriodValue={selectedPeriodValue}
        selectedPeriodLabel={selectedPeriodLabel}
        isDailyTelemetryMode={isDailyTelemetryMode}
        isSelectedTodayPt={isSelectedTodayPt}
        filteredBrowserRows={filteredBrowserRows}
        selectedBrowserSummary={selectedBrowserSummary}
        browserWriteOps={browserWriteOps}
        browserAvgReadUnits={browserAvgReadUnits}
        browserAvgWriteUnits={browserAvgWriteUnits}
        readPct={readPct}
        readRemaining={readRemaining}
        writePct={writePct}
        writeRemaining={writeRemaining}
        cloudQuota={cloudQuota}
        loadingCloudQuota={loadingCloudQuota}
        cloudQuotaError={cloudQuotaError}
        onRefreshCloudQuota={() =>
          void fetchCloudMonitoringQuota(true, telemetryPeriodMode, selectedPeriodValue)
        }
        mergedFreeBrowsers={mergedFreeBrowsers}
        currentBrowserId={currentDevice.browserId}
        firebaseConsoleUsageUrl={firebaseConsoleUsageUrl}
        gcpMonitoringApiUrl={gcpMonitoringApiUrl}
        gcpIamUrl={gcpIamUrl}
        homeConfig={homeConfig}
        autoPlantMeta={autoPlantMeta}
        isGmailConnected={isGmailConnected}
        gmailSyncing={gmailSyncing}
        onConnectOrSyncGmail={onConnectOrSyncGmail}
        appsScriptProjectUrl={APPS_SCRIPT_PROJECT_URL}
        isStaticHost={isStaticHost}
        backendUrlInput={backendUrlInput}
        setBackendUrlInput={setBackendUrlInput}
        testingBackend={testingBackend}
        onTestAndSaveBackendUrl={() => void handleTestAndSaveBackendUrl()}
        onClearBackendUrl={handleClearBackendUrl}
        storageFormatted={storageFormatted}
        storageStats={storageStats}
        totalRecords={totalRecords}
        countsSummary={countsSummary}
        onClearResearchCaches={handleClearResearchCaches}
        cleanupAudit={cleanupAudit}
        selectedCleanupKeys={selectedCleanupKeys}
        setSelectedCleanupKeys={setSelectedCleanupKeys}
        cleanAppSettingsField={cleanAppSettingsField}
        setCleanAppSettingsField={setCleanAppSettingsField}
        auditingDb={auditingDb}
        cleaningDb={cleaningDb}
        onRunDbCleanupAudit={() => void handleRunDbCleanupAudit()}
        onExecuteDbCleanup={() => void handleExecuteDbCleanup()}
        accentOptions={ACCENT_PALETTE_OPTIONS}
        startSectionOptions={START_SECTION_OPTIONS}
      />
    );
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* ==================== HEADER & PRIMARY TOUCH ACTIONS ==================== */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="space-y-0.5">
          <h1 className="text-[22px] sm:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <SlidersHorizontal className="w-5 h-5 text-brand-600 dark:text-brand-400 shrink-0" />
            <span>Impostazioni Sistema &amp; Aspetto</span>
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Modalità Test, telemetria Firebase, tema, Gmail, POD e pulizia database.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              onExportBackup();
              setFeedback({
                tone: 'ok',
                text: 'Backup JSON completo esportato con successo.',
              });
            }}
            className="flex-1 sm:flex-initial min-h-[44px] md:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4 md:w-3.5 md:h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
            <span>Backup JSON</span>
          </button>

          <button
            type="button"
            onClick={handleResetAllSettings}
            className="flex-1 sm:flex-initial min-h-[44px] md:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4 md:w-3.5 md:h-3.5 shrink-0" />
            <span>Ripristina</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`px-4 py-3 rounded-2xl border text-xs flex items-center justify-between gap-2.5 ${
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
            onClick={() => setFeedback(null)}
            className="min-w-[36px] min-h-[36px] flex items-center justify-center opacity-70 hover:opacity-100 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ==================== SWIPEABLE SECTION TABS ==================== */}
      <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden -mx-1 px-1 py-0.5 md:p-1 md:rounded-xl md:bg-slate-100/90 md:dark:bg-slate-900 md:border md:border-slate-200/80 md:dark:border-slate-800 md:w-fit">
        {settingsTabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[42px] md:min-h-[34px] inline-flex items-center gap-1.5 px-3.5 md:px-3 py-1.5 text-xs font-semibold rounded-xl md:rounded-lg transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                active
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 md:bg-white md:text-slate-900 md:dark:bg-slate-800 md:dark:text-slate-100 md:shadow-xs'
                  : 'bg-white dark:bg-slate-900 md:bg-transparent md:dark:bg-transparent text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 md:border-0 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span>
                {tab.label}
                {tab.badge !== undefined ? ` · ${tab.badge}` : ''}
              </span>
            </button>
          );
        })}
      </div>

      {/* ==================== SEZIONI IMPOSTAZIONI ==================== */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
        {visibleSettingsSections.map((secId, idx) => {
          const spanClass = getSettingsSpanClass(secId, idx);
          switch (secId) {
            case 'test_mode':
              return (
                <section
                  key={secId}
                  className={`${spanClass} rounded-2xl p-4 sm:p-5 border transition-all ${
                    !settings.firestoreWritesDisabled
                      ? 'bg-amber-50/80 border-amber-300 dark:bg-amber-950/25 dark:border-amber-500/40'
                      : cardCls
                  }`}
                >
                  <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                    <div className="space-y-1.5 max-w-2xl">
                      <div className="flex items-start gap-2.5">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            !settings.firestoreWritesDisabled
                              ? 'bg-amber-500 text-slate-950 dark:bg-amber-400'
                              : 'bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                          }`}
                        >
                          <FlaskConical className="w-4 h-4" />
                        </div>
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      {settings.firestoreWritesDisabled ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-semibold">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Test Browser Attivo · 0 Quota
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300 font-semibold">
                          <ShieldAlert className="w-3.5 h-3.5" />
                          Scritture DB Dirette Attive (Default)
                        </span>
                      )}
                    </div>
                    <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                      Modalità Test Browser (Blocca Scritture Firestore)
                    </h2>
                  </div>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Le modifiche restano simulate in coda locale senza consumare quota gratuita Firebase. Puoi inviarle in un unico blocco batch quando preferisci.
                </p>
              </div>

              <div className="flex items-center shrink-0">
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.firestoreWritesDisabled}
                  disabled={flushState.flushing}
                  onClick={() => {
                    const next = !settings.firestoreWritesDisabled;
                    if (!next && onRequestEnableFirestoreWrites) {
                      onRequestEnableFirestoreWrites();
                      return;
                    }
                    const pendingBefore = simulatedOps.length;
                    updateSettings({ firestoreWritesDisabled: next });
                    setFeedback({
                      tone: next ? 'info' : 'ok',
                      text: next
                        ? 'Modalità Test attivata: ogni modifica verrà salvata in coda locale con 0 scritture Firestore.'
                        : pendingBefore > 0
                          ? `Modalità Test disattivata: invio in blocco di ${pendingBefore} operazioni simulate su Firestore in corso...`
                          : 'Modalità Test disattivata: le modifiche salvano direttamente su Firestore.',
                    });
                  }}
                  className={`w-full sm:w-auto min-h-[46px] md:min-h-[40px] inline-flex items-center justify-center gap-2.5 px-4 py-2 rounded-xl text-xs font-semibold transition-colors disabled:opacity-60 ${
                    settings.firestoreWritesDisabled
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white dark:bg-emerald-400 dark:hover:bg-emerald-300 dark:text-slate-950'
                      : 'bg-amber-500 hover:bg-amber-600 text-slate-950 dark:bg-amber-400 dark:hover:bg-amber-300'
                  }`}
                >
                  <span
                    className={`w-8 h-4.5 rounded-full p-0.5 flex items-center transition-colors ${
                      settings.firestoreWritesDisabled
                        ? 'bg-white/30 dark:bg-slate-950/30 justify-end'
                        : 'bg-white/40 dark:bg-slate-950/25 justify-start'
                    }`}
                  >
                    <span className="w-3.5 h-3.5 rounded-full bg-white shadow-xs" />
                  </span>
                  <span>
                    {settings.firestoreWritesDisabled
                      ? 'Modalità Test ATTIVA (Riattiva DB)'
                      : 'Disattiva Scritture Firestore'}
                  </span>
                </button>
              </div>
            </div>

            {/* Real Session Write Counters */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-4 pt-4 border-t border-slate-200/80 dark:border-slate-800/80">
              <div className={`${subSurfaceCls} px-3.5 py-2.5`}>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  In coda locale / risparmiate oggi
                </div>
                <div className="text-lg font-bold tabular-nums text-amber-700 dark:text-amber-300 mt-0.5">
                  {simulatedOps.length}{' '}
                  <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                    in coda · {todayUsage.savedInTestMode} oggi
                  </span>
                </div>
              </div>

              <div className={`${subSurfaceCls} px-3.5 py-2.5`}>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Scritture browser oggi (finestra PT)
                </div>
                <div className="text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                  {todayWriteOps}{' '}
                  <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                    ({todayUsage.writeUnits} u. · sess. {writeStats.writesExecutedCount})
                  </span>
                </div>
              </div>

              <div className={`${subSurfaceCls} px-3.5 py-2.5 flex items-center justify-between gap-2`}>
                <div className="min-w-0">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Ultima operazione tracciata
                  </div>
                  <div className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate mt-0.5">
                    {writeStats.lastActionLabel || 'Nessuna in questa sessione'}
                  </div>
                </div>
                {(writeStats.writesSavedCount > 0 || writeStats.writesExecutedCount > 0) && (
                  <button
                    type="button"
                    onClick={() => resetFirestoreWriteStats()}
                    title="Azzera contatori sessione"
                    aria-label="Azzera contatori sessione"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Flush Progress / Result */}
            {(flushState.flushing || flushState.lastResult) && (
              <div
                className={`mt-3 px-3.5 py-2.5 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-2 ${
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
                  <span>
                    {flushState.flushing
                      ? 'Sincronizzazione in blocco su Firestore in corso...'
                      : flushState.lastResult?.failed
                        ? `${flushState.lastResult.flushed} su ${flushState.lastResult.total} operazioni salvate. ${flushState.lastResult.errorMessage || ''}`
                        : `Sincronizzazione completata: ${flushState.lastResult?.flushed || 0} ${(flushState.lastResult?.flushed || 0) === 1 ? 'operazione salvata' : 'operazioni salvate'}${
                            flushState.lastResult?.batchCommits
                              ? ` (${flushState.lastResult.docWrites || 0} scritture in ${flushState.lastResult.batchCommits} blocchi)`
                              : ''
                          }.`}
                  </span>
                </div>
                {!flushState.flushing && flushState.lastResult && (
                  <button
                    type="button"
                    onClick={() => dismissSimulatedFlushResult()}
                    className="min-h-[32px] px-2 text-xs font-semibold opacity-75 hover:opacity-100"
                  >
                    Chiudi
                  </button>
                )}
              </div>
            )}

            {/* Visible Queue of Simulated Local Operations */}
            {(simulatedOps.length > 0 || settings.firestoreWritesDisabled) && (
              <div className="mt-4 pt-4 border-t border-slate-200/80 dark:border-slate-800/80 space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span>Operazioni simulate in coda ({simulatedOps.length})</span>
                  </div>

                  {simulatedOps.length > 0 && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={flushState.flushing || readOnly}
                        onClick={() => {
                          if (onRequestFlushFirestoreOps) {
                            onRequestFlushFirestoreOps();
                          } else {
                            void flushSimulatedFirestoreOps();
                          }
                        }}
                        className="flex-1 sm:flex-initial min-h-[42px] md:min-h-[32px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl md:rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white dark:bg-emerald-400 dark:hover:bg-emerald-300 dark:text-slate-950 transition-colors disabled:opacity-50"
                      >
                        <CloudUpload className="w-3.5 h-3.5" />
                        <span>Salva su DB ({simulatedOps.length})</span>
                      </button>
                      <button
                        type="button"
                        disabled={flushState.flushing}
                        onClick={() => clearSimulatedFirestoreOps()}
                        className="min-h-[42px] md:min-h-[32px] inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-medium rounded-xl md:rounded-lg border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                        <span>Svuota</span>
                      </button>
                    </div>
                  )}
                </div>

                {simulatedOps.length === 0 ? (
                  <div className={`${subSurfaceCls} px-3.5 py-2.5 text-xs text-slate-500 dark:text-slate-400`}>
                    Nessuna operazione simulata in attesa. Le modifiche fatte nelle varie sezioni appariranno qui prima del salvataggio su Firestore.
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
            )}
                </section>
              );

            case 'quota':
              return (
                <section
                  key={secId}
                  className={`${cardCls} ${spanClass}`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-4">
                    <div className="space-y-1">
                      <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                        <Database className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                        <span>Telemetria Browser Firestore &amp; Quota Reale</span>
                      </h2>
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed max-w-3xl">
                        Conteggio persistente nella finestra ufficiale Firebase (reset ore{' '}
                        <strong className="text-slate-900 dark:text-slate-100">09:00 italiane</strong> / 00:00 PT).
                      </p>
                    </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <a
                  href={firebaseConsoleUsageUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 sm:flex-initial min-h-[42px] md:min-h-[34px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl md:rounded-lg bg-sky-600 hover:bg-sky-700 text-white dark:bg-sky-500 dark:hover:bg-sky-400 dark:text-slate-950 transition-colors whitespace-nowrap"
                >
                  <span>Firebase Console</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>

                {dailyUsage.length > 0 && (
                  confirmClearUsageHistory ? (
                    <div className="w-full sm:w-auto inline-flex items-center justify-between gap-2 px-3 py-1.5 min-h-[42px] md:min-h-[34px] bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs">
                      <span className="text-rose-700 dark:text-rose-200 font-medium">
                        Azzerare storico?
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            clearDailyFirestoreUsageHistory();
                            setConfirmClearUsageHistory(false);
                            setFeedback({
                              tone: 'info',
                              text: 'Storico giornaliero Firestore azzerato su questo browser.',
                            });
                          }}
                          className="min-h-[40px] md:min-h-[32px] px-2.5 py-1 font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-lg"
                        >
                          Sì
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmClearUsageHistory(false)}
                          className="min-h-[40px] md:min-h-[32px] px-2.5 py-1 text-slate-600 dark:text-slate-300"
                        >
                          No
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmClearUsageHistory(true)}
                      className="min-h-[42px] md:min-h-[34px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl md:rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                      <span>Azzera</span>
                    </button>
                  )
                )}
              </div>
            </div>

            {(quotaExceeded || todayUsage.quotaHit) && (
              <div className="mb-4 px-3.5 py-3 rounded-xl border border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-500/40 dark:bg-rose-950/35 dark:text-rose-100 text-xs flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">
                    <strong className="font-semibold">Quota giornaliera raggiunta</strong>
                    {todayUsage.quotaHitAt
                      ? ` (${new Date(todayUsage.quotaHitAt).toLocaleTimeString('it-IT', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })})`
                      : ''}
                    : i limiti Free Tier sono 50.000 Read Units e 20.000 Write Units al giorno (reset ore 09:00 IT).
                  </span>
                </div>
                <a
                  href="https://firebase.google.com/pricing#cloud-firestore"
                  target="_blank"
                  rel="noreferrer"
                  className="underline font-semibold text-rose-700 dark:text-rose-300 whitespace-nowrap"
                >
                  Limiti Free Tier
                </a>
              </div>
            )}

            {/* Period Selector: Giorno / Mese / Anno */}
            <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3">
              <div className="flex items-center justify-between sm:justify-start gap-2">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Periodo:
                </span>
                <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5">
                  {(
                    [
                      { id: 'day', label: 'Giorno' },
                      { id: 'month', label: 'Mese' },
                      { id: 'year', label: 'Anno' },
                    ] as const
                  ).map((tab) => {
                    const active = telemetryPeriodMode === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setTelemetryPeriodMode(tab.id)}
                        className={`min-h-[40px] md:min-h-[28px] px-3 py-1 text-xs font-semibold rounded-lg transition-colors ${
                          active
                            ? 'bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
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
                      aria-label="Seleziona giorno PT"
                      className="flex-1 sm:flex-initial h-11 md:h-8 px-3 text-base md:text-xs font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 dark:[color-scheme:dark]"
                    />
                    {selectedTelemetryDay !== todayPtDate && (
                      <button
                        type="button"
                        onClick={() => setSelectedTelemetryDay(todayPtDate)}
                        className="min-h-[44px] md:min-h-[32px] px-3 py-1 text-xs font-medium rounded-xl border border-sky-300 dark:border-sky-500/40 text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950/40 whitespace-nowrap"
                      >
                        Oggi PT
                      </button>
                    )}
                  </>
                )}

                {telemetryPeriodMode === 'month' && (
                  <>
                    <input
                      type="month"
                      value={selectedTelemetryMonth}
                      max={todayPtDate.slice(0, 7)}
                      onChange={(e) => {
                        if (/^\d{4}-\d{2}$/.test(e.target.value)) {
                          setSelectedTelemetryMonth(e.target.value);
                        }
                      }}
                      aria-label="Seleziona mese"
                      className="flex-1 sm:flex-initial h-11 md:h-8 px-3 text-base md:text-xs font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 dark:[color-scheme:dark]"
                    />
                    {selectedTelemetryMonth !== todayPtDate.slice(0, 7) && (
                      <button
                        type="button"
                        onClick={() => setSelectedTelemetryMonth(todayPtDate.slice(0, 7))}
                        className="min-h-[44px] md:min-h-[32px] px-3 py-1 text-xs font-medium rounded-xl border border-sky-300 dark:border-sky-500/40 text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950/40 whitespace-nowrap"
                      >
                        Corrente
                      </button>
                    )}
                  </>
                )}

                {telemetryPeriodMode === 'year' && (
                  <select
                    value={selectedTelemetryYear}
                    onChange={(e) => setSelectedTelemetryYear(e.target.value)}
                    aria-label="Seleziona anno"
                    className="flex-1 sm:flex-initial h-11 md:h-8 px-3 text-base md:text-xs font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 dark:[color-scheme:dark]"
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

            {/* Global Multi-Browser / Cloud Monitoring Quota */}
            <div className="mb-4 rounded-2xl border border-sky-200 dark:border-sky-500/30 bg-sky-50/50 dark:bg-sky-950/20 p-3.5 sm:p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                    100% Gratis · Piano Spark
                  </div>
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
                    <Globe className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                    <span>
                      {cloudQuota?.source === 'cloud_monitoring' && isSelectedTodayPt
                        ? 'Quota Reale Globale (Cloud Monitoring)'
                        : 'Quota Globale Multi-Browser (tutti i dispositivi)'}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={loadingCloudQuota}
                  onClick={() =>
                    void fetchCloudMonitoringQuota(true, telemetryPeriodMode, selectedPeriodValue)
                  }
                  className="min-h-[40px] md:min-h-[32px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border border-sky-300 dark:border-sky-500/40 bg-white dark:bg-slate-900 text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950/40 transition-colors disabled:opacity-60 shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingCloudQuota ? 'animate-spin' : ''}`} />
                  <span>{loadingCloudQuota ? 'Sincronizzazione...' : 'Aggiorna totale'}</span>
                </button>
              </div>

              {cloudQuota?.source === 'cloud_monitoring' &&
              isSelectedTodayPt &&
              cloudQuota.ok === false &&
              !/requires billing|billing to be enabled|billing_required/i.test(
                `${cloudQuota.errorCode || ''} ${cloudQuota.message || ''}`
              ) ? (
                <div className="rounded-xl border border-rose-300 dark:border-rose-500/40 bg-rose-50/80 dark:bg-rose-950/30 px-3 py-2.5 text-xs text-rose-900 dark:text-rose-200 flex flex-wrap items-center justify-between gap-2">
                  <span>{cloudQuota.message || 'Errore nella lettura di Google Cloud Monitoring.'}</span>
                  {cloudQuota.errorCode === 'api_disabled' && (
                    <a
                      href={gcpMonitoringApiUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="underline font-semibold whitespace-nowrap"
                    >
                      Abilita Cloud Monitoring API
                    </a>
                  )}
                  {cloudQuota.errorCode === 'permission_denied' && (
                    <a
                      href={gcpIamUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="underline font-semibold whitespace-nowrap"
                    >
                      Apri permessi IAM
                    </a>
                  )}
                </div>
              ) : (
                (() => {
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
                  const gReadLimit = isCloudMonitoring
                    ? cloudQuota!.limits!.readUnits
                    : DAILY_FREE_READS_LIMIT;
                  const gReadAvgDaily =
                    globalActiveDays > 0 ? Math.round(gRead / globalActiveDays) : 0;
                  const gReadPct = Math.min(
                    100,
                    ((isDailyTelemetryMode ? gRead : gReadAvgDaily) / gReadLimit) * 100
                  );
                  const gReadRem = Math.max(0, gReadLimit - gRead);

                  const gWrite = isCloudMonitoring
                    ? cloudQuota!.metrics!.totalWriteUnits
                    : freeWriteUnits;
                  const gWriteLimit = isCloudMonitoring
                    ? cloudQuota!.limits!.writeUnits
                    : DAILY_FREE_WRITES_LIMIT;
                  const gWriteAvgDaily =
                    globalActiveDays > 0 ? Math.round(gWrite / globalActiveDays) : 0;
                  const gWritePct = Math.min(
                    100,
                    ((isDailyTelemetryMode ? gWrite : gWriteAvgDaily) / gWriteLimit) * 100
                  );
                  const gWriteRem = Math.max(0, gWriteLimit - gWrite);

                  return (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                              {isCloudMonitoring
                                ? `Letture progetto (${selectedPeriodLabel})`
                                : `Letture multi-browser (${selectedPeriodLabel})`}
                            </span>
                            <span className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums shrink-0">
                              {isDailyTelemetryMode
                                ? `${gRead.toLocaleString('it-IT')} / ${gReadLimit.toLocaleString('it-IT')}`
                                : `${gRead.toLocaleString('it-IT')} u.`}
                            </span>
                          </div>
                          <div
                            className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden"
                            role="progressbar"
                            aria-valuenow={isDailyTelemetryMode ? gRead : gReadAvgDaily}
                            aria-valuemin={0}
                            aria-valuemax={gReadLimit}
                            aria-label="Quota letture globali su Firestore"
                          >
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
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
                          <div className="text-[11px] font-mono tabular-nums text-slate-700 dark:text-slate-300">
                            {isDailyTelemetryMode ? (
                              <span>
                                {gReadPct.toFixed(1).replace('.', ',')}% usata · Rimaste{' '}
                                <strong>{gReadRem.toLocaleString('it-IT')}</strong> u.
                              </span>
                            ) : (
                              <span>
                                Media {gReadAvgDaily.toLocaleString('it-IT')} u./gg ({gReadPct.toFixed(1).replace('.', ',')}%) · {globalActiveDays} gg
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            {isCloudMonitoring
                              ? `Doc ops lette: ${cloudQuota!.metrics!.readOpsCount.toLocaleString('it-IT')}`
                              : `${freeReadOps.toLocaleString('it-IT')} doc letti su ${mergedFreeBrowsers.length} dispositivi`}
                          </div>
                        </div>

                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                              {isCloudMonitoring
                                ? `Scritture progetto (${selectedPeriodLabel})`
                                : `Scritture multi-browser (${selectedPeriodLabel})`}
                            </span>
                            <span className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums shrink-0">
                              {isDailyTelemetryMode
                                ? `${gWrite.toLocaleString('it-IT')} / ${gWriteLimit.toLocaleString('it-IT')}`
                                : `${gWrite.toLocaleString('it-IT')} u.`}
                            </span>
                          </div>
                          <div
                            className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden"
                            role="progressbar"
                            aria-valuenow={isDailyTelemetryMode ? gWrite : gWriteAvgDaily}
                            aria-valuemin={0}
                            aria-valuemax={gWriteLimit}
                            aria-label="Quota scritture globali su Firestore"
                          >
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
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
                          <div className="text-[11px] font-mono tabular-nums text-slate-700 dark:text-slate-300">
                            {isDailyTelemetryMode ? (
                              <span>
                                {gWritePct.toFixed(1).replace('.', ',')}% usata · Rimaste{' '}
                                <strong>{gWriteRem.toLocaleString('it-IT')}</strong> u.
                              </span>
                            ) : (
                              <span>
                                Media {gWriteAvgDaily.toLocaleString('it-IT')} u./gg ({gWritePct.toFixed(1).replace('.', ',')}%) · {globalActiveDays} gg
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            Scritti:{' '}
                            {(isCloudMonitoring
                              ? cloudQuota!.metrics!.writeOpsCount
                              : freeWriteOps
                            ).toLocaleString('it-IT')}{' '}
                            · Eliminati:{' '}
                            {(isCloudMonitoring
                              ? cloudQuota!.metrics!.deleteOpsCount
                              : freeDeleteOps
                            ).toLocaleString('it-IT')}
                          </div>
                        </div>
                      </div>

                      {!isCloudMonitoring && mergedFreeBrowsers.length > 0 && (
                        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white/85 dark:bg-slate-900/75 p-2.5 space-y-1.5">
                          <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                            Dettaglio per dispositivo ({selectedPeriodLabel})
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                            {mergedFreeBrowsers.map((dev) => {
                              const isThisBrowser = dev.browserId === currentDevice.browserId;
                              return (
                                <div
                                  key={dev.browserId}
                                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800/70"
                                >
                                  <span className="truncate text-slate-700 dark:text-slate-200">
                                    {dev.browserLabel}
                                    {isThisBrowser ? ' (questo)' : ''}
                                  </span>
                                  <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100 shrink-0">
                                    {dev.readUnits.toLocaleString('it-IT')} R ·{' '}
                                    {dev.writeUnits.toLocaleString('it-IT')} W
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <span>
                          {isCloudMonitoring
                            ? `Google Cloud Monitoring (${cloudQuota!.projectId})`
                            : 'Sincronizzazione gratuita Spark (Render + Firestore · 0 €)'}
                          {cloudQuota?.fetchedAt
                            ? ` · Aggiornato ${new Date(cloudQuota.fetchedAt).toLocaleTimeString('it-IT', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}`
                            : ''}
                        </span>
                        {cloudQuotaError &&
                          cloudQuotaError !== 'no_backend' &&
                          cloudQuotaError !== 'auth_required' && (
                            <span className="text-amber-700 dark:text-amber-300">
                              {cloudQuotaError}
                            </span>
                          )}
                      </div>
                    </div>
                  );
                })()
              )}
            </div>

            {/* Single-Browser Telemetry Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 mb-4">
              <div className={`${subSurfaceCls} p-3.5 space-y-2`}>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                    Letture questo browser ({selectedPeriodLabel})
                  </span>
                  <span className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums shrink-0">
                    {isDailyTelemetryMode
                      ? `${selectedBrowserSummary.readUnits.toLocaleString('it-IT')} / ${DAILY_FREE_READS_LIMIT.toLocaleString('it-IT')}`
                      : `${selectedBrowserSummary.readUnits.toLocaleString('it-IT')} u.`}
                  </span>
                </div>

                <div
                  className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden"
                  role="progressbar"
                  aria-valuenow={
                    isDailyTelemetryMode ? selectedBrowserSummary.readUnits : browserAvgReadUnits
                  }
                  aria-valuemin={0}
                  aria-valuemax={DAILY_FREE_READS_LIMIT}
                  aria-label="Quota letture da questo browser"
                >
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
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

                <div className="text-[11px] font-mono tabular-nums text-slate-700 dark:text-slate-300">
                  {isDailyTelemetryMode ? (
                    <span>
                      {readPct.toFixed(1).replace('.', ',')}% usata · Rimaste{' '}
                      <strong>{readRemaining.toLocaleString('it-IT')}</strong> u. (
                      {selectedBrowserSummary.reads.toLocaleString('it-IT')} doc)
                    </span>
                  ) : (
                    <span>
                      Media {browserAvgReadUnits.toLocaleString('it-IT')} u./gg ({readPct.toFixed(1).replace('.', ',')}%) ·{' '}
                      {selectedBrowserSummary.reads.toLocaleString('it-IT')} doc
                    </span>
                  )}
                </div>
              </div>

              <div className={`${subSurfaceCls} p-3.5 space-y-2`}>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                    Scritture questo browser ({selectedPeriodLabel})
                  </span>
                  <span className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums shrink-0">
                    {isDailyTelemetryMode
                      ? `${selectedBrowserSummary.writeUnits.toLocaleString('it-IT')} / ${DAILY_FREE_WRITES_LIMIT.toLocaleString('it-IT')}`
                      : `${selectedBrowserSummary.writeUnits.toLocaleString('it-IT')} u.`}
                  </span>
                </div>

                <div
                  className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden"
                  role="progressbar"
                  aria-valuenow={
                    isDailyTelemetryMode ? selectedBrowserSummary.writeUnits : browserAvgWriteUnits
                  }
                  aria-valuemin={0}
                  aria-valuemax={DAILY_FREE_WRITES_LIMIT}
                  aria-label="Quota scritture da questo browser"
                >
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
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

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                  {isDailyTelemetryMode ? (
                    <span className="text-slate-700 dark:text-slate-300">
                      {writePct.toFixed(1).replace('.', ',')}% usata · Rimaste{' '}
                      <strong>{writeRemaining.toLocaleString('it-IT')}</strong> u. (
                      {browserWriteOps.toLocaleString('it-IT')} op)
                    </span>
                  ) : (
                    <span className="text-slate-700 dark:text-slate-300">
                      Media {browserAvgWriteUnits.toLocaleString('it-IT')} u./gg ·{' '}
                      {browserWriteOps.toLocaleString('it-IT')} op
                    </span>
                  )}
                  <span className="text-amber-700 dark:text-amber-300">
                    Risparmiate: {selectedBrowserSummary.savedInTestMode.toLocaleString('it-IT')}
                  </span>
                </div>
              </div>
            </div>

            {/* PT Window History: Mobile Touch Rows (< md) + Desktop Table (>= md) */}
            {filteredBrowserRows.length > 0 ? (
              <>
                <div className="md:hidden divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden bg-slate-50/50 dark:bg-slate-950/40 max-h-72 overflow-y-auto">
                  {filteredBrowserRows.map((row) => {
                    const [y, m, d] = row.date.split('-');
                    const isRowSelected =
                      isDailyTelemetryMode && row.date === selectedTelemetryDay;
                    return (
                      <button
                        key={`mob-${row.date}`}
                        type="button"
                        onClick={() => {
                          setTelemetryPeriodMode('day');
                          setSelectedTelemetryDay(row.date);
                        }}
                        className={`w-full min-h-[56px] px-3.5 py-2.5 text-left flex items-center justify-between gap-3 transition-colors ${
                          isRowSelected
                            ? 'bg-sky-50/80 dark:bg-sky-950/35'
                            : 'hover:bg-slate-100/70 dark:hover:bg-slate-900/50'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                            {d}/{m}/{y}
                            {row.date === todayPtDate ? ' · Attiva' : ''}
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            {row.readUnits.toLocaleString('it-IT')} R ·{' '}
                            {row.writeUnits.toLocaleString('it-IT')} W · Risp.{' '}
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

                <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 max-h-56 overflow-y-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 dark:bg-slate-950/80 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 sticky top-0">
                      <tr>
                        <th className="px-3 py-2 font-medium">Finestra PT</th>
                        <th className="px-3 py-2 font-medium text-right">Letture</th>
                        <th className="px-3 py-2 font-medium text-right">Read Units</th>
                        <th className="px-3 py-2 font-medium text-right">Scritture</th>
                        <th className="px-3 py-2 font-medium text-right">Eliminazioni</th>
                        <th className="px-3 py-2 font-medium text-right">Write Units</th>
                        <th className="px-3 py-2 font-medium text-right">Risparmiate</th>
                        <th className="px-3 py-2 font-medium text-right">Stato server</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
                      {filteredBrowserRows.map((row) => {
                        const [y, m, d] = row.date.split('-');
                        const isRowSelected =
                          isDailyTelemetryMode && row.date === selectedTelemetryDay;
                        return (
                          <tr
                            key={row.date}
                            onClick={() => {
                              setTelemetryPeriodMode('day');
                              setSelectedTelemetryDay(row.date);
                            }}
                            className={`cursor-pointer transition-colors ${
                              isRowSelected
                                ? 'bg-sky-50/70 dark:bg-sky-950/30'
                                : 'hover:bg-slate-50 dark:hover:bg-slate-800/30'
                            }`}
                          >
                            <td className="px-3 py-1.5 font-mono text-slate-800 dark:text-slate-200 whitespace-nowrap tabular-nums">
                              {d}/{m}/{y}
                              {row.date === todayPtDate ? ' · Attiva' : ''}
                            </td>
                            <td className="px-3 py-1.5 text-right font-mono tabular-nums text-sky-700 dark:text-sky-300">
                              {row.reads.toLocaleString('it-IT')}
                            </td>
                            <td className="px-3 py-1.5 text-right font-mono tabular-nums text-sky-800 dark:text-sky-200">
                              {row.readUnits.toLocaleString('it-IT')}
                            </td>
                            <td className="px-3 py-1.5 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                              {row.writes.toLocaleString('it-IT')}
                            </td>
                            <td className="px-3 py-1.5 text-right font-mono tabular-nums text-rose-700 dark:text-rose-300">
                              {row.deletes.toLocaleString('it-IT')}
                            </td>
                            <td className="px-3 py-1.5 text-right font-mono tabular-nums text-indigo-700 dark:text-indigo-300">
                              {row.writeUnits.toLocaleString('it-IT')}
                            </td>
                            <td className="px-3 py-1.5 text-right font-mono tabular-nums text-amber-700 dark:text-amber-300">
                              {row.savedInTestMode.toLocaleString('it-IT')}
                            </td>
                            <td className="px-3 py-1.5 text-right whitespace-nowrap">
                              {row.quotaHit ? (
                                <span className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                                  Quota esaurita
                                </span>
                              ) : (
                                <span className="text-[11px] text-emerald-700 dark:text-emerald-300">
                                  OK
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-xs text-slate-500 dark:text-slate-400">
                Nessuna operazione registrata localmente per <strong>{selectedPeriodLabel}</strong>.
              </div>
            )}
                </section>
              );

            case 'appearance':
              return (
                <section
                  key={secId}
                  className={`${cardCls} ${spanClass}`}
                >
                  <div className="flex items-center gap-2 mb-4">
                    {settings.theme === 'dark' ? (
                      <Moon className="w-4 h-4 text-brand-600 dark:text-brand-400" />
                    ) : (
                      <Sun className="w-4 h-4 text-brand-600 dark:text-brand-400" />
                    )}
                    <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                      Tema Visivo, Colori &amp; Interfaccia
                    </h2>
                  </div>

              <div className="space-y-4">
                <div>
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    Modalità sfondo
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => updateSettings({ theme: 'dark' })}
                      className={`min-h-[84px] p-3 rounded-2xl border text-left transition-all ${
                        settings.theme === 'dark'
                          ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/12 ring-2 ring-brand-500/30'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
                          <Moon className="w-3.5 h-3.5 text-brand-500" />
                          Dark Mode
                        </span>
                        {settings.theme === 'dark' && (
                          <span className="text-[11px] font-semibold text-brand-700 dark:text-brand-300">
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
                        Predefinita · Riposante
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => updateSettings({ theme: 'light' })}
                      className={`min-h-[84px] p-3 rounded-2xl border text-left transition-all ${
                        settings.theme === 'light'
                          ? 'border-brand-600 bg-brand-50 dark:bg-brand-500/12 ring-2 ring-brand-500/30'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
                          <Sun className="w-3.5 h-3.5 text-brand-600" />
                          Light Mode
                        </span>
                        {settings.theme === 'light' && (
                          <span className="text-[11px] font-semibold text-brand-700 dark:text-brand-300">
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
                        Chiara · Alta leggibilità
                      </div>
                    </button>
                  </div>
                </div>

                {/* Page Background Color Picker */}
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
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-black/20 dark:border-white/25 shrink-0"
                            style={{ backgroundColor: activeBg }}
                          />
                          <span>
                            Colore sfondo ({isDark ? 'Dark Mode' : 'Light Mode'})
                          </span>
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-mono uppercase text-slate-500 dark:text-slate-400">
                            {activeBg}
                          </span>
                          {activeBg.toLowerCase() !== defaultBg.toLowerCase() && (
                            <button
                              type="button"
                              onClick={() => setBgColor(defaultBg)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Ripristina</span>
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {presets.map((preset) => {
                          const selected = activeBg.toLowerCase() === preset.hex.toLowerCase();
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => setBgColor(preset.hex)}
                              className={`min-h-[48px] px-3 py-2 rounded-xl border text-left transition-all flex items-center gap-2.5 ${
                                selected
                                  ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/15 ring-2 ring-brand-500/25'
                                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 hover:border-slate-300 dark:hover:border-slate-700'
                              }`}
                            >
                              <span
                                className="w-5 h-5 rounded-lg shrink-0 border border-black/15 dark:border-white/25 shadow-2xs"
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
                          className={`min-h-[48px] px-3 py-2 rounded-xl border text-left transition-all flex items-center gap-2.5 cursor-pointer ${
                            !isPresetMatch
                              ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/15 ring-2 ring-brand-500/25'
                              : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 hover:border-slate-300 dark:hover:border-slate-700'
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
                            className="w-5 h-5 rounded-lg shrink-0 border border-black/20 dark:border-white/30 shadow-2xs"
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
                              {!isPresetMatch ? activeBg : 'Scegli colore'}
                            </span>
                          </span>
                        </label>
                      </div>
                    </div>
                  );
                })()}

                {/* Accent Color Picker */}
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                      <Palette className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
                      <span>Colore principale</span>
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Menu, pulsanti guida e filtri
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {ACCENT_PALETTE_OPTIONS.map((opt) => {
                      const selected = settings.accentPalette === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updateSettings({ accentPalette: opt.id })}
                          className={`min-h-[48px] px-3 py-2 rounded-xl border text-left transition-all flex items-center gap-2.5 ${
                            selected
                              ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/15 ring-2 ring-brand-500/25'
                              : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 hover:border-slate-300 dark:hover:border-slate-700'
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

                  <div className={`${subSurfaceCls} p-3 space-y-1.5`}>
                    <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                      Schema colori semantico fisso
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 text-[11px] text-slate-600 dark:text-slate-400">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 shrink-0" />
                        <span>
                          <strong className="text-emerald-700 dark:text-emerald-300">Verde:</strong> Salva, Pagato
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-xs bg-rose-500 shrink-0" />
                        <span>
                          <strong className="text-rose-700 dark:text-rose-300">Rosso:</strong> Elimina, Off
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-xs bg-amber-400 shrink-0" />
                        <span>
                          <strong className="text-amber-700 dark:text-amber-300">Ambra:</strong> Caldo, Test
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-xs bg-sky-500 shrink-0" />
                        <span>
                          <strong className="text-sky-700 dark:text-sky-300">Azzurro:</strong> Freddo, Acqua
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Touch Switch Rows */}
                <div className="divide-y divide-slate-200 dark:divide-slate-800 pt-1 border-t border-slate-200 dark:border-slate-800">
                  {[
                    {
                      title: 'Sidebar desktop sempre espansa',
                      desc: 'Mostra le etichette del menu laterale su schermi grandi.',
                      checked: settings.sidebarAlwaysExpanded,
                      onChange: (val: boolean) => updateSettings({ sidebarAlwaysExpanded: val }),
                    },
                    {
                      title: 'Densità layout compatta',
                      desc: 'Ottimizza gli spazi esterni per visualizzare più dati.',
                      checked: settings.compactDensity,
                      onChange: (val: boolean) => updateSettings({ compactDensity: val }),
                    },
                    {
                      title: 'Mostra suggerimenti operativi',
                      desc: 'Visualizza guide rapide e regole email nelle pagine.',
                      checked: settings.showInlineTooltips,
                      onChange: (val: boolean) => updateSettings({ showInlineTooltips: val }),
                    },
                  ].map((item) => (
                    <button
                      key={item.title}
                      type="button"
                      role="switch"
                      aria-checked={item.checked}
                      onClick={() => item.onChange(!item.checked)}
                      className="w-full min-h-[56px] py-2.5 flex items-center justify-between gap-3 text-left"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {item.title}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {item.desc}
                        </div>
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
                      ? 'ring-2 ring-brand-500/60 bg-brand-500/[0.06] p-3 -mx-3'
                      : ''
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Pagina iniziale del tuo account
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Sincronizzata su tutti i dispositivi dell&apos;account
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => updateSettings({ defaultStartSection: 'home' })}
                      className={`min-h-[68px] p-3 rounded-2xl border text-left transition-all flex items-start gap-2.5 ${
                        settings.defaultStartSection === 'home'
                          ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/15 ring-2 ring-brand-500/25'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <span className="w-8 h-8 rounded-xl bg-brand-500/15 text-brand-600 dark:text-brand-300 flex items-center justify-center shrink-0">
                        <Home className="w-4 h-4" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                          Pagina Base
                        </span>
                        <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          Menu rapido con tutte le pagine
                        </span>
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => updateSettings({ defaultStartSection: 'spesa' })}
                      className={`min-h-[68px] p-3 rounded-2xl border text-left transition-all flex items-start gap-2.5 ${
                        settings.defaultStartSection === 'spesa'
                          ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/15 ring-2 ring-emerald-500/25'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <span className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
                        <ShoppingCart className="w-4 h-4" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                          Pagina Spesa
                        </span>
                        <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          Apre subito la lista spesa
                        </span>
                      </span>
                    </button>
                  </div>

                  <div>
                    <label
                      htmlFor="settings-start-page"
                      className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
                    >
                      Oppure scegli un&apos;altra pagina iniziale
                    </label>
                    <select
                      id="settings-start-page"
                      value={settings.defaultStartSection}
                      onChange={(e) =>
                        updateSettings({
                          defaultStartSection: e.target.value as DefaultStartSection,
                        })
                      }
                      className={selectCls}
                    >
                      {START_SECTION_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
                </section>
              );

            case 'gmail_sync':
              return (
                <section
                  key={secId}
                  className={`${cardCls} ${spanClass}`}
                >
                  <div className="flex items-start gap-2 mb-4">
                    <div className="space-y-0.5">
                      <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                        Apps Script 24/7 · Controllo automatico
                      </div>
                      <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                        <Mail className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                        <span>Sincronizzazione Gmail INBOX</span>
                      </h2>
                    </div>
                  </div>

                <div className="space-y-3">
                  <div className="rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-950/20 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs font-bold text-emerald-950 dark:text-emerald-200">
                        <Cloud className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>Controllo attivo sui server Google</span>
                      </div>
                      <p className="text-[11px] leading-relaxed text-emerald-900/85 dark:text-emerald-100/80">
                        La INBOX viene controllata anche a browser spento salvando i dati direttamente su Firestore.
                      </p>
                    </div>

                    <a
                      href={APPS_SCRIPT_PROJECT_URL}
                      target="_blank"
                      rel="noreferrer"
                      className="min-h-[44px] md:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-slate-950 transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>Apri Apps Script</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  <div className={`${subSurfaceCls} p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
                    <span className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      Sincronizzazione manuale dal browser (per importare subito PDF o consumi):
                    </span>
                    <button
                      type="button"
                      onClick={onConnectOrSyncGmail}
                      disabled={gmailSyncing || readOnly}
                      className="w-full sm:w-auto min-h-[44px] md:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-sky-600 hover:bg-sky-700 text-white dark:bg-sky-500 dark:hover:bg-sky-400 dark:text-slate-950 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${gmailSyncing ? 'animate-spin' : ''}`} />
                      <span>{isGmailConnected ? 'Controlla INBOX ora' : 'Sincronizza Gmail'}</span>
                    </button>
                  </div>
                </div>
                </section>
              );

            case 'pod_tariff':
              return (
                <section
                  key={secId}
                  className={`${cardCls} ${spanClass}`}
                >
                  <div className="flex items-start gap-2 mb-4">
                    <div className="space-y-0.5">
                      <div className="text-[11px] font-medium text-sky-700 dark:text-sky-300">
                        Rilevamento automatico dalle bollette
                      </div>
                      <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                        <Zap className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                        <span>Contatore POD &amp; Tariffa</span>
                      </h2>
                    </div>
                  </div>

                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className={`${subSurfaceCls} p-3.5 space-y-1`}>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        POD · {autoPlantMeta.podFromPdf ? 'Da PDF bolletta' : 'Archivio impianto'}
                      </div>
                      <div className="text-sm font-bold font-mono text-slate-900 dark:text-slate-100">
                        {homeConfig.podCode}
                      </div>
                    </div>

                    <div className={`${subSurfaceCls} p-3.5 space-y-1`}>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Tariffa · {autoPlantMeta.tariffFromBill ? 'Da ultima bolletta' : 'Predefinita'}
                      </div>
                      <div className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {homeConfig.tariffEurPerKwh.toFixed(3).replace('.', ',')} €/kWh
                      </div>
                    </div>
                  </div>

                  <div className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {autoPlantMeta.latestBill ? (
                      <>
                        Dall&apos;ultima bolletta Luce:{' '}
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {autoPlantMeta.latestBill.supplier} · {autoPlantMeta.latestBill.period}
                        </span>
                        {autoPlantMeta.variableRateEurPerKwh !== null && (
                          <>
                            {' '}· Quota energia:{' '}
                            <span className="font-mono text-slate-800 dark:text-slate-200">
                              {autoPlantMeta.variableRateEurPerKwh.toFixed(3).replace('.', ',')} €/kWh
                            </span>
                          </>
                        )}
                        . Si aggiorna in automatico a ogni nuova bolletta.
                      </>
                    ) : (
                      'POD e tariffa si aggiorneranno automaticamente alla prima bolletta Luce importata.'
                    )}
                  </div>
                </div>
                </section>
              );

            case 'backend_server':
              return (
                <section
                  key={secId}
                  className={`${cardCls} ${spanClass}`}
                >
                  <div className="flex items-start gap-2 mb-3">
                    <div className="space-y-0.5">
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
                      <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                        <Server className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                        <span>Server Backend Ricerche (GitHub Pages / Smartphone)</span>
                      </h2>
                    </div>
                  </div>

          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed mb-3">
            I cataloghi ufficiali (Electrolux, AEG, Bosch via Open Icecat) funzionano già dal browser. Collega qui l&apos;URL HTTPS del tuo server Node (`server.ts`) per importare anche siti con blocco CORS (Amazon, MediaWorld, IKEA) da smartphone.
          </p>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <input
              type="url"
              value={backendUrlInput}
              onChange={(e) => setBackendUrlInput(e.target.value)}
              placeholder="https://tuo-server-myhome.onrender.com (opzionale)"
              className="flex-1 h-11 md:h-9 px-3 text-base md:text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-sky-500"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={testingBackend}
                onClick={async () => {
                  const cleaned = sanitizeBackendApiUrl(backendUrlInput);
                  if (backendUrlInput.trim() && !cleaned) {
                    setFeedback({
                      tone: 'warn',
                      text: 'Inserisci un URL HTTPS/HTTP valido (es. https://mio-server.onrender.com).',
                    });
                    return;
                  }
                  if (!cleaned) {
                    updateSettings({ backendApiUrl: '' });
                    resetBackendAvailabilityCache();
                    setFeedback({
                      tone: 'info',
                      text: 'URL server backend rimosso: resta attiva la ricerca diretta browser.',
                    });
                    return;
                  }
                  setTestingBackend(true);
                  try {
                    const resp = await fetch(`${cleaned}/api/health`, {
                      method: 'GET',
                      mode: 'cors',
                      signal: AbortSignal.timeout(7_000),
                    });
                    const ct = (resp.headers.get('content-type') || '').toLowerCase();
                    if (!resp.ok || !ct.includes('application/json')) {
                      throw new Error(`Risposta non valida (HTTP ${resp.status})`);
                    }
                    const data = (await resp.json()) as { ok?: boolean };
                    if (!data.ok) throw new Error('Healthcheck negativo');
                    updateSettings({ backendApiUrl: cleaned });
                    resetBackendAvailabilityCache();
                    setBackendUrlInput(cleaned);
                    setFeedback({
                      tone: 'ok',
                      text: `Backend connesso e salvato (${cleaned}).`,
                    });
                  } catch (err) {
                    updateSettings({ backendApiUrl: cleaned });
                    resetBackendAvailabilityCache();
                    setFeedback({
                      tone: 'warn',
                      text: `URL salvato (${cleaned}), ma il test di connessione non ha risposto (${
                        err instanceof Error ? err.message : 'errore rete/CORS'
                      }).`,
                    });
                  } finally {
                    setTestingBackend(false);
                  }
                }}
                className="flex-1 sm:flex-initial min-h-[44px] md:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 dark:text-slate-950 dark:bg-sky-400 dark:hover:bg-sky-300 rounded-xl transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                {testingBackend ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                <span>{backendUrlInput.trim() ? 'Testa e salva' : 'Predefinito'}</span>
              </button>

              {settings.backendApiUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setBackendUrlInput('');
                    updateSettings({ backendApiUrl: '' });
                    resetBackendAvailabilityCache();
                    setFeedback({
                      tone: 'info',
                      text: 'URL backend remoto scollegato.',
                    });
                  }}
                  className="min-h-[44px] md:min-h-[36px] inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-medium text-slate-600 hover:text-rose-600 dark:text-slate-300 dark:hover:text-rose-400 border border-slate-300 dark:border-slate-700 rounded-xl transition-colors whitespace-nowrap"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Rimuovi</span>
                </button>
              )}
            </div>
          </div>
                </section>
              );

            case 'local_cache':
              return (
                <section
                  key={secId}
                  className={`${cardCls} ${spanClass}`}
                >
                  <div className="flex items-center gap-2 mb-4">
                    <HardDrive className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                    <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                      Cache Locale &amp; Browser
                    </h2>
                  </div>

              <div className="grid grid-cols-2 gap-2.5 mb-4">
                <div className={`${subSurfaceCls} p-3`}>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Spazio cache locale
                  </div>
                  <div className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                    {storageFormatted}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {storageStats.keyCount} chiavi salvate
                  </div>
                </div>

                <div className={`${subSurfaceCls} p-3`}>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Record in memoria
                  </div>
                  <div className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                    {totalRecords}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {countsSummary.readings} gg · {countsSummary.researches} prod ·{' '}
                    {countsSummary.documents} doc
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2.5 border-t border-slate-200 dark:border-slate-800">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Chiavi locali prodotti: {storageStats.researchKeys}
                </div>
                <button
                  type="button"
                  onClick={handleClearResearchCaches}
                  className="w-full sm:w-auto min-h-[44px] md:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                  <span>Pulisci cache locale prodotti</span>
                </button>
              </div>
                </section>
              );

            case 'firebase_status':
              return (
                <section
                  key={secId}
                  className={`${cardCls} ${spanClass}`}
                >
                  <div className="flex items-center gap-2 mb-4">
                    <Database className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                    <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                      Stato Progetto Firebase
                    </h2>
                  </div>

              <div className="space-y-2 text-xs">
                <div className={`${subSurfaceCls} px-3.5 py-2.5 flex items-center justify-between gap-2`}>
                  <span className="text-slate-500 dark:text-slate-400">Progetto Firebase</span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {FIREBASE_PROJECT_ID}
                  </span>
                </div>
                <div className={`${subSurfaceCls} px-3.5 py-2.5 flex items-center justify-between gap-2`}>
                  <span className="text-slate-500 dark:text-slate-400">Database Firestore</span>
                  <span className="font-mono text-[11px] text-slate-800 dark:text-slate-200 truncate">
                    {FIRESTORE_DATABASE_ID}
                  </span>
                </div>
                <div className={`${subSurfaceCls} px-3.5 py-2.5 flex items-center justify-between gap-2`}>
                  <span className="text-slate-500 dark:text-slate-400">Account proprietario</span>
                  <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                    {userEmail || 'Modalità sola lettura'}
                  </span>
                </div>
                <div className={`${subSurfaceCls} px-3.5 py-2.5 flex items-center justify-between gap-2`}>
                  <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Laptop className="w-3.5 h-3.5" />
                    <span>Stato quota Firestore</span>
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
              );

            case 'db_cleanup':
              return (
                <section
                  key={secId}
                  className={`${cardCls} ${spanClass}`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                    <div className="space-y-1">
                      <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                        <Trash2 className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                        <span>Pulizia &amp; Coerenza Database Firestore</span>
                      </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed max-w-3xl">
                  Individua ed elimina su richiesta vecchi record <strong>Articoli</strong>, allegati orfani e chunk Firestore di file già migrati su Backblaze B2.
                </p>
              </div>

              <button
                type="button"
                disabled={readOnly || auditingDb || cleaningDb}
                onClick={() => void handleRunDbCleanupAudit()}
                className="w-full sm:w-auto min-h-[44px] md:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:hover:bg-white dark:text-slate-950 transition-colors disabled:opacity-50 shrink-0 whitespace-nowrap"
              >
                {auditingDb ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                <span>{auditingDb ? 'Analisi...' : 'Analizza DB Firestore'}</span>
              </button>
            </div>

            {readOnly && (
              <div className={`${subSurfaceCls} px-3.5 py-2.5 text-xs text-slate-500 dark:text-slate-400`}>
                Accedi con il tuo account Google proprietario per analizzare e ripulire il database.
              </div>
            )}

            {!readOnly && cleanupAudit && (
              <div className="space-y-3 mt-3 pt-3 border-t border-slate-200/80 dark:border-slate-800/80">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div className={`${subSurfaceCls} px-3 py-2.5`}>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Prodotti</div>
                    <div className="font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {cleanupAudit.activeSummary.products}
                    </div>
                  </div>
                  <div className={`${subSurfaceCls} px-3 py-2.5`}>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Documenti</div>
                    <div className="font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {cleanupAudit.activeSummary.documents}
                    </div>
                  </div>
                  <div className={`${subSurfaceCls} px-3 py-2.5`}>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Vault / Chunk</div>
                    <div className="font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {cleanupAudit.activeSummary.vaultFiles} / {cleanupAudit.activeSummary.vaultChunks}
                    </div>
                  </div>
                  <div className={`${subSurfaceCls} px-3 py-2.5`}>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Obsoleti</div>
                    <div
                      className={`font-bold font-mono tabular-nums ${
                        cleanupAudit.candidates.length > 0 || cleanupAudit.legacyAppSettingsFieldPresent
                          ? 'text-amber-700 dark:text-amber-300'
                          : 'text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      {cleanupAudit.candidates.length + (cleanupAudit.legacyAppSettingsFieldPresent ? 1 : 0)}
                    </div>
                  </div>
                </div>

                {cleanupAudit.candidates.length === 0 && !cleanupAudit.legacyAppSettingsFieldPresent ? (
                  <div className="rounded-xl border border-emerald-200 dark:border-emerald-500/35 bg-emerald-50/70 dark:bg-emerald-950/25 px-3.5 py-2.5 text-xs text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span>
                      Nessun record obsoleto o chunk residuo trovato: il database è pulito.
                    </span>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCleanupKeys(new Set(cleanupAudit.candidates.map((c) => c.key)));
                            setCleanAppSettingsField(cleanupAudit.legacyAppSettingsFieldPresent);
                          }}
                          className="flex-1 sm:flex-initial min-h-[40px] md:min-h-[32px] px-3 py-1 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          Seleziona tutti
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCleanupKeys(new Set());
                            setCleanAppSettingsField(false);
                          }}
                          className="flex-1 sm:flex-initial min-h-[40px] md:min-h-[32px] px-3 py-1 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          Deseleziona
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={
                          cleaningDb ||
                          (selectedCleanupKeys.size === 0 &&
                            !(cleanupAudit.legacyAppSettingsFieldPresent && cleanAppSettingsField))
                        }
                        onClick={() => void handleExecuteDbCleanup()}
                        className="w-full sm:w-auto min-h-[44px] md:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-rose-600 hover:bg-rose-700 text-white dark:bg-rose-500 dark:hover:bg-rose-400 dark:text-slate-950 transition-colors disabled:opacity-50"
                      >
                        {cleaningDb ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {cleaningDb
                            ? 'Pulizia...'
                            : `Elimina selezionati (${
                                selectedCleanupKeys.size +
                                (cleanupAudit.legacyAppSettingsFieldPresent && cleanAppSettingsField ? 1 : 0)
                              })`}
                        </span>
                      </button>
                    </div>

                    {settings.firestoreWritesDisabled && (
                      <div className="rounded-xl border border-amber-300 dark:border-amber-500/40 bg-amber-50/80 dark:bg-amber-950/30 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200">
                        La <strong>Modalità Test Browser</strong> è attiva: disattivala temporaneamente nella scheda Test &amp; Quota per eliminare i record dal DB.
                      </div>
                    )}

                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-200/80 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
                      {cleanupAudit.legacyAppSettingsFieldPresent && (
                        <label className="flex items-start gap-3 px-3.5 py-3 min-h-[52px] text-xs cursor-pointer hover:bg-slate-100/80 dark:hover:bg-slate-900/70">
                          <input
                            type="checkbox"
                            checked={cleanAppSettingsField}
                            onChange={(e) => setCleanAppSettingsField(e.target.checked)}
                            className="w-4 h-4 mt-0.5 rounded border-slate-300 dark:border-slate-700 shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              Ripulisci campo <code className="font-mono">firestoreWritesDisabled</code> su{' '}
                              <code className="font-mono">app_settings_state</code>
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              Rimuove la vecchia proprietà locale dal documento impostazioni.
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
                            className="flex items-start gap-3 px-3.5 py-3 min-h-[52px] text-xs cursor-pointer hover:bg-slate-100/80 dark:hover:bg-slate-900/70"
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
                              className="w-4 h-4 mt-0.5 rounded border-slate-300 dark:border-slate-700 shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-[11px] text-rose-700 dark:text-rose-300 font-semibold">
                                {labelByCat[item.category]} ·{' '}
                                <span className="font-mono font-normal text-slate-400">
                                  {item.collectionName}/{item.docId}
                                </span>
                              </div>
                              <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {item.title}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                {item.subtitle}
                              </div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
                </section>
              );
          }
        })}
      </div>
    </div>
  );
}
