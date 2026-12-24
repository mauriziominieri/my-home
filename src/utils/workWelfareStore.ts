import {
  HomeArticleRecord,
  WorkHolderId,
  WorkWelfareCategory,
  WorkWelfareConfig,
  WorkWelfareEntry,
  WorkWelfareEntryKind,
} from '../types/home';
import { formatCedolinoHolderLabel } from './recurringDocuments';
import { SYSTEM_ROOM_LAVORO } from './workCareerStore';
import { isSafeHttpUrl } from './workHealthStore';

export const WORK_WELFARE_CONFIG_PREFIX = 'lavoro_welfare_cfg_';
export const WORK_WELFARE_ENTRY_PREFIX = 'lavoro_welfare_entry_';
export const WORK_WELFARE_SEED_MARKER_ID = 'lavoro_welfare_seed_v1_done';
const LOCAL_DELETED_WELFARE_SEED_KEY = 'myhome_lavoro_welfare_deleted_seeds_v1';

export const DEFAULT_EPASSI_APP_NAME = 'Epassi Italia';
export const DEFAULT_EPASSI_PORTAL_URL = 'https://www.epassi.it';
export const DEFAULT_BENEFITS_APP_NAME = 'Benefits';

export const INITIAL_WORK_WELFARE_SEEDS: ReadonlyArray<WorkWelfareEntry> = [
  {
    id: 'lavoro_welfare_entry_maurizio_seed_20220629',
    holder: 'maurizio',
    date: '2022-06-29',
    kind: 'credito',
    title: 'Welfare aziendale 2022',
    category: 'welfare_aziendale',
    amountEur: 200,
    appName: DEFAULT_EPASSI_APP_NAME,
  },
  {
    id: 'lavoro_welfare_entry_maurizio_seed_20230615',
    holder: 'maurizio',
    date: '2023-06-15',
    kind: 'credito',
    title: 'Welfare aziendale 2023',
    category: 'welfare_aziendale',
    amountEur: 200,
    appName: DEFAULT_EPASSI_APP_NAME,
  },
  {
    id: 'lavoro_welfare_entry_maurizio_seed_20240607',
    holder: 'maurizio',
    date: '2024-06-07',
    kind: 'credito',
    title: 'Welfare aziendale 2024',
    category: 'welfare_aziendale',
    amountEur: 200,
    appName: DEFAULT_EPASSI_APP_NAME,
  },
  {
    id: 'lavoro_welfare_entry_maurizio_seed_20250711',
    holder: 'maurizio',
    date: '2025-07-11',
    kind: 'credito',
    title: 'Welfare aziendale 2025',
    category: 'welfare_aziendale',
    amountEur: 200,
    appName: DEFAULT_EPASSI_APP_NAME,
  },
  {
    id: 'lavoro_welfare_entry_maurizio_seed_20260309',
    holder: 'maurizio',
    date: '2026-03-09',
    kind: 'credito',
    title: 'Welfare aziendale 2026',
    category: 'welfare_aziendale',
    amountEur: 250,
    appName: DEFAULT_EPASSI_APP_NAME,
  },
];

export const INITIAL_WORK_WELFARE_ID_SET = new Set<string>(
  INITIAL_WORK_WELFARE_SEEDS.map((entry) => entry.id)
);

export const WORK_WELFARE_CATEGORY_LABELS: Record<WorkWelfareCategory, string> = {
  welfare_aziendale: 'Welfare aziendale',
  premio_risultato: 'Premio di risultato',
  buoni_acquisto: 'Buoni acquisto',
  sanita: 'Sanità / Rimborsi',
  istruzione: 'Istruzione / Famiglia',
  trasporti: 'Trasporti',
  viaggi: 'Viaggi / Tempo libero',
  sport_benessere: 'Sport / Benessere',
  altro: 'Altro',
};

export const WORK_WELFARE_KIND_LABELS: Record<WorkWelfareEntryKind, string> = {
  credito: 'Accredito',
  utilizzo: 'Utilizzo',
};

export function getWorkWelfareConfigDocId(holder: WorkHolderId): string {
  return `${WORK_WELFARE_CONFIG_PREFIX}${holder}`;
}

