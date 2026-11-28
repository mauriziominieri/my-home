import { useEffect, useMemo, useState } from 'react';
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
import { BillRecord, HomeArticleRecord, HomeSystemConfig } from '../types/home';
import {
  AppAccentPalette,
  DefaultStartSection,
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
  { id: 'amber', label: 'Giallo Ambra', hint: 'Calda & classica', swatchHex: '#f59e0b' },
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
    groceries: number;
  };
}

const START_SECTION_OPTIONS: { value: DefaultStartSection; label: string }[] = [
  { value: 'remember_last', label: 'Ricorda ultima pagina aperta' },
  { value: 'panoramica', label: 'Panoramica' },
  { value: 'consumi', label: 'Consumi Annuali' },
  { value: 'domotica', label: 'Clima & Domotica' },
  { value: 'bollette', label: 'Bollette' },
  { value: 'ricerche', label: 'Prodotti' },
  { value: 'documenti', label: 'Documenti' },
  { value: 'macchina', label: 'Macchina' },
  { value: 'promemoria', label: 'Promemoria' },
  { value: 'vinted', label: 'Vinted' },
  { value: 'spesa', label: 'Spesa' },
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
}: SettingsViewProps) {
  const { settings, updateSettings, resetSettings } = useAppSettings();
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
        text: 'Disattiva temporaneamente la Modalità Test Browser (interruttore in cima a questa pagina) per poter cancellare i vecchi record da Firestore.',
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
            ? 'Il server Render è acceso, ma ha bloccato la richiesta /api/firestore/quota (CORS preflight su Authorization). Su Render sta ancora girando la versione precedente di server.ts: esegui il push su GitHub e attendi il termine del deploy su Render.'
            : 'Backend Render non raggiungibile al momento: uso il riepilogo sincronizzato locale/Firestore.'
        );
      } else if (err instanceof DOMException && err.name === 'TimeoutError') {
        setCloudQuotaError(
          'Timeout attesa backend Render (avvio da stand-by): uso il riepilogo sincronizzato locale/Firestore.'
        );
      } else {
        setCloudQuotaError(
          rawMsg || 'Impossibile contattare il backend Render.'
        );
      }
    } finally {
      setLoadingCloudQuota(false);
    }
  }

  useEffect(() => {
    void fetchCloudMonitoringQuota(false, telemetryPeriodMode, selectedPeriodValue);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userEmail, settings.backendApiUrl, telemetryPeriodMode, selectedPeriodValue]);

  useEffect(() => {
    return subscribeFirestoreWriteStats(setWriteStats);
  }, []);

  useEffect(() => {
    return subscribeDailyFirestoreUsage(setDailyUsage);
  }, []);

  useEffect(() => {
    return subscribeFirestoreQuotaExceeded(setQuotaExceeded);
  }, []);

  useEffect(() => {
    return subscribeSimulatedFirestoreOps(setSimulatedOps);
  }, []);

  useEffect(() => {
    return subscribeSimulatedFlushState(setFlushState);
  }, []);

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

  const cardCls =
    'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs transition-colors';
  const subSurfaceCls =
    'bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-lg';
  const selectCls =
    'w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500/40 focus:border-brand-500';

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2.5">
            <SlidersHorizontal className="w-5 h-5 text-brand-600 dark:text-brand-400" />
            <span>Impostazioni Sistema & Aspetto</span>
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
            Le preferenze dell’app vengono salvate automaticamente su Firebase per ritrovarle identiche su ogni dispositivo. Gestisci Modalità Test, aspetto, sincronizzazione Gmail e backup.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onExportBackup();
              setFeedback({
                tone: 'ok',
                text: 'Backup JSON completo esportato con successo.',
              });
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            <span>Esporta Backup JSON</span>
          </button>
          <button
            type="button"
            onClick={handleResetAllSettings}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Ripristina predefinite</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`px-4 py-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${
            feedback.tone === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-500/10 dark:border-emerald-500/30 dark:text-emerald-200'
              : feedback.tone === 'warn'
                ? 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-500/10 dark:border-rose-500/30 dark:text-rose-200'
                : 'bg-sky-50 border-sky-200 text-sky-800 dark:bg-sky-500/10 dark:border-sky-500/30 dark:text-sky-200'
          }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-semibold opacity-70 hover:opacity-100"
          >
            Chiudi
          </button>
        </div>
      )}

      {/* 1. Primary Card: Firestore Write Gate / Browser Test Mode */}
      <section
        className={`rounded-xl p-5 border transition-colors ${
          !settings.firestoreWritesDisabled
            ? 'bg-amber-50/80 border-amber-300 dark:bg-amber-950/25 dark:border-amber-500/40'
            : cardCls
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                  !settings.firestoreWritesDisabled
                    ? 'bg-amber-500 text-slate-950 dark:bg-amber-400 dark:text-slate-950'
                    : 'bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                }`}
              >
                <FlaskConical className="w-4 h-4" />
              </div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Modalità Test Browser (Blocca Scritture Firestore)
              </h2>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-md ${
                  !settings.firestoreWritesDisabled
                    ? 'bg-amber-500 text-slate-950 dark:bg-amber-400 dark:text-slate-950'
                    : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300'
                }`}
              >
                {settings.firestoreWritesDisabled ? (
                  <>
                    <ShieldCheck className="w-3 h-3" />
                    Test Browser Attivo (Default · 0 Quota)
                  </>
                ) : (
                  <>
                    <ShieldAlert className="w-3 h-3" />
                    Scritture DB Dirette Attive
                  </>
                )}
              </span>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Attiva di default all&apos;avvio per evitare di consumare la quota giornaliera gratuita di Firebase Firestore: tutte le modifiche vengono simulate e salvate in locale. Puoi inviarle a Firestore in un unico blocco batch oppure disattivare temporaneamente la modalità test per salvare subito su database.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              role="switch"
              aria-checked={settings.firestoreWritesDisabled}
              disabled={flushState.flushing}
              onClick={() => {
                const next = !settings.firestoreWritesDisabled;
                if (!next) {
                  if (onRequestEnableFirestoreWrites) {
                    onRequestEnableFirestoreWrites();
                    return;
                  }
                }
                const pendingBefore = simulatedOps.length;
                updateSettings({ firestoreWritesDisabled: next });
                setFeedback({
                  tone: next ? 'info' : 'ok',
                  text: next
                    ? 'Modalità Test attivata: ogni modifica verrà simulata e salvata in coda in locale con 0 scritture su Firestore.'
                    : pendingBefore > 0
                      ? `Modalità Test disattivata: invio in blocco di ${pendingBefore} operazioni simulate su Firestore in corso...`
                      : 'Modalità Test disattivata: le modifiche tornano a essere salvate regolarmente su Firestore.',
                });
              }}
              className={`inline-flex items-center gap-2.5 px-4 py-2.5 rounded-lg text-xs font-semibold transition-colors disabled:opacity-60 ${
                settings.firestoreWritesDisabled
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white dark:bg-emerald-400 dark:hover:bg-emerald-300 dark:text-slate-950'
                  : 'bg-amber-500 hover:bg-amber-600 text-slate-950 dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-slate-950'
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
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4 pt-4 border-t border-slate-200/80 dark:border-slate-800/80">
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
                {writeStats.lastActionLabel || 'Nessuna operazione in questa sessione'}
              </div>
            </div>
            {(writeStats.writesSavedCount > 0 || writeStats.writesExecutedCount > 0) && (
              <button
                type="button"
                onClick={() => resetFirestoreWriteStats()}
                title="Azzera contatori sessione"
                className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Flush Progress / Result */}
        {(flushState.flushing || flushState.lastResult) && (
          <div
            className={`mt-3 px-3.5 py-2.5 rounded-lg border text-xs flex flex-wrap items-center justify-between gap-2 ${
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
                    ? `${flushState.lastResult.flushed} su ${flushState.lastResult.total} operazioni salvate su Firestore. ${flushState.lastResult.errorMessage || ''}`
                    : `Sincronizzazione completata: ${flushState.lastResult?.flushed || 0} ${(flushState.lastResult?.flushed || 0) === 1 ? 'operazione salvata' : 'operazioni salvate'} su Firestore${
                        flushState.lastResult?.batchCommits
                          ? ` (${flushState.lastResult.docWrites || 0} scritture in ${flushState.lastResult.batchCommits} ${flushState.lastResult.batchCommits === 1 ? 'unico blocco batch' : 'blocchi batch'})`
                          : ''
                      }.`}
              </span>
            </div>
            {!flushState.flushing && flushState.lastResult && (
              <button
                type="button"
                onClick={() => dismissSimulatedFlushResult()}
                className="text-xs font-semibold opacity-75 hover:opacity-100"
              >
                Chiudi
              </button>
            )}
          </div>
        )}

        {/* Visible Queue of Simulated Local Operations */}
        {(simulatedOps.length > 0 || settings.firestoreWritesDisabled) && (
          <div className="mt-4 pt-4 border-t border-slate-200/80 dark:border-slate-800/80 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span>
                  Operazioni simulate salvate in locale ({simulatedOps.length})
                </span>
              </div>

              {simulatedOps.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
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
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-md bg-emerald-600 hover:bg-emerald-700 text-white dark:bg-emerald-400 dark:hover:bg-emerald-300 dark:text-slate-950 transition-colors disabled:opacity-50"
                  >
                    <CloudUpload className="w-3 h-3" />
                    <span>Salva su Firestore ({simulatedOps.length})</span>
                  </button>
                  <button
                    type="button"
                    disabled={flushState.flushing}
                    onClick={() => clearSimulatedFirestoreOps()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
                  >
                    <Trash2 className="w-3 h-3 text-rose-500" />
                    <span>Svuota coda</span>
                  </button>
                </div>
              )}
            </div>

            {simulatedOps.length === 0 ? (
              <div className={`${subSurfaceCls} px-3.5 py-2.5 text-xs text-slate-500 dark:text-slate-400`}>
                Nessuna operazione simulata in attesa. Le modifiche che farai ora nelle varie sezioni appariranno qui e verranno salvate su Firestore appena riattiverai le scritture.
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

      {/* 1b. Persistent Browser Telemetry + Authoritative Firebase Console Quota */}
      <section className={cardCls}>
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-4">
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Database className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              <span>Telemetria Browser Firestore &amp; Quota Reale</span>
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed max-w-3xl">
              Conteggio persistente (IndexedDB) delle operazioni effettuate da{' '}
              <strong className="text-slate-900 dark:text-slate-100">questo browser</strong> nella finestra giornaliera ufficiale Firebase (reset ore{' '}
              <strong className="text-slate-900 dark:text-slate-100">09:00 ora italiana</strong> / 00:00 Pacifico), incluse{' '}
              <strong className="text-slate-900 dark:text-slate-100">Read/Write Units</strong> stimate per file PDF Vault e documenti estesi.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href={firebaseConsoleUsageUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-sky-600 hover:bg-sky-700 text-white dark:bg-sky-500 dark:hover:bg-sky-400 dark:text-slate-950 transition-colors whitespace-nowrap"
            >
              <span>Quota Reale su Firebase Console</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>

            {dailyUsage.length > 0 && (
              <div>
                {confirmClearUsageHistory ? (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-rose-500/10 border border-rose-500/30 rounded-lg text-[11px]">
                    <span className="text-rose-700 dark:text-rose-200 font-medium">Azzerare storico?</span>
                    <button
                      type="button"
                      onClick={() => {
                        clearDailyFirestoreUsageHistory();
                        setConfirmClearUsageHistory(false);
                        setFeedback({ tone: 'info', text: 'Storico giornaliero Firestore azzerato su questo browser.' });
                      }}
                      className="px-2 py-0.5 font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded"
                    >
                      Conferma
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearUsageHistory(false)}
                      className="px-2 py-0.5 text-slate-600 dark:text-slate-300"
                    >
                      Annulla
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearUsageHistory(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                    <span>Azzera storico</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {(quotaExceeded || todayUsage.quotaHit) && (
          <div className="mb-4 px-3.5 py-2.5 rounded-lg border border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-500/40 dark:bg-rose-950/35 dark:text-rose-100 text-xs flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-start sm:items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5 sm:mt-0" />
              <span>
                <strong className="font-semibold">Quota server Firebase raggiunta nella finestra odierna</strong>
                {todayUsage.quotaHitAt
                  ? ` (segnalato alle ${new Date(todayUsage.quotaHitAt).toLocaleTimeString('it-IT', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })})`
                  : ''}
                . Il database Firestore Enterprise Free Tier prevede 50.000 Read Units (4 KB) e 20.000 Write Units (1 KB) al giorno (reset automatico alle 09:00 ora italiana): i nuovi salvataggi restano in coda locale sicura e si sincronizzano automaticamente al ripristino della quota.
              </span>
            </div>
            <a
              href="https://firebase.google.com/pricing#cloud-firestore"
              target="_blank"
              rel="noreferrer"
              className="underline font-semibold text-rose-700 dark:text-rose-300 whitespace-nowrap"
            >
              Limiti Enterprise Free Tier
            </a>
          </div>
        )}

        {/* Period Selector: Giorno / Mese / Anno */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 px-3 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
              Periodo visualizzato:
            </span>
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5">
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
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors ${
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

          <div className="flex flex-wrap items-center gap-2">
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
                  className="px-2.5 py-1 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
                {selectedTelemetryDay !== todayPtDate && (
                  <button
                    type="button"
                    onClick={() => setSelectedTelemetryDay(todayPtDate)}
                    className="px-2 py-1 text-[11px] font-medium rounded-lg border border-sky-300 dark:border-sky-500/40 text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950/40"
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
                  className="px-2.5 py-1 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
                {selectedTelemetryMonth !== todayPtDate.slice(0, 7) && (
                  <button
                    type="button"
                    onClick={() => setSelectedTelemetryMonth(todayPtDate.slice(0, 7))}
                    className="px-2 py-1 text-[11px] font-medium rounded-lg border border-sky-300 dark:border-sky-500/40 text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950/40"
                  >
                    Mese corrente
                  </button>
                )}
              </>
            )}

            {telemetryPeriodMode === 'year' && (
              <select
                value={selectedTelemetryYear}
                onChange={(e) => setSelectedTelemetryYear(e.target.value)}
                aria-label="Seleziona anno"
                className="px-2.5 py-1 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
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

        {/* Global Quota: Cloud Monitoring (if enabled) OR 100% Free Multi-Browser Spark Sync */}
        <div className="mb-4 rounded-xl border border-sky-200 dark:border-sky-500/30 bg-sky-50/50 dark:bg-sky-950/20 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Globe className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
              <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                {cloudQuota?.source === 'cloud_monitoring' && isSelectedTodayPt
                  ? 'Quota Reale Globale (Cloud Monitoring)'
                  : 'Quota Globale Multi-Browser (tutti i tuoi dispositivi)'}
              </span>
              <span className="px-2 py-0.5 text-[10px] font-semibold rounded-md bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
                100% Gratis · Piano Spark
              </span>
            </div>

            <button
              type="button"
              disabled={loadingCloudQuota}
              onClick={() => void fetchCloudMonitoringQuota(true, telemetryPeriodMode, selectedPeriodValue)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-lg border border-sky-300 dark:border-sky-500/40 bg-white dark:bg-slate-900 text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950/40 transition-colors disabled:opacity-60"
            >
              <RefreshCw className={`w-3 h-3 ${loadingCloudQuota ? 'animate-spin' : ''}`} />
              <span>{loadingCloudQuota ? 'Sincronizzazione...' : 'Aggiorna totale'}</span>
            </button>
          </div>

          {cloudQuota?.source === 'cloud_monitoring' &&
          isSelectedTodayPt &&
          cloudQuota.ok === false &&
          !/requires billing|billing to be enabled|billing_required/i.test(
            `${cloudQuota.errorCode || ''} ${cloudQuota.message || ''}`
          ) ? (
            <div className="rounded-lg border border-rose-300 dark:border-rose-500/40 bg-rose-50/80 dark:bg-rose-950/30 px-3 py-2.5 text-xs text-rose-900 dark:text-rose-200 flex flex-wrap items-center justify-between gap-2">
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
          ) : (() => {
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

            const gWrite = isCloudMonitoring ? cloudQuota!.metrics!.totalWriteUnits : freeWriteUnits;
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
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {isCloudMonitoring
                          ? `Letture totali progetto (${selectedPeriodLabel})`
                          : `Letture totali multi-browser (${selectedPeriodLabel})`}
                      </span>
                      <span className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                        {isDailyTelemetryMode
                          ? `${gRead.toLocaleString('it-IT')} / ${gReadLimit.toLocaleString('it-IT')} u.`
                          : `${gRead.toLocaleString('it-IT')} unità`}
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
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {isDailyTelemetryMode ? (
                        <span>
                          {gReadPct.toFixed(1).replace('.', ',')}% usata · Rimaste:{' '}
                          <strong className="text-slate-900 dark:text-slate-100">
                            {gReadRem.toLocaleString('it-IT')}
                          </strong>{' '}
                          u.
                        </span>
                      ) : (
                        <span>
                          Media: {gReadAvgDaily.toLocaleString('it-IT')} u./giorno ({gReadPct.toFixed(1).replace('.', ',')}% limite/gg) · {globalActiveDays} {globalActiveDays === 1 ? 'giorno' : 'giorni'}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {isCloudMonitoring
                        ? cloudQuota!.hasEnterpriseBillingMetrics
                          ? `Fatturabili: ${cloudQuota!.metrics!.billableReadUnits.toLocaleString('it-IT')} · Real-time: ${cloudQuota!.metrics!.billableRealtimeReadUnits.toLocaleString('it-IT')} · Doc ops: ${cloudQuota!.metrics!.readOpsCount.toLocaleString('it-IT')}`
                          : `Doc ops lette: ${cloudQuota!.metrics!.readOpsCount.toLocaleString('it-IT')}`
                        : `${freeReadOps.toLocaleString('it-IT')} doc letti su ${mergedFreeBrowsers.length} ${mergedFreeBrowsers.length === 1 ? 'browser' : 'browser/dispositivi'}`}
                    </div>
                  </div>

                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {isCloudMonitoring
                          ? `Scritture totali progetto (${selectedPeriodLabel})`
                          : `Scritture totali multi-browser (${selectedPeriodLabel})`}
                      </span>
                      <span className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                        {isDailyTelemetryMode
                          ? `${gWrite.toLocaleString('it-IT')} / ${gWriteLimit.toLocaleString('it-IT')} u.`
                          : `${gWrite.toLocaleString('it-IT')} unità`}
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
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {isDailyTelemetryMode ? (
                        <span>
                          {gWritePct.toFixed(1).replace('.', ',')}% usata · Rimaste:{' '}
                          <strong className="text-slate-900 dark:text-slate-100">
                            {gWriteRem.toLocaleString('it-IT')}
                          </strong>{' '}
                          u.
                        </span>
                      ) : (
                        <span>
                          Media: {gWriteAvgDaily.toLocaleString('it-IT')} u./giorno ({gWritePct.toFixed(1).replace('.', ',')}% limite/gg) · {globalActiveDays} {globalActiveDays === 1 ? 'giorno' : 'giorni'}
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
                      {isDailyTelemetryMode ? ` / ${DAILY_FREE_WRITES_LIMIT.toLocaleString('it-IT')}` : ''}
                    </div>
                  </div>
                </div>

                {!isCloudMonitoring && mergedFreeBrowsers.length > 0 && (
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/70 px-3 py-2 space-y-1">
                    <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                      Dettaglio per browser/dispositivo ({selectedPeriodLabel})
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                      {mergedFreeBrowsers.map((dev) => {
                        const isThisBrowser = dev.browserId === currentDevice.browserId;
                        return (
                          <div
                            key={dev.browserId}
                            className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800/70"
                          >
                            <span className="truncate text-slate-700 dark:text-slate-200">
                              {dev.browserLabel}
                              {isThisBrowser ? ' (questo)' : ''}
                            </span>
                            <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100 shrink-0">
                              {dev.readUnits.toLocaleString('it-IT')} R · {dev.writeUnits.toLocaleString('it-IT')} W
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
                      ? `Fonte ufficiale Google Cloud Monitoring (${cloudQuota!.projectId}) · latenza ~1–3 min`
                      : `Sincronizzazione gratuita Spark (Render + Firestore · 0 € · nessun account fatturazione richiesto)`}
                    {cloudQuota?.fetchedAt
                      ? ` · Aggiornato alle ${new Date(cloudQuota.fetchedAt).toLocaleTimeString('it-IT', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}`
                      : ''}
                    {loadingCloudQuota ? ' · sync...' : ''}
                  </span>
                  {cloudQuotaError && cloudQuotaError !== 'no_backend' && cloudQuotaError !== 'auth_required' && (
                    <span className="text-amber-700 dark:text-amber-300">
                      {cloudQuotaError}
                    </span>
                  )}
                </div>
              </div>
            );
          })()}
        </div>

        {/* Single-Browser Telemetry Cards (Letture first, Scritture second) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
          <div className={`${subSurfaceCls} p-3.5 space-y-2`}>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                Letture da questo browser ({selectedPeriodLabel})
              </span>
              <span className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {isDailyTelemetryMode
                  ? `${selectedBrowserSummary.readUnits.toLocaleString('it-IT')} / ${DAILY_FREE_READS_LIMIT.toLocaleString('it-IT')} unità`
                  : `${selectedBrowserSummary.readUnits.toLocaleString('it-IT')} unità`}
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

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              {isDailyTelemetryMode ? (
                <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                  {readPct.toFixed(1).replace('.', ',')}% usata · Rimaste:{' '}
                  <strong className="text-slate-900 dark:text-slate-100">
                    {readRemaining.toLocaleString('it-IT')}
                  </strong>{' '}
                  u. ({selectedBrowserSummary.reads.toLocaleString('it-IT')} doc)
                </span>
              ) : (
                <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                  Media: {browserAvgReadUnits.toLocaleString('it-IT')} u./gg ({readPct.toFixed(1).replace('.', ',')}% limite/gg) · {selectedBrowserSummary.reads.toLocaleString('it-IT')} doc
                </span>
              )}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {isDailyTelemetryMode
                ? 'Include sincronizzazione listener, query e chunk PDF Vault.'
                : `${selectedBrowserSummary.activeDays} ${selectedBrowserSummary.activeDays === 1 ? 'giorno registrato' : 'giorni registrati'} su questo browser.`}
            </div>
          </div>

          <div className={`${subSurfaceCls} p-3.5 space-y-2`}>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                Scritture da questo browser ({selectedPeriodLabel})
              </span>
              <span className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {isDailyTelemetryMode
                  ? `${selectedBrowserSummary.writeUnits.toLocaleString('it-IT')} / ${DAILY_FREE_WRITES_LIMIT.toLocaleString('it-IT')} unità`
                  : `${selectedBrowserSummary.writeUnits.toLocaleString('it-IT')} unità`}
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

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              {isDailyTelemetryMode ? (
                <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                  {writePct.toFixed(1).replace('.', ',')}% usata · Rimaste:{' '}
                  <strong className="text-slate-900 dark:text-slate-100">
                    {writeRemaining.toLocaleString('it-IT')}
                  </strong>{' '}
                  u. ({browserWriteOps.toLocaleString('it-IT')} op)
                </span>
              ) : (
                <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                  Media: {browserAvgWriteUnits.toLocaleString('it-IT')} u./gg ({writePct.toFixed(1).replace('.', ',')}% limite/gg) · {browserWriteOps.toLocaleString('it-IT')} op
                </span>
              )}
              <span className="font-mono tabular-nums text-amber-700 dark:text-amber-300">
                Risparmiate (Test Mode): {selectedBrowserSummary.savedInTestMode.toLocaleString('it-IT')}
              </span>
            </div>
            <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
              Dettaglio: {selectedBrowserSummary.writes.toLocaleString('it-IT')} scr. · {selectedBrowserSummary.deletes.toLocaleString('it-IT')} elim. · {selectedBrowserSummary.settingsWrites.toLocaleString('it-IT')} imp.
            </div>
          </div>
        </div>

        {/* PT Window History Table (Letture before Scritture) */}
        {filteredBrowserRows.length > 0 ? (
          <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 max-h-56 overflow-y-auto">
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
                      <td className="px-3 py-1.5 font-mono text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {d}/{m}/{y}
                        {row.date === todayPtDate && (
                          <span className="ml-1.5 px-1.5 py-0.5 text-[10px] font-sans font-semibold bg-sky-500/15 text-sky-700 dark:text-sky-300 rounded">
                            Attiva
                          </span>
                        )}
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
        ) : (
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-xs text-slate-500 dark:text-slate-400">
            Nessuna operazione registrata localmente per il periodo <strong>{selectedPeriodLabel}</strong> (lo storico su questo browser viene conservato fino a 2 anni dal tracciamento).
          </div>
        )}

        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-3 leading-relaxed">
          <strong>Come leggere le due sezioni:</strong> il riquadro <strong>Quota Globale Multi-Browser</strong> somma in automatico i contatori di tutti i tuoi browser e dispositivi sul database{' '}
          <span className="font-mono text-[10px]">{FIRESTORE_DATABASE_ID}</span> a costo <strong>0 €</strong> (nessuna fatturazione Google Cloud richiesta, sincronizzazione tramite Render e backup a 0 letture extra). I riquadri qui sotto mostrano i dettagli immediati di <strong>questo singolo browser</strong> su IndexedDB. Per vedere eventuali operazioni di script esterni (Apps Script / GitHub Actions) puoi aprire i grafici ufficiali gratis su{' '}
          <a
            href={firebaseConsoleUsageUrl}
            target="_blank"
            rel="noreferrer"
            className="underline text-sky-700 dark:text-sky-300 font-medium"
          >
            Firebase Console
          </a>
          .
        </p>
      </section>

      {/* Main 2-column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 2. Theme & Appearance */}
        <section className={cardCls}>
          <div className="flex items-center gap-2 mb-4">
            {settings.theme === 'dark' ? (
              <Moon className="w-4 h-4 text-brand-600 dark:text-brand-400" />
            ) : (
              <Sun className="w-4 h-4 text-brand-600 dark:text-brand-400" />
            )}
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Tema Visivo, Colori &amp; Interfaccia
            </h2>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Modalità sfondo
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => updateSettings({ theme: 'dark' })}
                  className={`p-3 rounded-xl border text-left transition-all ${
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
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-brand-600 text-white dark:bg-brand-400 dark:text-slate-950">
                        Attiva
                      </span>
                    )}
                  </div>
                  <div className="h-8 rounded-md bg-slate-950 border border-slate-800 p-1.5 flex items-center gap-1.5">
                    <span className="w-2.5 h-full rounded-xs bg-brand-400" />
                    <span className="flex-1 h-2 rounded-xs bg-slate-800" />
                    <span className="w-6 h-2 rounded-xs bg-emerald-500/70" />
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                    Predefinita · Blu notte riposante
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => updateSettings({ theme: 'light' })}
                  className={`p-3 rounded-xl border text-left transition-all ${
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
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-brand-600 text-white dark:bg-brand-400 dark:text-slate-950">
                        Attiva
                      </span>
                    )}
                  </div>
                  <div className="h-8 rounded-md bg-slate-100 border border-slate-300 p-1.5 flex items-center gap-1.5">
                    <span className="w-2.5 h-full rounded-xs bg-brand-600" />
                    <span className="flex-1 h-2 rounded-xs bg-white border border-slate-200" />
                    <span className="w-6 h-2 rounded-xs bg-emerald-600/80" />
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                    Chiara · Alta leggibilità diurna
                  </div>
                </button>
              </div>
            </div>

            {/* Accent Color Picker + Semantic Pattern Guide */}
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <Palette className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
                  <span>Colore principale dell&apos;app</span>
                </label>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Menu laterale, pulsanti guida e filtri attivi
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
                      className={`px-2.5 py-2 rounded-lg border text-left transition-all flex items-center gap-2 ${
                        selected
                          ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/15 ring-2 ring-brand-500/25'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/15 dark:border-white/20"
                        style={{ backgroundColor: opt.swatchHex }}
                      />
                      <span className="min-w-0">
                        <span className="block text-[11px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {opt.label}
                        </span>
                        <span className="block text-[10px] text-slate-500 dark:text-slate-400 truncate">
                          {selected ? 'Selezionato' : opt.hint}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className={`${subSurfaceCls} p-2.5 space-y-1.5`}>
                <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                  Schema colori semantico coerente (fisso in tutta l&apos;app)
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[11px] text-slate-600 dark:text-slate-400">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 shrink-0" />
                    <span><strong className="text-emerald-700 dark:text-emerald-300">Verde:</strong> Salva, Conferma, Pagato</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-rose-500 shrink-0" />
                    <span><strong className="text-rose-700 dark:text-rose-300">Rosso:</strong> Elimina, Spegni ora</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-amber-400 shrink-0" />
                    <span><strong className="text-amber-700 dark:text-amber-300">Giallo Ambra:</strong> Riscaldamento, Evidenza, Test</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-sky-500 shrink-0" />
                    <span><strong className="text-sky-700 dark:text-sky-300">Azzurro:</strong> Raffrescamento, Acqua</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
              <label className="flex items-center justify-between gap-3 py-1 cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Sidebar desktop sempre espansa
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Mostra sempre le etichette del menu laterale invece di espanderle solo al passaggio del mouse.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.sidebarAlwaysExpanded}
                  onChange={(e) => updateSettings({ sidebarAlwaysExpanded: e.target.checked })}
                  className="w-4 h-4 accent-brand-600 rounded"
                />
              </label>

              <label className="flex items-center justify-between gap-3 py-1 cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Densità layout compatta
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Riduce i margini esterni dell’area contenuti per visualizzare più dati su schermi ampi.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.compactDensity}
                  onChange={(e) => updateSettings({ compactDensity: e.target.checked })}
                  className="w-4 h-4 accent-brand-600 rounded"
                />
              </label>

              <label className="flex items-center justify-between gap-3 py-1 cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Mostra suggerimenti operativi nelle pagine
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Visualizza i riquadri informativi contestuali (es. regole email e guide rapide).
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.showInlineTooltips}
                  onChange={(e) => updateSettings({ showInlineTooltips: e.target.checked })}
                  className="w-4 h-4 accent-brand-600 rounded"
                />
              </label>
            </div>

            <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
              <label
                htmlFor="settings-start-page"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Pagina iniziale all’apertura dell’app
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
        </section>

        {/* 3. Gmail Sync & Electric Plant */}
        <div className="space-y-5">
          <section className={cardCls}>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Sincronizzazione Gmail INBOX
                </h2>
              </div>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
                Apps Script 24/7
              </span>
            </div>

            <div className="space-y-3.5">
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-950/20 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-950 dark:text-emerald-200">
                    <Cloud className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>Controllo automatico 24/7 su Google Apps Script</span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-emerald-900/85 dark:text-emerald-100/80">
                    La INBOX viene controllata in cloud sui server Google anche a PC e browser spenti, salvando i dati direttamente su Firestore.
                  </p>
                </div>

                <a
                  href={APPS_SCRIPT_PROJECT_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-slate-950 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Apri progetto Apps Script</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>

              <div className={`${subSurfaceCls} p-3 flex flex-wrap items-center justify-between gap-2`}>
                <span className="text-[11px] text-slate-600 dark:text-slate-400">
                  Sincronizzazione manuale istantanea dal browser (utile per importare subito anche PDF bollette):
                </span>
                <button
                  type="button"
                  onClick={onConnectOrSyncGmail}
                  disabled={gmailSyncing || readOnly}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-sky-600 hover:bg-sky-700 text-white dark:bg-sky-500 dark:hover:bg-sky-400 dark:text-slate-950 transition-colors disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${gmailSyncing ? 'animate-spin' : ''}`} />
                  <span>{isGmailConnected ? 'Controlla INBOX ora' : 'Sincronizza Gmail'}</span>
                </button>
              </div>
            </div>
          </section>

          <section className={cardCls}>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Contatore POD &amp; Tariffa (Automatici dalle Bollette)
                </h2>
              </div>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300">
                Rilevamento automatico
              </span>
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className={`${subSurfaceCls} p-3 space-y-1`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Codice POD contatore
                    </span>
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      {autoPlantMeta.podFromPdf ? 'Da PDF bolletta' : 'Archivio impianto'}
                    </span>
                  </div>
                  <div className="text-sm font-bold font-mono text-slate-900 dark:text-slate-100">
                    {homeConfig.podCode}
                  </div>
                </div>

                <div className={`${subSurfaceCls} p-3 space-y-1`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Tariffa effettiva stima consumi
                    </span>
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      {autoPlantMeta.tariffFromBill ? 'Da ultima bolletta' : 'Predefinita'}
                    </span>
                  </div>
                  <div className="text-sm font-bold font-mono text-slate-900 dark:text-slate-100">
                    {homeConfig.tariffEurPerKwh.toFixed(3).replace('.', ',')} €/kWh
                  </div>
                </div>
              </div>

              <div className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                {autoPlantMeta.latestBill ? (
                  <>
                    Valori ricavati automaticamente dall&apos;ultima bolletta Luce:{' '}
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {autoPlantMeta.latestBill.supplier} · {autoPlantMeta.latestBill.period} (n° {autoPlantMeta.latestBill.invoiceNumber})
                    </span>
                    {autoPlantMeta.variableRateEurPerKwh !== null && (
                      <>
                        {' '}· Quota energia variabile:{' '}
                        <span className="font-mono text-slate-800 dark:text-slate-200">
                          {autoPlantMeta.variableRateEurPerKwh.toFixed(3).replace('.', ',')} €/kWh
                        </span>
                      </>
                    )}
                    . Si aggiornano da soli a ogni nuova bolletta importata.
                  </>
                ) : (
                  'Nessuna bolletta Luce importata: POD e tariffa si aggiorneranno automaticamente non appena importerai la prima bolletta Luce (da Gmail o PDF).'
                )}
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* 4. Data Archive, Local Cache & Firebase Diagnostics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className={cardCls}>
          <div className="flex items-center gap-2 mb-4">
            <HardDrive className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Cache Locale & Manutenzione Browser
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-3 mb-4">
            <div className={`${subSurfaceCls} p-3`}>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Spazio cache locale app
              </div>
              <div className="text-base font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                {storageFormatted}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {storageStats.keyCount} chiavi salvate sul browser
              </div>
            </div>

            <div className={`${subSurfaceCls} p-3`}>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Record caricati in memoria
              </div>
              <div className="text-base font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                {totalRecords}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {countsSummary.readings} giorni · {countsSummary.researches} prodotti · {countsSummary.documents} documenti
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Chiavi locali prodotti: {storageStats.researchKeys}
            </div>
            <button
              type="button"
              onClick={handleClearResearchCaches}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
              <span>Pulisci cache locale prodotti</span>
            </button>
          </div>
        </section>

        <section className={cardCls}>
          <div className="flex items-center gap-2 mb-4">
            <Database className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Stato Connessione & Progetto Firebase
            </h2>
          </div>

          <div className="space-y-2 text-xs">
            <div className={`${subSurfaceCls} px-3 py-2 flex items-center justify-between gap-2`}>
              <span className="text-slate-500 dark:text-slate-400">Progetto Firebase</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                {FIREBASE_PROJECT_ID}
              </span>
            </div>
            <div className={`${subSurfaceCls} px-3 py-2 flex items-center justify-between gap-2`}>
              <span className="text-slate-500 dark:text-slate-400">Database Firestore</span>
              <span className="font-mono text-[11px] text-slate-800 dark:text-slate-200 truncate">
                {FIRESTORE_DATABASE_ID}
              </span>
            </div>
            <div className={`${subSurfaceCls} px-3 py-2 flex items-center justify-between gap-2`}>
              <span className="text-slate-500 dark:text-slate-400">Account proprietario</span>
              <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                {userEmail || 'Modalità sola lettura (ospite)'}
              </span>
            </div>
            <div className={`${subSurfaceCls} px-3 py-2 flex items-center justify-between gap-2`}>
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
                {quotaExceeded ? 'Quota giornaliera esaurita' : 'Operativa'}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* 5. Backend Server URL for GitHub Pages / Mobile Safari & Chrome */}
      <section className={cardCls}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Server className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Server Backend Ricerche (GitHub Pages / iPhone Safari / Chrome)
            </h2>
          </div>
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
              !isStaticHost || settings.backendApiUrl
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                : 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30'
            }`}
          >
            <Globe className="w-3 h-3" />
            {!isStaticHost
              ? 'Server locale / cloud attivo su questo dominio'
              : settings.backendApiUrl
                ? 'Backend remoto configurato'
                : 'Modalità browser (Icecat attivo)'}
          </span>
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed mb-3">
          I cataloghi ufficiali compatibili (Electrolux, AEG, Zanussi, Bosch, ecc. via Open Icecat) funzionano{' '}
          <span className="font-semibold text-slate-800 dark:text-slate-200">
            già direttamente dal browser
          </span>{' '}
          anche su GitHub Pages, iPhone Safari e Chrome senza alcun server. Per importare anche siti con blocco CORS (Amazon, MediaWorld, Leroy Merlin, IKEA) da GitHub Pages o cellulare, collega qui l&apos;URL HTTPS del tuo server Node (`server.ts`): verrà sincronizzato automaticamente su tutti i tuoi dispositivi.
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="url"
            value={backendUrlInput}
            onChange={(e) => setBackendUrlInput(e.target.value)}
            placeholder="https://tuo-server-myhome.onrender.com (opzionale)"
            className="flex-1 min-w-[220px] px-3 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-sky-500"
          />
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
                  text: 'URL server backend rimosso: su GitHub Pages resta attiva la ricerca diretta browser (Icecat/Wikipedia).',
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
                  text: `Backend connesso e salvato (${cleaned}): ora le ricerche complete funzionano anche su GitHub Pages, Chrome e iPhone Safari.`,
                });
              } catch (err) {
                updateSettings({ backendApiUrl: cleaned });
                resetBackendAvailabilityCache();
                setFeedback({
                  tone: 'warn',
                  text: `URL salvato (${cleaned}), ma il test di connessione non ha risposto (${
                    err instanceof Error ? err.message : 'errore rete/CORS'
                  }). Verifica che il server sia acceso e pubblico.`,
                });
              } finally {
                setTestingBackend(false);
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 dark:text-slate-950 dark:bg-sky-400 dark:hover:bg-sky-300 rounded-lg transition-colors disabled:opacity-50"
          >
            {testingBackend ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5" />
            )}
            <span>{backendUrlInput.trim() ? 'Testa e salva URL' : 'Ripristina predefinito'}</span>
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
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-rose-600 dark:text-slate-300 dark:hover:text-rose-400 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              <span>Rimuovi</span>
            </button>
          )}
        </div>
      </section>

      {/* 6. Firestore DB Audit & Cleanup (Legacy Articoli / Orphan Chunks & Docs) */}
      <section className={cardCls}>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Trash2 className="w-4 h-4 text-rose-600 dark:text-rose-400" />
              <span>Pulizia &amp; Coerenza Database Firestore</span>
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed max-w-3xl">
              Analizza su richiesta i record reali su Firestore per individuare ed eliminare residui della vecchia pagina{' '}
              <strong>Articoli</strong> (ormai sostituita da <strong>Prodotti</strong>), allegati orfani di prodotti eliminati e chunk Firestore residui di file già migrati su Backblaze B2. Le sezioni attuali salvate dentro <code className="font-mono text-[11px]">homeArticles</code> (Spesa, Macchina, Documenti, Promemoria, Vinted, Telemetria) non vengono toccate.
            </p>
          </div>

          <button
            type="button"
            disabled={readOnly || auditingDb || cleaningDb}
            onClick={() => void handleRunDbCleanupAudit()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:hover:bg-white dark:text-slate-950 transition-colors disabled:opacity-50 shrink-0"
          >
            {auditingDb ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            <span>{auditingDb ? 'Analisi in corso...' : 'Analizza DB Firestore'}</span>
          </button>
        </div>

        {readOnly && (
          <div className={`${subSurfaceCls} px-3.5 py-2.5 text-xs text-slate-500 dark:text-slate-400`}>
            Accedi con il tuo account Google proprietario per analizzare e ripulire il database Firestore.
          </div>
        )}

        {!readOnly && cleanupAudit && (
          <div className="space-y-3 mt-3 pt-3 border-t border-slate-200/80 dark:border-slate-800/80">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className={`${subSurfaceCls} px-3 py-2`}>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Prodotti attivi</div>
                <div className="font-bold tabular-nums text-slate-900 dark:text-slate-100">
                  {cleanupAudit.activeSummary.products}
                </div>
              </div>
              <div className={`${subSurfaceCls} px-3 py-2`}>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Documenti attivi</div>
                <div className="font-bold tabular-nums text-slate-900 dark:text-slate-100">
                  {cleanupAudit.activeSummary.documents}
                </div>
              </div>
              <div className={`${subSurfaceCls} px-3 py-2`}>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Vault File / Chunk</div>
                <div className="font-bold tabular-nums text-slate-900 dark:text-slate-100">
                  {cleanupAudit.activeSummary.vaultFiles} / {cleanupAudit.activeSummary.vaultChunks}
                </div>
              </div>
              <div className={`${subSurfaceCls} px-3 py-2`}>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Elementi obsoleti trovati</div>
                <div
                  className={`font-bold tabular-nums ${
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
              <div className="rounded-lg border border-emerald-200 dark:border-emerald-500/35 bg-emerald-50/70 dark:bg-emerald-950/25 px-3.5 py-2.5 text-xs text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>
                  Nessun vecchio Articolo, allegato orfano o chunk residuo trovato: il DB è allineato alle sezioni attuali di my-home.
                </span>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCleanupKeys(new Set(cleanupAudit.candidates.map((c) => c.key)));
                        setCleanAppSettingsField(cleanupAudit.legacyAppSettingsFieldPresent);
                      }}
                      className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      Seleziona tutti
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCleanupKeys(new Set());
                        setCleanAppSettingsField(false);
                      }}
                      className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      Deseleziona tutti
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
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-rose-600 hover:bg-rose-700 text-white dark:bg-rose-500 dark:hover:bg-rose-400 dark:text-slate-950 transition-colors disabled:opacity-50"
                  >
                    {cleaningDb ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {cleaningDb
                        ? 'Pulizia in corso...'
                        : `Elimina selezionati dal DB (${
                            selectedCleanupKeys.size +
                            (cleanupAudit.legacyAppSettingsFieldPresent && cleanAppSettingsField ? 1 : 0)
                          })`}
                    </span>
                  </button>
                </div>

                {settings.firestoreWritesDisabled && (
                  <div className="rounded-lg border border-amber-300 dark:border-amber-500/40 bg-amber-50/80 dark:bg-amber-950/30 px-3 py-2 text-[11px] text-amber-900 dark:text-amber-200">
                    La <strong>Modalità Test Browser</strong> è attiva: per proteggere la quota, disattivala temporaneamente in cima a questa pagina prima di cliccare <strong>Elimina selezionati dal DB</strong> (poi potrai tornare in Modalità Test Browser con 1 click).
                  </div>
                )}

                <div className="max-h-72 overflow-y-auto divide-y divide-slate-200/80 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
                  {cleanupAudit.legacyAppSettingsFieldPresent && (
                    <label className="flex items-start gap-2.5 px-3 py-2 text-xs cursor-pointer hover:bg-slate-100/80 dark:hover:bg-slate-900/70">
                      <input
                        type="checkbox"
                        checked={cleanAppSettingsField}
                        onChange={(e) => setCleanAppSettingsField(e.target.checked)}
                        className="mt-0.5 rounded border-slate-300 dark:border-slate-700"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          Ripulisci campo obsoleto <code className="font-mono text-[11px]">firestoreWritesDisabled</code> su <code className="font-mono text-[11px]">app_settings_state</code>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          Aggiorna il documento impostazioni cloud rimuovendo la vecchia proprietà di stato locale.
                        </div>
                      </div>
                    </label>
                  )}

                  {cleanupAudit.candidates.map((item) => {
                    const checked = selectedCleanupKeys.has(item.key);
                    const badgeLabelByCat: Record<CleanupCandidateCategory, string> = {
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
                        className="flex items-start gap-2.5 px-3 py-2 text-xs cursor-pointer hover:bg-slate-100/80 dark:hover:bg-slate-900/70"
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
                          className="mt-0.5 rounded border-slate-300 dark:border-slate-700"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-200">
                              {badgeLabelByCat[item.category]}
                            </span>
                            <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {item.title}
                            </span>
                            <span className="font-mono text-[10px] text-slate-400">
                              {item.collectionName}/{item.docId}
                            </span>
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
    </div>
  );
}
