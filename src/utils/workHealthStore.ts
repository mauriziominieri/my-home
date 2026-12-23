import {
  HomeArticleRecord,
  WorkHealthCategory,
  WorkHealthClaimRecord,
  WorkHealthClaimStatus,
  WorkHealthClaimType,
  WorkHealthPolicyInfo,
  WorkHolderId,
} from '../types/home';
import { formatCedolinoHolderLabel } from './recurringDocuments';
import { SYSTEM_ROOM_LAVORO } from './workCareerStore';

export const WORK_HEALTH_POLICY_PREFIX = 'lavoro_health_policy_';
export const WORK_HEALTH_CLAIM_PREFIX = 'lavoro_health_claim_';

export const DEFAULT_METASALUTE_PORTAL_URL = 'https://www.fondometasalute.it';

export const WORK_HEALTH_PLAN_PRESETS: readonly string[] = [
  'Piano Base',
  'Piano A',
  'Piano B',
  'Piano C',
  'Piano D',
  'Piano E',
  'Piano F',
  'Piano MS1',
  'Piano MS2',
  'Piano MS3',
  'Piano MS4',
];

export const WORK_HEALTH_CATEGORY_LABELS: Record<WorkHealthCategory, string> = {
  visita: 'Visita specialistica',
  diagnostica: 'Diagnostica / Esami',
  odontoiatria: 'Odontoiatria',
  occhiali: 'Occhiali / Ottica',
  fisioterapia: 'Fisioterapia',
  ricovero: 'Ricovero / Intervento',
  prevenzione: 'Prevenzione',
  ticket_ssn: 'Ticket SSN',
  altro: 'Altro',
};

export const WORK_HEALTH_TYPE_LABELS: Record<WorkHealthClaimType, string> = {
  diretta: 'Convenzione diretta',
  rimborso: 'Rimborso',
  voucher: 'Voucher',
  prevenzione: 'Prevenzione',
  altro: 'Altro',
};

export const WORK_HEALTH_STATUS_LABELS: Record<WorkHealthClaimStatus, string> = {
  bozza: 'Bozza',
  inviata: 'Inviata',
  approvata: 'Approvata',
  rimborsata: 'Rimborsata',
  rifiutata: 'Rifiutata',
  scaduta: 'Scaduta',
};

export const WORK_HEALTH_OPEN_STATUSES: ReadonlySet<WorkHealthClaimStatus> = new Set([
  'bozza',
  'inviata',
  'approvata',
]);

export function getWorkHealthPolicyDocId(holder: WorkHolderId): string {
  return `${WORK_HEALTH_POLICY_PREFIX}${holder}`;
}