export function buildWorkWelfareEntryDocId(holder: WorkHolderId, rawSuffix?: string): string {
  const cleanSuffix = (rawSuffix || '')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 48);
  const suffix =
    cleanSuffix || `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  return `${WORK_WELFARE_ENTRY_PREFIX}${holder}_${suffix}`;
}

export function isWorkWelfareConfigArticle(article: HomeArticleRecord): boolean {
  return (
    article.room === SYSTEM_ROOM_LAVORO &&
    (article.id === getWorkWelfareConfigDocId('maurizio') ||
      article.id === getWorkWelfareConfigDocId('roberta'))
  );
}

export function isWorkWelfareEntryArticle(article: HomeArticleRecord): boolean {
  return (
    article.room === SYSTEM_ROOM_LAVORO &&
    article.id !== WORK_WELFARE_SEED_MARKER_ID &&
    article.id.startsWith(WORK_WELFARE_ENTRY_PREFIX)
  );
}

function sanitizeMoney(raw: unknown): number | undefined {
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0 || raw > 1_000_000) {
    return undefined;
  }
  return Math.round(raw * 100) / 100;
}

function sanitizeDateIso(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : '';
}

function sanitizeKind(raw: unknown): WorkWelfareEntryKind {
  return raw === 'utilizzo' ? 'utilizzo' : 'credito';
}

function sanitizeCategory(raw: unknown): WorkWelfareCategory {
  if (
    raw === 'welfare_aziendale' ||
    raw === 'premio_risultato' ||
    raw === 'buoni_acquisto' ||
    raw === 'sanita' ||
    raw === 'istruzione' ||
    raw === 'trasporti' ||
    raw === 'viaggi' ||
    raw === 'sport_benessere' ||
    raw === 'altro'
  ) {
    return raw;
  }
  return 'welfare_aziendale';
}

export function defaultWorkWelfareConfig(
  holder: WorkHolderId,
  fallbackCompany?: string
): WorkWelfareConfig {
  const cleanCompany = fallbackCompany?.trim().slice(0, 60) || '';
  return {
    holder,
    companyName: cleanCompany,
    welfareAppName: DEFAULT_EPASSI_APP_NAME,
    welfarePortalUrl: DEFAULT_EPASSI_PORTAL_URL,
    discountsAppName: DEFAULT_BENEFITS_APP_NAME,
  };
}

export function articleToWorkWelfareConfig(
  article: HomeArticleRecord | undefined,
  holder: WorkHolderId,
  fallbackCompany?: string
): WorkWelfareConfig {
  const def = defaultWorkWelfareConfig(holder, fallbackCompany);
  if (!article?.manualExtractText) return def;
  try {
    const parsed = JSON.parse(article.manualExtractText) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return def;
    const welfarePortalRaw =
      typeof parsed.welfarePortalUrl === 'string' ? parsed.welfarePortalUrl.trim().slice(0, 240) : '';
    const discountsPortalRaw =
      typeof parsed.discountsPortalUrl === 'string'
        ? parsed.discountsPortalUrl.trim().slice(0, 240)
        : '';
    return {
      holder,
      companyName:
        typeof parsed.companyName === 'string'
          ? parsed.companyName.trim().slice(0, 60)
          : def.companyName,
      welfareAppName:
        typeof parsed.welfareAppName === 'string' && parsed.welfareAppName.trim()
          ? parsed.welfareAppName.trim().slice(0, 60)
          : DEFAULT_EPASSI_APP_NAME,
      welfarePortalUrl: isSafeHttpUrl(welfarePortalRaw)
        ? welfarePortalRaw
        : DEFAULT_EPASSI_PORTAL_URL,
      discountsAppName:
        typeof parsed.discountsAppName === 'string' && parsed.discountsAppName.trim()
          ? parsed.discountsAppName.trim().slice(0, 60)
          : DEFAULT_BENEFITS_APP_NAME,
      discountsPortalUrl: isSafeHttpUrl(discountsPortalRaw) ? discountsPortalRaw : undefined,
      annualTargetEur: sanitizeMoney(parsed.annualTargetEur),
      notes:
        typeof parsed.notes === 'string' && parsed.notes.trim()
          ? parsed.notes.trim().slice(0, 240)
          : undefined,
      updatedAtMs:
        typeof parsed.updatedAtMs === 'number' && Number.isFinite(parsed.updatedAtMs)
          ? parsed.updatedAtMs
          : undefined,
    };
  } catch {
    return def;
  }
}

export function workWelfareConfigToArticlePayload(
  cfg: WorkWelfareConfig
): Omit<HomeArticleRecord, 'id'> {
  const holderLabel = formatCedolinoHolderLabel(cfg.holder) || 'Titolare';
  const cleanCompany = cfg.companyName.trim().slice(0, 60);
  const cleanWelfareApp = cfg.welfareAppName.trim().slice(0, 60) || DEFAULT_EPASSI_APP_NAME;
  const cleanDiscountsApp = cfg.discountsAppName.trim().slice(0, 60) || DEFAULT_BENEFITS_APP_NAME;
  const cleanWelfarePortal =
    cfg.welfarePortalUrl && isSafeHttpUrl(cfg.welfarePortalUrl)
      ? cfg.welfarePortalUrl.trim().slice(0, 240)
      : DEFAULT_EPASSI_PORTAL_URL;
  const cleanDiscountsPortal =
    cfg.discountsPortalUrl && isSafeHttpUrl(cfg.discountsPortalUrl)
      ? cfg.discountsPortalUrl.trim().slice(0, 240)
      : undefined;
  const cleanNotes = cfg.notes?.trim().slice(0, 240) || undefined;
  const cleanTarget = sanitizeMoney(cfg.annualTargetEur);

  const cleanCfg: WorkWelfareConfig = {
    holder: cfg.holder,
    companyName: cleanCompany,
    welfareAppName: cleanWelfareApp,
    welfarePortalUrl: cleanWelfarePortal,
    discountsAppName: cleanDiscountsApp,
    ...(cleanDiscountsPortal ? { discountsPortalUrl: cleanDiscountsPortal } : {}),
    ...(cleanTarget !== undefined ? { annualTargetEur: cleanTarget } : {}),
    ...(cleanNotes ? { notes: cleanNotes } : {}),
    updatedAtMs: Date.now(),
  };

  return {
    name: `Welfare ${cleanWelfareApp} · ${holderLabel}`.slice(0, 80),
    brand: (cleanCompany || cleanWelfareApp).slice(0, 60),
    model: `${cleanWelfareApp} / ${cleanDiscountsApp}`.slice(0, 80),
    category: 'altro',
    room: SYSTEM_ROOM_LAVORO,
    familyWarranty: false,
    notes: cleanNotes,
    manualExtractText: JSON.stringify(cleanCfg).slice(0, 12_000),
  };
}

export function articleToWorkWelfareEntry(
  article: HomeArticleRecord
): WorkWelfareEntry | null {
  if (!isWorkWelfareEntryArticle(article) || !article.manualExtractText) return null;
  try {
    const parsed = JSON.parse(article.manualExtractText) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return null;
    const holder: WorkHolderId =
      parsed.holder === 'roberta' || article.id.startsWith(`${WORK_WELFARE_ENTRY_PREFIX}roberta_`)
        ? 'roberta'
        : 'maurizio';
    const title =
      typeof parsed.title === 'string' && parsed.title.trim()
        ? parsed.title.trim().slice(0, 80)
        : article.name.trim().slice(0, 80);
    const date = sanitizeDateIso(parsed.date) || sanitizeDateIso(article.purchaseDate);
    if (!title || !date) return null;
    const amountEur = sanitizeMoney(parsed.amountEur) ?? sanitizeMoney(article.purchasePriceEur) ?? 0;
    return {
      id: article.id,
      holder,
      date,
      expiryDate: sanitizeDateIso(parsed.expiryDate) || undefined,
      kind: sanitizeKind(parsed.kind),
      title,
      category: sanitizeCategory(parsed.category),
      amountEur,
      appName:
        typeof parsed.appName === 'string' && parsed.appName.trim()
          ? parsed.appName.trim().slice(0, 60)
          : DEFAULT_EPASSI_APP_NAME,
      notes:
        typeof parsed.notes === 'string' && parsed.notes.trim()
          ? parsed.notes.trim().slice(0, 240)
          : undefined,
      updatedAtMs:
        typeof parsed.updatedAtMs === 'number' && Number.isFinite(parsed.updatedAtMs)
          ? parsed.updatedAtMs
          : undefined,
    };
  } catch {
    return null;
  }
}

export function workWelfareEntryToArticlePayload(
  entry: Omit<WorkWelfareEntry, 'id'>
): Omit<HomeArticleRecord, 'id'> {
  const cleanTitle = entry.title.trim().slice(0, 80) || 'Movimento welfare';
  const cleanDate = sanitizeDateIso(entry.date) || new Date().toISOString().slice(0, 10);
  const cleanExpiry = sanitizeDateIso(entry.expiryDate) || undefined;
  const cleanKind = sanitizeKind(entry.kind);
  const cleanCategory = sanitizeCategory(entry.category);
  const cleanAmount = sanitizeMoney(entry.amountEur) ?? 0;
  const cleanApp = entry.appName?.trim().slice(0, 60) || DEFAULT_EPASSI_APP_NAME;
  const cleanNotes = entry.notes?.trim().slice(0, 240) || undefined;

  const cleanEntry: Omit<WorkWelfareEntry, 'id'> = {
    holder: entry.holder,
    date: cleanDate,
    ...(cleanExpiry ? { expiryDate: cleanExpiry } : {}),
    kind: cleanKind,
    title: cleanTitle,
    category: cleanCategory,
    amountEur: cleanAmount,
    appName: cleanApp,
    ...(cleanNotes ? { notes: cleanNotes } : {}),
    updatedAtMs: Date.now(),
  };

  return {
    name: cleanTitle,
    brand: cleanApp.slice(0, 60),
    model: `${WORK_WELFARE_KIND_LABELS[cleanKind]} · ${WORK_WELFARE_CATEGORY_LABELS[cleanCategory]}`.slice(0, 80),
    category: 'altro',
    room: SYSTEM_ROOM_LAVORO,
    familyWarranty: false,
    purchaseDate: cleanDate,
    purchasePriceEur: cleanAmount,
    warrantyEnd: cleanExpiry,
    specs: `Tipo:${cleanKind}|Cat:${cleanCategory}|App:${cleanApp}`.slice(0, 240),
    notes: cleanNotes,
    manualExtractText: JSON.stringify(cleanEntry).slice(0, 12_000),
  };
}

export function readLocalDeletedWorkWelfareSeedIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(LOCAL_DELETED_WELFARE_SEED_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? new Set(parsed.filter((x): x is string => typeof x === 'string'))
      : new Set();
  } catch {
    return new Set();
  }
}

export function markLocalDeletedWorkWelfareSeedId(id: string): void {
  if (typeof window === 'undefined' || !INITIAL_WORK_WELFARE_ID_SET.has(id)) return;
  try {
    const current = readLocalDeletedWorkWelfareSeedIds();
    current.add(id);
    window.localStorage.setItem(
      LOCAL_DELETED_WELFARE_SEED_KEY,
      JSON.stringify(Array.from(current))
    );
  } catch {
    // ignore storage errors
  }
}

export function resolveEffectiveWorkWelfareEntries(
  articles: HomeArticleRecord[],
  deletedLocalSeedIds?: Set<string>
): WorkWelfareEntry[] {
  const hasCloudSeedMarker = articles.some((a) => a.id === WORK_WELFARE_SEED_MARKER_ID);
  const stored = articles
    .filter(isWorkWelfareEntryArticle)
    .map(articleToWorkWelfareEntry)
    .filter((x): x is WorkWelfareEntry => Boolean(x));
  if (hasCloudSeedMarker) {
    return stored;
  }

  const deletedSet = deletedLocalSeedIds || readLocalDeletedWorkWelfareSeedIds();
  const byId = new Map<string, WorkWelfareEntry>();
  for (const seed of INITIAL_WORK_WELFARE_SEEDS) {
    if (!deletedSet.has(seed.id)) {
      byId.set(seed.id, { ...seed });
    }
  }
  for (const item of stored) {
    byId.set(item.id, item);
  }
  return Array.from(byId.values());
}

export function getMissingWorkWelfareSeedEntries(
  articles: HomeArticleRecord[]
): WorkWelfareEntry[] {
  const existingIds = new Set(articles.map((a) => a.id));
  const deletedLocal = readLocalDeletedWorkWelfareSeedIds();
  return INITIAL_WORK_WELFARE_SEEDS.filter(
    (seed) => !existingIds.has(seed.id) && !deletedLocal.has(seed.id)
  );
}