export function buildWorkHealthClaimDocId(holder: WorkHolderId, rawSuffix?: string): string {
  const cleanSuffix = (rawSuffix || '')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 48);
  const suffix =
    cleanSuffix || `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  return `${WORK_HEALTH_CLAIM_PREFIX}${holder}_${suffix}`;
}

export function isWorkHealthPolicyArticle(article: HomeArticleRecord): boolean {
  return (
    article.room === SYSTEM_ROOM_LAVORO &&
    (article.id === getWorkHealthPolicyDocId('maurizio') ||
      article.id === getWorkHealthPolicyDocId('roberta'))
  );
}

export function isWorkHealthClaimArticle(article: HomeArticleRecord): boolean {
  return (
    article.room === SYSTEM_ROOM_LAVORO &&
    article.id.startsWith(WORK_HEALTH_CLAIM_PREFIX)
  );
}

export function isSafeHttpUrl(raw?: string | null): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (!/^https?:\/\//i.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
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

function sanitizeCategory(raw: unknown): WorkHealthCategory {
  if (
    raw === 'visita' ||
    raw === 'diagnostica' ||
    raw === 'odontoiatria' ||
    raw === 'occhiali' ||
    raw === 'fisioterapia' ||
    raw === 'ricovero' ||
    raw === 'prevenzione' ||
    raw === 'ticket_ssn' ||
    raw === 'altro'
  ) {
    return raw;
  }
  return 'visita';
}

function sanitizeClaimType(raw: unknown): WorkHealthClaimType {
  if (
    raw === 'diretta' ||
    raw === 'rimborso' ||
    raw === 'voucher' ||
    raw === 'prevenzione' ||
    raw === 'altro'
  ) {
    return raw;
  }
  return 'rimborso';
}

function sanitizeClaimStatus(raw: unknown): WorkHealthClaimStatus {
  if (
    raw === 'bozza' ||
    raw === 'inviata' ||
    raw === 'approvata' ||
    raw === 'rimborsata' ||
    raw === 'rifiutata' ||
    raw === 'scaduta'
  ) {
    return raw;
  }
  return 'inviata';
}

export function defaultWorkHealthPolicy(
  holder: WorkHolderId,
  fallbackCompany?: string
): WorkHealthPolicyInfo {
  const cleanCompany = fallbackCompany?.trim().slice(0, 60) || '';
  return {
    holder,
    providerName: 'MétaSalute',
    companyName: cleanCompany,
    planName: '',
    familyCovered: false,
    portalUrl: DEFAULT_METASALUTE_PORTAL_URL,
  };
}

export function articleToWorkHealthPolicy(
  article: HomeArticleRecord | undefined,
  holder: WorkHolderId,
  fallbackCompany?: string
): WorkHealthPolicyInfo {
  const def = defaultWorkHealthPolicy(holder, fallbackCompany);
  if (!article?.manualExtractText) return def;
  try {
    const parsed = JSON.parse(article.manualExtractText) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return def;
    const providerName =
      typeof parsed.providerName === 'string' && parsed.providerName.trim()
        ? parsed.providerName.trim().slice(0, 60)
        : def.providerName;
    const companyName =
      typeof parsed.companyName === 'string'
        ? parsed.companyName.trim().slice(0, 60)
        : def.companyName;
    const planName =
      typeof parsed.planName === 'string' ? parsed.planName.trim().slice(0, 80) : '';
    const portalRaw =
      typeof parsed.portalUrl === 'string' ? parsed.portalUrl.trim().slice(0, 240) : '';
    return {
      holder,
      providerName,
      companyName,
      planName,
      policyNumber:
        typeof parsed.policyNumber === 'string' && parsed.policyNumber.trim()
          ? parsed.policyNumber.trim().slice(0, 60)
          : undefined,
      memberCode:
        typeof parsed.memberCode === 'string' && parsed.memberCode.trim()
          ? parsed.memberCode.trim().slice(0, 60)
          : undefined,
      validUntil: sanitizeDateIso(parsed.validUntil) || undefined,
      annualCeilingEur: sanitizeMoney(parsed.annualCeilingEur),
      familyCovered: Boolean(parsed.familyCovered),
      dependentsNote:
        typeof parsed.dependentsNote === 'string' && parsed.dependentsNote.trim()
          ? parsed.dependentsNote.trim().slice(0, 120)
          : undefined,
      portalUrl: isSafeHttpUrl(portalRaw) ? portalRaw : DEFAULT_METASALUTE_PORTAL_URL,
      phoneNumber:
        typeof parsed.phoneNumber === 'string' && parsed.phoneNumber.trim()
          ? parsed.phoneNumber.trim().slice(0, 40)
          : undefined,
      notes:
        typeof parsed.notes === 'string' && parsed.notes.trim()
          ? parsed.notes.trim().slice(0, 400)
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

export function workHealthPolicyToArticlePayload(
  policy: WorkHealthPolicyInfo
): Omit<HomeArticleRecord, 'id'> {
  const holderLabel = formatCedolinoHolderLabel(policy.holder) || 'Titolare';
  const cleanProvider = policy.providerName.trim().slice(0, 60) || 'MétaSalute';
  const cleanCompany = policy.companyName.trim().slice(0, 60);
  const cleanPlan = policy.planName.trim().slice(0, 80);
  const cleanPortal =
    policy.portalUrl && isSafeHttpUrl(policy.portalUrl)
      ? policy.portalUrl.trim().slice(0, 240)
      : DEFAULT_METASALUTE_PORTAL_URL;
  const cleanPolicy: WorkHealthPolicyInfo = {
    holder: policy.holder,
    providerName: cleanProvider,
    companyName: cleanCompany,
    planName: cleanPlan,
    ...(policy.policyNumber?.trim() ? { policyNumber: policy.policyNumber.trim().slice(0, 60) } : {}),
    ...(policy.memberCode?.trim() ? { memberCode: policy.memberCode.trim().slice(0, 60) } : {}),
    ...(sanitizeDateIso(policy.validUntil) ? { validUntil: sanitizeDateIso(policy.validUntil) } : {}),
    ...(sanitizeMoney(policy.annualCeilingEur) !== undefined
      ? { annualCeilingEur: sanitizeMoney(policy.annualCeilingEur) }
      : {}),
    familyCovered: Boolean(policy.familyCovered),
    ...(policy.dependentsNote?.trim()
      ? { dependentsNote: policy.dependentsNote.trim().slice(0, 120) }
      : {}),
    portalUrl: cleanPortal,
    ...(policy.phoneNumber?.trim() ? { phoneNumber: policy.phoneNumber.trim().slice(0, 40) } : {}),
    ...(policy.notes?.trim() ? { notes: policy.notes.trim().slice(0, 400) } : {}),
    updatedAtMs: Date.now(),
  };

  return {
    name: `Polizza ${cleanProvider} · ${holderLabel}`.slice(0, 80),
    brand: (cleanCompany || cleanProvider).slice(0, 60),
    model: (cleanPlan || 'Assicurazione sanitaria').slice(0, 80),
    category: 'altro',
    room: SYSTEM_ROOM_LAVORO,
    familyWarranty: cleanPolicy.familyCovered,
    warrantyEnd: cleanPolicy.validUntil,
    serialNumber: (cleanPolicy.policyNumber || cleanPolicy.memberCode || '').slice(0, 80) || undefined,
    notes: cleanPolicy.dependentsNote
      ? cleanPolicy.dependentsNote.slice(0, 240)
      : cleanPolicy.notes?.slice(0, 240),
    manualExtractText: JSON.stringify(cleanPolicy).slice(0, 12_000),
  };
}

export function articleToWorkHealthClaim(
  article: HomeArticleRecord
): WorkHealthClaimRecord | null {
  if (!isWorkHealthClaimArticle(article) || !article.manualExtractText) return null;
  try {
    const parsed = JSON.parse(article.manualExtractText) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return null;
    const holder: WorkHolderId =
      parsed.holder === 'roberta' || article.id.startsWith(`${WORK_HEALTH_CLAIM_PREFIX}roberta_`)
        ? 'roberta'
        : 'maurizio';
    const title =
      typeof parsed.title === 'string' && parsed.title.trim()
        ? parsed.title.trim().slice(0, 80)
        : article.name.trim().slice(0, 80);
    const date = sanitizeDateIso(parsed.date) || sanitizeDateIso(article.purchaseDate);
    if (!title || !date) return null;
    const totalCostEur = sanitizeMoney(parsed.totalCostEur) ?? sanitizeMoney(article.purchasePriceEur) ?? 0;
    const reimbursedEur = sanitizeMoney(parsed.reimbursedEur) ?? 0;
    return {
      id: article.id,
      holder,
      date,
      title,
      category: sanitizeCategory(parsed.category),
      claimType: sanitizeClaimType(parsed.claimType),
      status: sanitizeClaimStatus(parsed.status),
      beneficiary:
        typeof parsed.beneficiary === 'string' && parsed.beneficiary.trim()
          ? parsed.beneficiary.trim().slice(0, 60)
          : undefined,
      providerStructure:
        typeof parsed.providerStructure === 'string' && parsed.providerStructure.trim()
          ? parsed.providerStructure.trim().slice(0, 80)
          : undefined,
      practiceCode:
        typeof parsed.practiceCode === 'string' && parsed.practiceCode.trim()
          ? parsed.practiceCode.trim().slice(0, 80)
          : undefined,
      totalCostEur,
      reimbursedEur,
      franchigiaEur: sanitizeMoney(parsed.franchigiaEur),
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

export function workHealthClaimToArticlePayload(
  claim: Omit<WorkHealthClaimRecord, 'id'>
): Omit<HomeArticleRecord, 'id'> {
  const cleanTitle = claim.title.trim().slice(0, 80) || 'Pratica sanitaria';
  const cleanDate = sanitizeDateIso(claim.date) || new Date().toISOString().slice(0, 10);
  const totalCostEur = sanitizeMoney(claim.totalCostEur) ?? 0;
  const reimbursedEur = sanitizeMoney(claim.reimbursedEur) ?? 0;
  const franchigiaEur = sanitizeMoney(claim.franchigiaEur);
  const cleanClaim: Omit<WorkHealthClaimRecord, 'id'> = {
    holder: claim.holder,
    date: cleanDate,
    title: cleanTitle,
    category: sanitizeCategory(claim.category),
    claimType: sanitizeClaimType(claim.claimType),
    status: sanitizeClaimStatus(claim.status),
    ...(claim.beneficiary?.trim() ? { beneficiary: claim.beneficiary.trim().slice(0, 60) } : {}),
    ...(claim.providerStructure?.trim()
      ? { providerStructure: claim.providerStructure.trim().slice(0, 80) }
      : {}),
    ...(claim.practiceCode?.trim() ? { practiceCode: claim.practiceCode.trim().slice(0, 80) } : {}),
    totalCostEur,
    reimbursedEur,
    ...(franchigiaEur !== undefined ? { franchigiaEur } : {}),
    ...(claim.notes?.trim() ? { notes: claim.notes.trim().slice(0, 240) } : {}),
    updatedAtMs: Date.now(),
  };

  return {
    name: cleanTitle,
    brand: (cleanClaim.providerStructure || WORK_HEALTH_CATEGORY_LABELS[cleanClaim.category]).slice(0, 60),
    model: `${WORK_HEALTH_TYPE_LABELS[cleanClaim.claimType]} · ${WORK_HEALTH_STATUS_LABELS[cleanClaim.status]}`.slice(0, 80),
    category: 'altro',
    room: SYSTEM_ROOM_LAVORO,
    familyWarranty: false,
    purchaseDate: cleanDate,
    purchasePriceEur: totalCostEur,
    serialNumber: cleanClaim.practiceCode,
    specs: `Stato:${cleanClaim.status}|Rimb:${reimbursedEur.toFixed(2)}`.slice(0, 240),
    notes: cleanClaim.notes,
    manualExtractText: JSON.stringify(cleanClaim).slice(0, 12_000),
  };
}
