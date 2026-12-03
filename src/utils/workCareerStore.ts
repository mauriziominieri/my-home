import {
  HomeArticleRecord,
  WorkCareerProfile,
  WorkHolderId,
  WorkLockableProfileField,
  WorkPayslipEntry,
  WorkPayslipFixedElement,
  WorkPayslipLeaveBalance,
  WorkPayslipLineItem,
  WorkProfileFieldLock,
  WorkRalHistoryItem,
} from '../types/home';
import {
  formatCedolinoHolderLabel,
  ITALIAN_MONTHS,
  ITALIAN_MONTHS_SHORT,
  parsePayslipDocumentText,
} from './recurringDocuments';

export const SYSTEM_ROOM_LAVORO = '__lavoro__';
export const CURRENT_PAYSLIP_DEEP_VERSION = 2;

export function getWorkProfileDocId(holder: WorkHolderId): string {
  return `lavoro_profile_${holder}`;
}

export function buildWorkPayslipDocId(params: {
  holder: WorkHolderId;
  year: number;
  month: number;
  specialTag?: 'Tredicesima' | 'Quattordicesima' | null;
}): string {
  const m = String(Math.min(14, Math.max(1, Math.round(params.month)))).padStart(2, '0');
  const tag =
    params.specialTag === 'Tredicesima'
      ? '13'
      : params.specialTag === 'Quattordicesima'
        ? '14'
        : 'std';
  return `lavoro_pay_${params.holder}_${params.year}_${m}_${tag}`;
}

export function isWorkProfileArticle(article: HomeArticleRecord): boolean {
  return (
    article.room === SYSTEM_ROOM_LAVORO &&
    (article.id === 'lavoro_profile_maurizio' || article.id === 'lavoro_profile_roberta')
  );
}

export function isWorkPayslipArticle(article: HomeArticleRecord): boolean {
  return article.room === SYSTEM_ROOM_LAVORO && article.id.startsWith('lavoro_pay_');
}

export function defaultWorkCareerProfile(holder: WorkHolderId): WorkCareerProfile {
  const currentYear = new Date().getFullYear();
  if (holder === 'roberta') {
    return {
      holder: 'roberta',
      birthYear: 1995,
      gender: 'F',
      workStartYear: 2020,
      priorContributiveYears: 0,
      priorInpsMontanteEur: 0,
      contractType: 'indeterminato',
      ccnlName: 'Commercio / Terziario',
      companyName: '',
      currentLevel: '',
      mensilitaCount: 14,
      tfrDestination: 'azienda',
      fondoPensioneName: '',
      fondoPensioneBalanceEur: 0,
      fondoPensioneExtraPct: 0,
      expectedSalaryGrowthPct: 2.8,
      expectedPilGrowthPct: 1.6,
      expectedFundYieldPct: 4.5,
      targetRetirementAge: 67,
      ralHistory: [],
    };
  }
  return {
    holder: 'maurizio',
    birthYear: Math.min(1996, currentYear - 29),
    gender: 'M',
    workStartYear: 2019,
    priorContributiveYears: 0,
    priorInpsMontanteEur: 0,
    contractType: 'indeterminato',
    ccnlName: 'Metalmeccanico',
    companyName: '',
    currentLevel: '',
    mensilitaCount: 13,
    tfrDestination: 'azienda',
    fondoPensioneName: '',
    fondoPensioneBalanceEur: 0,
    fondoPensioneExtraPct: 0,
    expectedSalaryGrowthPct: 3.0,
    expectedPilGrowthPct: 1.6,
    expectedFundYieldPct: 4.5,
    targetRetirementAge: 67,
    ralHistory: [],
  };
}

function sanitizeFiniteNumber(
  raw: unknown,
  fallback: number,
  min = 0,
  max = 10_000_000
): number {
  const n = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n * 100) / 100));
}

function sanitizeOptionalMoney(raw: unknown): number | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;
  const n = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(n) || n < 0) return undefined;
  return Math.min(1_000_000, Math.round(n * 100) / 100);
}

export function articleToWorkProfile(
  article: HomeArticleRecord | undefined,
  holder: WorkHolderId
): WorkCareerProfile {
  const def = defaultWorkCareerProfile(holder);
  if (!article?.manualExtractText) return def;
  try {
    const parsed = JSON.parse(article.manualExtractText) as Partial<WorkCareerProfile>;
    const rawHistory = Array.isArray(parsed.ralHistory) ? parsed.ralHistory : [];
    const ralHistory: WorkRalHistoryItem[] = rawHistory
      .map((item): WorkRalHistoryItem | null => {
        if (!item || typeof item !== 'object') return null;
        const yr = Math.round(Number(item.year));
        const ralEur = sanitizeFiniteNumber(item.ralEur, 0, 0, 2_000_000);
        if (!Number.isFinite(yr) || yr < 1980 || yr > 2060 || ralEur <= 0) return null;
        return {
          year: yr,
          ralEur,
          netAnnualEur: sanitizeOptionalMoney(item.netAnnualEur),
          company: item.company ? String(item.company).trim().slice(0, 60) : undefined,
          level: item.level ? String(item.level).trim().slice(0, 40) : undefined,
          notes: item.notes ? String(item.notes).trim().slice(0, 120) : undefined,
        };
      })
      .filter((x): x is WorkRalHistoryItem => Boolean(x))
      .sort((a, b) => a.year - b.year);

    const mensilitaRaw = Number(parsed.mensilitaCount);
    const mensilitaCount: 12 | 13 | 14 =
      mensilitaRaw === 12 || mensilitaRaw === 14 ? mensilitaRaw : 13;

    const contractRaw = parsed.contractType;
    const contractType: WorkCareerProfile['contractType'] =
      contractRaw === 'determinato' ||
      contractRaw === 'pa' ||
      contractRaw === 'apprendistato' ||
      contractRaw === 'autonomo'
        ? contractRaw
        : 'indeterminato';

    const tfrRaw = parsed.tfrDestination;
    const tfrDestination: WorkCareerProfile['tfrDestination'] =
      tfrRaw === 'inps_tesoreria' || tfrRaw === 'fondo_pensione' ? tfrRaw : 'azienda';

    return {
      holder,
      birthYear: Math.round(sanitizeFiniteNumber(parsed.birthYear, def.birthYear, 1945, 2012)),
      gender: parsed.gender === 'F' ? 'F' : parsed.gender === 'M' ? 'M' : def.gender,
      workStartYear: Math.round(
        sanitizeFiniteNumber(parsed.workStartYear, def.workStartYear, 1965, 2045)
      ),
      priorContributiveYears: sanitizeFiniteNumber(
        parsed.priorContributiveYears,
        def.priorContributiveYears,
        0,
        45
      ),
      priorInpsMontanteEur: sanitizeFiniteNumber(
        parsed.priorInpsMontanteEur,
        def.priorInpsMontanteEur,
        0,
        5_000_000
      ),
      contractType,
      ccnlName:
        typeof parsed.ccnlName === 'string' ? parsed.ccnlName.trim().slice(0, 60) : def.ccnlName,
      companyName:
        typeof parsed.companyName === 'string'
          ? parsed.companyName.trim().slice(0, 60)
          : def.companyName,
      currentLevel:
        typeof parsed.currentLevel === 'string'
          ? parsed.currentLevel.trim().slice(0, 40)
          : def.currentLevel,
      mensilitaCount,
      tfrDestination,
      fondoPensioneName:
        typeof parsed.fondoPensioneName === 'string'
          ? parsed.fondoPensioneName.trim().slice(0, 60)
          : def.fondoPensioneName,
      fondoPensioneBalanceEur: sanitizeFiniteNumber(
        parsed.fondoPensioneBalanceEur,
        def.fondoPensioneBalanceEur,
        0,
        5_000_000
      ),
      fondoPensioneExtraPct: sanitizeFiniteNumber(
        parsed.fondoPensioneExtraPct,
        def.fondoPensioneExtraPct,
        0,
        25
      ),
      expectedSalaryGrowthPct: sanitizeFiniteNumber(
        parsed.expectedSalaryGrowthPct,
        def.expectedSalaryGrowthPct,
        -5,
        15
      ),
      expectedPilGrowthPct: sanitizeFiniteNumber(
        parsed.expectedPilGrowthPct,
        def.expectedPilGrowthPct,
        0,
        8
      ),
      expectedFundYieldPct: sanitizeFiniteNumber(
        parsed.expectedFundYieldPct,
        def.expectedFundYieldPct,
        0,
        15
      ),
      targetRetirementAge: Math.round(
        sanitizeFiniteNumber(parsed.targetRetirementAge, def.targetRetirementAge, 58, 72)
      ),
      ralHistory,
    };
  } catch {
    return def;
  }
}

export function workProfileToArticlePayload(
  profile: WorkCareerProfile
): Omit<HomeArticleRecord, 'id'> {
  const holderLabel = formatCedolinoHolderLabel(profile.holder) || 'Titolare';
  const sortedHistory = [...profile.ralHistory].sort((a, b) => a.year - b.year);
  const cleanProfile: WorkCareerProfile = {
    ...profile,
    ccnlName: profile.ccnlName?.trim().slice(0, 60) || undefined,
    companyName: profile.companyName?.trim().slice(0, 60) || undefined,
    currentLevel: profile.currentLevel?.trim().slice(0, 40) || undefined,
    fondoPensioneName: profile.fondoPensioneName?.trim().slice(0, 60) || undefined,
    ralHistory: sortedHistory.map((r) => ({
      year: Math.round(r.year),
      ralEur: Math.round(r.ralEur * 100) / 100,
      ...(typeof r.netAnnualEur === 'number' && Number.isFinite(r.netAnnualEur)
        ? { netAnnualEur: Math.round(r.netAnnualEur * 100) / 100 }
        : {}),
      ...(r.company?.trim() ? { company: r.company.trim().slice(0, 60) } : {}),
      ...(r.level?.trim() ? { level: r.level.trim().slice(0, 40) } : {}),
      ...(r.notes?.trim() ? { notes: r.notes.trim().slice(0, 120) } : {}),
    })),
  };

  const latestRal = sortedHistory[sortedHistory.length - 1]?.ralEur;

  return {
    name: `Profilo Lavoro · ${holderLabel}`.slice(0, 80),
    brand: (cleanProfile.companyName || cleanProfile.ccnlName || 'Carriera').slice(0, 60),
    model: (cleanProfile.ccnlName || cleanProfile.contractType || 'indeterminato').slice(0, 80),
    category: 'altro',
    room: SYSTEM_ROOM_LAVORO,
    familyWarranty: true,
    purchasePriceEur: typeof latestRal === 'number' ? latestRal : undefined,
    specs: `N:${cleanProfile.birthYear}|Start:${cleanProfile.workStartYear}|Mens:${cleanProfile.mensilitaCount}|Target:${cleanProfile.targetRetirementAge}`.slice(
      0,
      240
    ),
    notes: cleanProfile.currentLevel ? `Livello ${cleanProfile.currentLevel}`.slice(0, 240) : undefined,
    manualExtractText: JSON.stringify(cleanProfile).slice(0, 12_000),
  };
}

function sanitizeContractType(
  raw: unknown
): WorkCareerProfile['contractType'] | undefined {
  if (
    raw === 'indeterminato' ||
    raw === 'determinato' ||
    raw === 'pa' ||
    raw === 'apprendistato' ||
    raw === 'autonomo'
  ) {
    return raw;
  }
  return undefined;
}

function sanitizeTfrDest(
  raw: unknown
): WorkCareerProfile['tfrDestination'] | undefined {
  if (raw === 'azienda' || raw === 'inps_tesoreria' || raw === 'fondo_pensione') {
    return raw;
  }
  return undefined;
}

function sanitizeFixedElements(raw: unknown): WorkPayslipFixedElement[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: WorkPayslipFixedElement[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const label = String((item as WorkPayslipFixedElement).label || '').trim().slice(0, 50);
    const amountEur = sanitizeOptionalMoney((item as WorkPayslipFixedElement).amountEur);
    if (label && typeof amountEur === 'number' && amountEur > 0) {
      out.push({ label, amountEur });
    }
    if (out.length >= 16) break;
  }
  return out.length > 0 ? out : undefined;
}

function sanitizeLineItems(raw: unknown): WorkPayslipLineItem[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: WorkPayslipLineItem[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const li = item as WorkPayslipLineItem;
    const description = String(li.description || '').trim().slice(0, 72);
    if (!description) continue;
    const competenzeEur = sanitizeOptionalMoney(li.competenzeEur);
    const trattenuteEur = sanitizeOptionalMoney(li.trattenuteEur);
    if (competenzeEur === undefined && trattenuteEur === undefined) continue;
    const code = li.code ? String(li.code).trim().slice(0, 14) : undefined;
    const quantityOrBase = li.quantityOrBase
      ? String(li.quantityOrBase).trim().slice(0, 26)
      : undefined;
    out.push({
      ...(code ? { code } : {}),
      description,
      ...(quantityOrBase ? { quantityOrBase } : {}),
      ...(competenzeEur !== undefined ? { competenzeEur } : {}),
      ...(trattenuteEur !== undefined ? { trattenuteEur } : {}),
    });
    if (out.length >= 85) break;
  }
  return out.length > 0 ? out : undefined;
}

function sanitizeLeaveBalances(raw: unknown): WorkPayslipLeaveBalance | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const lb = raw as WorkPayslipLeaveBalance;
  const cleanNum = (v: unknown) => {
    if (v === undefined || v === null || v === '') return undefined;
    const n = Number(v);
    return Number.isFinite(n) && n >= -500 && n <= 5000
      ? Math.round(n * 100) / 100
      : undefined;
  };
  const out: WorkPayslipLeaveBalance = {
    ...(cleanNum(lb.feriePrev) !== undefined ? { feriePrev: cleanNum(lb.feriePrev) } : {}),
    ...(cleanNum(lb.ferieMaturate) !== undefined
      ? { ferieMaturate: cleanNum(lb.ferieMaturate) }
      : {}),
    ...(cleanNum(lb.ferieGodute) !== undefined ? { ferieGodute: cleanNum(lb.ferieGodute) } : {}),
    ...(cleanNum(lb.ferieResiduo) !== undefined
      ? { ferieResiduo: cleanNum(lb.ferieResiduo) }
      : {}),
    ...(cleanNum(lb.rolPrev) !== undefined ? { rolPrev: cleanNum(lb.rolPrev) } : {}),
    ...(cleanNum(lb.rolMaturate) !== undefined ? { rolMaturate: cleanNum(lb.rolMaturate) } : {}),
    ...(cleanNum(lb.rolGodute) !== undefined ? { rolGodute: cleanNum(lb.rolGodute) } : {}),
    ...(cleanNum(lb.rolResiduo) !== undefined ? { rolResiduo: cleanNum(lb.rolResiduo) } : {}),
    ...(cleanNum(lb.exFestResiduo) !== undefined
      ? { exFestResiduo: cleanNum(lb.exFestResiduo) }
      : {}),
    ...(lb.unit === 'ore' || lb.unit === 'giorni' ? { unit: lb.unit } : {}),
  };
  return Object.keys(out).length > 0 ? out : undefined;
}

export function articleToWorkPayslip(article: HomeArticleRecord): WorkPayslipEntry | null {
  if (!isWorkPayslipArticle(article)) return null;
  if (article.manualExtractText) {
    try {
      const p = JSON.parse(article.manualExtractText) as Partial<WorkPayslipEntry>;
      const holder: WorkHolderId = p.holder === 'roberta' ? 'roberta' : 'maurizio';
      const year = Math.round(sanitizeFiniteNumber(p.year, new Date().getFullYear(), 1990, 2060));
      const month = Math.round(sanitizeFiniteNumber(p.month, 1, 1, 14));
      const mensRaw = Number(p.mensilitaDetected);
      const mensilitaDetected: 12 | 13 | 14 | undefined =
        mensRaw === 12 || mensRaw === 13 || mensRaw === 14 ? mensRaw : undefined;
      return {
        id: article.id,
        holder,
        year,
        month,
        specialTag:
          p.specialTag === 'Tredicesima' || p.specialTag === 'Quattordicesima'
            ? p.specialTag
            : null,
        sourceDocId: p.sourceDocId ? String(p.sourceDocId).slice(0, 80) : undefined,
        deepVersion: typeof p.deepVersion === 'number' ? p.deepVersion : undefined,
        netPayEur: sanitizeFiniteNumber(p.netPayEur, article.purchasePriceEur ?? 0, 0, 500_000),
        grossPayEur: sanitizeOptionalMoney(p.grossPayEur),
        totalDeductionsEur: sanitizeOptionalMoney(p.totalDeductionsEur),
        taxableInpsEur: sanitizeOptionalMoney(p.taxableInpsEur),
        taxableIrpefEur: sanitizeOptionalMoney(p.taxableIrpefEur),
        irpefPaidEur: sanitizeOptionalMoney(p.irpefPaidEur),
        irpefGrossEur: sanitizeOptionalMoney(p.irpefGrossEur),
        irpefDeductionsEur: sanitizeOptionalMoney(p.irpefDeductionsEur),
        regionalSurtaxEur: sanitizeOptionalMoney(p.regionalSurtaxEur),
        municipalSurtaxEur: sanitizeOptionalMoney(p.municipalSurtaxEur),
        inpsWorkerEur: sanitizeOptionalMoney(p.inpsWorkerEur),
        tfrMonthEur: sanitizeOptionalMoney(p.tfrMonthEur),
        tfrFundTotalEur: sanitizeOptionalMoney(p.tfrFundTotalEur),
        overtimeEur: sanitizeOptionalMoney(p.overtimeEur),
        ytdGrossEur: sanitizeOptionalMoney(p.ytdGrossEur),
        ytdInpsEur: sanitizeOptionalMoney(p.ytdInpsEur),
        ytdIrpefEur: sanitizeOptionalMoney(p.ytdIrpefEur),
        company: p.company ? String(p.company).trim().slice(0, 60) : undefined,
        contractType: sanitizeContractType(p.contractType),
        ccnlName: p.ccnlName ? String(p.ccnlName).trim().slice(0, 60) : undefined,
        level: p.level ? String(p.level).trim().slice(0, 40) : undefined,
        hireDate: p.hireDate ? String(p.hireDate).trim().slice(0, 16) : undefined,
        hireYear:
          typeof p.hireYear === 'number' && p.hireYear >= 1965 && p.hireYear <= 2045
            ? Math.round(p.hireYear)
            : undefined,
        partTimePct:
          typeof p.partTimePct === 'number' && p.partTimePct > 0 && p.partTimePct <= 100
            ? Math.round(p.partTimePct * 100) / 100
            : undefined,
        workedDays: sanitizeOptionalMoney(p.workedDays),
        workedHours: sanitizeOptionalMoney(p.workedHours),
        tfrDestinationDetected: sanitizeTfrDest(p.tfrDestinationDetected),
        fondoPensioneName: p.fondoPensioneName
          ? String(p.fondoPensioneName).trim().slice(0, 60)
          : undefined,
        mensilitaDetected,
        paymentDate: p.paymentDate ? String(p.paymentDate).trim().slice(0, 16) : undefined,
        ibanMasked: p.ibanMasked ? String(p.ibanMasked).trim().slice(0, 36) : undefined,
        fixedElements: sanitizeFixedElements(p.fixedElements),
        lineItems: sanitizeLineItems(p.lineItems),
        leaveBalances: sanitizeLeaveBalances(p.leaveBalances),
        notes: p.notes ? String(p.notes).trim().slice(0, 240) : article.notes,
        parsedFromPdf: Boolean(p.parsedFromPdf),
        updatedAtMs: typeof p.updatedAtMs === 'number' ? p.updatedAtMs : undefined,
      };
    } catch {
      // fall through to legacy fields
    }
  }

  const holder: WorkHolderId = article.id.includes('_roberta_') ? 'roberta' : 'maurizio';
  const pdMatch = (article.purchaseDate || '').match(/^(\d{2})\/(\d{4})$/);
  return {
    id: article.id,
    holder,
    year: pdMatch ? Number(pdMatch[2]) : new Date().getFullYear(),
    month: pdMatch ? Number(pdMatch[1]) : 1,
    specialTag: null,
    sourceDocId: article.serialNumber || undefined,
    netPayEur: article.purchasePriceEur ?? 0,
    company: article.brand !== 'Datore di Lavoro' ? article.brand : undefined,
    notes: article.notes,
    parsedFromPdf: Boolean(article.familyWarranty),
  };
}

function serializeWorkPayslipPayloadJson(raw: Omit<WorkPayslipEntry, 'id'>): string {
  // Strip undefined properties so JSON stays super compact
  const compact: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (v !== undefined) compact[k] = v;
  }
  let json = JSON.stringify(compact);
  if (json.length <= 11_700) return json;

  // Progressively trim lineItems cleanly so we NEVER break valid JSON below Firestore 12,000 char rule
  const items = Array.isArray(raw.lineItems) ? [...raw.lineItems] : [];
  while (items.length > 0 && json.length > 11_700) {
    items.pop();
    if (items.length > 0) {
      compact.lineItems = items;
    } else {
      delete compact.lineItems;
    }
    json = JSON.stringify(compact);
  }
  if (json.length <= 11_700) return json;

  delete compact.fixedElements;
  json = JSON.stringify(compact);
  return json.length <= 11_900 ? json : json.slice(0, 11_900);
}

export function workPayslipToArticlePayload(
  entry: Omit<WorkPayslipEntry, 'id'>
): Omit<HomeArticleRecord, 'id'> {
  const holderLabel = formatCedolinoHolderLabel(entry.holder) || 'Titolare';
  const month = Math.min(14, Math.max(1, Math.round(entry.month)));
  const year = Math.min(2060, Math.max(1990, Math.round(entry.year)));
  const monthLabel =
    month <= 12
      ? ITALIAN_MONTHS[month - 1]
      : month === 13
        ? 'Tredicesima'
        : 'Quattordicesima';
  const netPayEur = sanitizeFiniteNumber(entry.netPayEur, 0, 0, 500_000);
  const grossPayEur = sanitizeOptionalMoney(entry.grossPayEur);
  const totalDeductionsEur = sanitizeOptionalMoney(entry.totalDeductionsEur);
  const taxableInpsEur = sanitizeOptionalMoney(entry.taxableInpsEur);
  const taxableIrpefEur = sanitizeOptionalMoney(entry.taxableIrpefEur);
  const irpefPaidEur = sanitizeOptionalMoney(entry.irpefPaidEur);
  const irpefGrossEur = sanitizeOptionalMoney(entry.irpefGrossEur);
  const irpefDeductionsEur = sanitizeOptionalMoney(entry.irpefDeductionsEur);
  const regionalSurtaxEur = sanitizeOptionalMoney(entry.regionalSurtaxEur);
  const municipalSurtaxEur = sanitizeOptionalMoney(entry.municipalSurtaxEur);
  const inpsWorkerEur = sanitizeOptionalMoney(entry.inpsWorkerEur);
  const tfrMonthEur = sanitizeOptionalMoney(entry.tfrMonthEur);
  const tfrFundTotalEur = sanitizeOptionalMoney(entry.tfrFundTotalEur);
  const overtimeEur = sanitizeOptionalMoney(entry.overtimeEur);
  const ytdGrossEur = sanitizeOptionalMoney(entry.ytdGrossEur);
  const ytdInpsEur = sanitizeOptionalMoney(entry.ytdInpsEur);
  const ytdIrpefEur = sanitizeOptionalMoney(entry.ytdIrpefEur);

  const cleanJson: Omit<WorkPayslipEntry, 'id'> = {
    holder: entry.holder,
    year,
    month,
    specialTag: entry.specialTag || null,
    sourceDocId: entry.sourceDocId?.trim().slice(0, 80) || undefined,
    deepVersion:
      typeof entry.deepVersion === 'number'
        ? entry.deepVersion
        : entry.parsedFromPdf
          ? CURRENT_PAYSLIP_DEEP_VERSION
          : undefined,
    netPayEur,
    grossPayEur,
    totalDeductionsEur,
    taxableInpsEur,
    taxableIrpefEur,
    irpefPaidEur,
    irpefGrossEur,
    irpefDeductionsEur,
    regionalSurtaxEur,
    municipalSurtaxEur,
    inpsWorkerEur,
    tfrMonthEur,
    tfrFundTotalEur,
    overtimeEur,
    ytdGrossEur,
    ytdInpsEur,
    ytdIrpefEur,
    company: entry.company?.trim().slice(0, 60) || undefined,
    contractType: sanitizeContractType(entry.contractType),
    ccnlName: entry.ccnlName?.trim().slice(0, 60) || undefined,
    level: entry.level?.trim().slice(0, 40) || undefined,
    hireDate: entry.hireDate?.trim().slice(0, 16) || undefined,
    hireYear:
      typeof entry.hireYear === 'number' && entry.hireYear >= 1965 && entry.hireYear <= 2045
        ? Math.round(entry.hireYear)
        : undefined,
    partTimePct:
      typeof entry.partTimePct === 'number' && entry.partTimePct > 0 && entry.partTimePct <= 100
        ? Math.round(entry.partTimePct * 100) / 100
        : undefined,
    workedDays: sanitizeOptionalMoney(entry.workedDays),
    workedHours: sanitizeOptionalMoney(entry.workedHours),
    tfrDestinationDetected: sanitizeTfrDest(entry.tfrDestinationDetected),
    fondoPensioneName: entry.fondoPensioneName?.trim().slice(0, 60) || undefined,
    mensilitaDetected: entry.mensilitaDetected,
    paymentDate: entry.paymentDate?.trim().slice(0, 16) || undefined,
    ibanMasked: entry.ibanMasked?.trim().slice(0, 36) || undefined,
    fixedElements: sanitizeFixedElements(entry.fixedElements),
    lineItems: sanitizeLineItems(entry.lineItems),
    leaveBalances: sanitizeLeaveBalances(entry.leaveBalances),
    notes: entry.notes?.trim().slice(0, 240) || undefined,
    parsedFromPdf: Boolean(entry.parsedFromPdf),
    updatedAtMs: entry.updatedAtMs || Date.now(),
  };

  const titleBase =
    entry.specialTag && month === 12
      ? `Cedolino ${entry.specialTag} ${year}`
      : `Cedolino ${monthLabel} ${year}${entry.specialTag ? ` (${entry.specialTag})` : ''}`;

  return {
    name: `${titleBase} · ${holderLabel}`.slice(0, 80),
    brand: (cleanJson.company || 'Datore di Lavoro').slice(0, 60),
    model: (cleanJson.specialTag || 'Mensile').slice(0, 80),
    category: 'altro',
    room: SYSTEM_ROOM_LAVORO,
    familyWarranty: Boolean(cleanJson.parsedFromPdf),
    purchaseDate: `${String(month).padStart(2, '0')}/${year}`,
    purchasePriceEur: netPayEur,
    serialNumber: cleanJson.sourceDocId || undefined,
    specs: `L:${(grossPayEur ?? 0).toFixed(0)}|N:${netPayEur.toFixed(0)}|INPS:${(inpsWorkerEur ?? 0).toFixed(0)}|IRPEF:${(irpefPaidEur ?? 0).toFixed(0)}`.slice(
      0,
      240
    ),
    notes: cleanJson.notes,
    manualExtractText: serializeWorkPayslipPayloadJson(cleanJson),
  };
}

// ---------------------------------------------------------------------------
// 0-AI Local Deep Italian Payslip Financial & Line-Item Extractor
// ---------------------------------------------------------------------------

export interface ExtractedPayslipFinancials {
  holder: WorkHolderId | null;
  year: number | null;
  month: number | null;
  specialTag: 'Tredicesima' | 'Quattordicesima' | null;
  company: string;
  netPayEur?: number;
  grossPayEur?: number;
  totalDeductionsEur?: number;
  taxableInpsEur?: number;
  taxableIrpefEur?: number;
  irpefPaidEur?: number;
  irpefGrossEur?: number;
  irpefDeductionsEur?: number;
  regionalSurtaxEur?: number;
  municipalSurtaxEur?: number;
  inpsWorkerEur?: number;
  tfrMonthEur?: number;
  tfrFundTotalEur?: number;
  overtimeEur?: number;
  ytdGrossEur?: number;
  ytdInpsEur?: number;
  ytdIrpefEur?: number;
  contractType?: WorkCareerProfile['contractType'];
  ccnlName?: string;
  level?: string;
  hireDate?: string;
  hireYear?: number;
  partTimePct?: number;
  workedDays?: number;
  workedHours?: number;
  tfrDestinationDetected?: WorkCareerProfile['tfrDestination'];
  fondoPensioneName?: string;
  mensilitaDetected?: 12 | 13 | 14;
  paymentDate?: string;
  ibanMasked?: string;
  fixedElements: WorkPayslipFixedElement[];
  lineItems: WorkPayslipLineItem[];
  leaveBalances?: WorkPayslipLeaveBalance;
  confidenceScore: number; // 0..100
}

export function parseItalianEuroNumber(raw: string): number | null {
  const cleaned = raw
    .replace(/[€\s]/g, '')
    .replace(/^\((.+)\)$/, '$1')
    .replace(/^[+\-]/, '')
    .trim();
  if (!cleaned) return null;

  // Italian format: 2.345,67 or 345,67
  if (/^\d{1,3}(?:\.\d{3})*,\d{2}$/.test(cleaned) || /^\d+,\d{1,2}$/.test(cleaned)) {
    const val = Number(cleaned.replace(/\./g, '').replace(',', '.'));
    return Number.isFinite(val) ? Math.round(val * 100) / 100 : null;
  }

  // US/dot format: 2,345.67 or 2345.67
  if (/^\d{1,3}(?:,\d{3})*\.\d{2}$/.test(cleaned) || /^\d+\.\d{2}$/.test(cleaned)) {
    const val = Number(cleaned.replace(/,/g, ''));
    return Number.isFinite(val) ? Math.round(val * 100) / 100 : null;
  }

  return null;
}

function extractMoneyCandidatesFromLine(line: string): number[] {
  const matches = line.match(/\b\d{1,3}(?:[.\s]\d{3})*,\d{2}\b|\b\d{1,6}\.\d{2}\b/g) || [];
  const nums: number[] = [];
  for (const token of matches) {
    const val = parseItalianEuroNumber(token);
    if (val !== null && val > 0 && val < 500_000) {
      nums.push(val);
    }
  }
  return nums;
}

function extractAllDecNumbersFromLine(line: string): number[] {
  const matches = line.match(/-?\b\d{1,4}(?:\.\d{3})*(?:,\d{1,4})\b|-?\b\d{1,5}\.\d{1,4}\b|-?\b\d{1,4}\b/g) || [];
  const out: number[] = [];
  for (const tok of matches) {
    if (tok.includes(',') || tok.includes('.')) {
      const cleaned = tok.includes(',')
        ? tok.replace(/\./g, '').replace(',', '.')
        : tok;
      const n = Number(cleaned);
      if (Number.isFinite(n)) out.push(Math.round(n * 100) / 100);
    } else {
      const n = Number(tok);
      if (Number.isFinite(n)) out.push(n);
    }
  }
  return out;
}

function pickBestMonthlyValue(
  lines: string[],
  includePatterns: RegExp[],
  excludePatterns: RegExp[],
  options: { minEur: number; maxEur: number; preferSmallerMultiple?: boolean; preferLarger?: boolean }
): number | undefined {
  const candidates: { score: number; value: number }[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const norm = line
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();

    if (excludePatterns.some((re) => re.test(norm))) continue;

    let matchedScore = 0;
    for (let pIdx = 0; pIdx < includePatterns.length; pIdx++) {
      if (includePatterns[pIdx].test(norm)) {
        matchedScore = Math.max(matchedScore, includePatterns.length - pIdx);
      }
    }
    if (matchedScore === 0) continue;

    // Look on same line first, fallback to next line if same line has no money token
    let nums = extractMoneyCandidatesFromLine(line).filter(
      (v) => v >= options.minEur && v <= options.maxEur
    );
    if (nums.length === 0 && i + 1 < lines.length) {
      const nextNums = extractMoneyCandidatesFromLine(lines[i + 1]).filter(
        (v) => v >= options.minEur && v <= options.maxEur
      );
      if (nextNums.length > 0) nums = nextNums;
    }
    if (nums.length === 0) continue;

    let picked = nums[nums.length - 1];
    if (nums.length >= 2) {
      const sorted = [...nums].sort((a, b) => a - b);
      if (options.preferLarger) {
        picked = sorted[sorted.length - 1];
      } else if (options.preferSmallerMultiple || sorted[sorted.length - 1] > sorted[0] * 2.2) {
        picked = sorted[0];
      }
    }
    candidates.push({ score: matchedScore, value: picked });
  }

  if (candidates.length === 0) return undefined;
  candidates.sort((a, b) => b.score - a.score);
  return candidates[0].value;
}

function detectContractTypeFromLines(normAll: string): WorkCareerProfile['contractType'] | undefined {
  if (/\btempo\s*determinat[oa]\b|\bcontratto\s*(?:a\s*)?termine\b|\bscad\.?\s*contratto\b/.test(normAll)) {
    return 'determinato';
  }
  if (/\bapprendistat[oa]\b/.test(normAll)) {
    return 'apprendistato';
  }
  if (/\btempo\s*indeterminat[oa]\b|\bcontratto\s*indeterminat[oa]\b|\bindeterminat[oa]\b/.test(normAll)) {
    return 'indeterminato';
  }
  if (/\bnoipa\b|\bpubblica\s*amministrazione\b|\bcomparto\s*funzioni\b|\bministero\s*dell/.test(normAll)) {
    return 'pa';
  }
  return undefined;
}

function detectCcnlFromText(rawCombined: string, normAll: string): string | undefined {
  const explicitMatch = rawCombined.match(
    /(?:C\.?\s*C\.?\s*N\.?\s*L\.?|Contratto\s+Collettivo)\s*[:\-]?\s*([A-ZÀ-Üa-zà-ü0-9'\/&\-\s]{4,48})/i
  );
  if (explicitMatch) {
    const clean = explicitMatch[1]
      .split(/\s{2,}|\b(?:livell|qualif|matric|data|assunz|indet|determ)\b/i)[0]
      .replace(/[-:.,;\s]+$/, '')
      .trim();
    if (clean.length >= 4 && !/^\d+$/.test(clean)) {
      return clean.slice(0, 50);
    }
  }
  const known: [RegExp, string][] = [
    [/\bmetalmeccanic[oa]?\b|\bfedermeccanica\b|\bunionmeccanica\b/, 'Metalmeccanico'],
    [/\bcommercio\b|\bterziario\b|\bconfcommercio\b/, 'Commercio / Terziario'],
    [/\bcredito\b|\babi\b|\bbancari[oa]\b/, 'Credito / Bancario'],
    [/\btrasporti\b|\blogistica\b|\bautotrasporto\b/, 'Logistica & Trasporti'],
    [/\bchimic[oa]\b|\bfarmaceutic[oa]\b/, 'Chimico-Farmaceutico'],
    [/\balimentar[ei]\b/, 'Alimentare'],
    [/\btelecomunicazioni\b|\btlc\b/, 'Telecomunicazioni'],
    [/\bturismo\b|\bpubblici\s*esercizi\b/, 'Turismo & Pubblici Esercizi'],
    [/\bedilizia\b|\bedil[ei]\b/, 'Edilizia'],
    [/\bstudi\s*professionali\b/, 'Studi Professionali'],
    [/\bsanit[aà]\b|\bcomparto\s*sanita\b/, 'Sanità'],
    [/\bfunzioni\s*centrali\b|\benti\s*locali\b|\bistruzione\b/, 'Pubblica Amministrazione'],
  ];
  for (const [rx, name] of known) {
    if (rx.test(normAll)) return name;
  }
  return undefined;
}

function detectLevelFromText(rawCombined: string): string | undefined {
  const m = rawCombined.match(
    /(?:Livello|Liv\.?|Inquadramento)\s*[:\-]?\s*([A-Z0-9]{1,3}(?:°|\s*S|\s*Liv\.?)?(?:\s*[A-Za-zÀ-ü]{0,14})?)/i
  );
  if (m) {
    const val = m[1]
      .split(/\s+(?:Qualifica|Mansione|Assunz|Data|Paga|Ore|Part)/i)[0]
      .trim();
    if (val && val.length <= 24 && !/^(?:di|del|dal|il|la|in|su)$/i.test(val)) {
      return val;
    }
  }
  const qualM = rawCombined.match(
    /\bQualifica\s*[:\-]?\s*(Quadro|Dirigente|Impiegat[oa](?:\s*[A-Z0-9°]{1,4})?|Operai[oa](?:\s*[A-Z0-9°]{1,4})?)/i
  );
  if (qualM) return qualM[1].trim().slice(0, 32);
  return undefined;
}

function detectHireDateFromText(rawCombined: string): { hireDate?: string; hireYear?: number } {
  const m = rawCombined.match(
    /(?:Data\s*(?:di\s*)?assunzione|Assunt[oa]\s*il|Data\s*inizio\s*rapporto)\s*[:\-]?\s*(\d{1,2})[\/\-.](\d{1,2})[\/\-.]((?:19|20)\d{2}|\d{2})/i
  );
  if (!m) return {};
  const dd = m[1].padStart(2, '0');
  const mm = m[2].padStart(2, '0');
  const yrNum = m[3].length === 2 ? (Number(m[3]) >= 70 ? 1900 + Number(m[3]) : 2000 + Number(m[3])) : Number(m[3]);
  if (yrNum < 1965 || yrNum > new Date().getFullYear() + 1) return {};
  return {
    hireDate: `${dd}/${mm}/${yrNum}`,
    hireYear: yrNum,
  };
}

function detectTfrDestinationAndFund(normAll: string, rawCombined: string): {
  tfrDestinationDetected?: WorkCareerProfile['tfrDestination'];
  fondoPensioneName?: string;
} {
  const knownFunds: [RegExp, string][] = [
    [/\bcometa\b/, 'Fondo Cometa'],
    [/\bfon\.?te\b|\bfondo\s*fonte\b/, 'Fon.Te.'],
    [/\bfonchim\b/, 'Fonchim'],
    [/\bprevedi\b/, 'Prevedi'],
    [/\blaborfonds\b/, 'Laborfonds'],
    [/\bprevindai\b/, 'Previndai'],
    [/\bpriamo\b/, 'Priamo'],
    [/\bfopen\b/, 'Fopen'],
    [/\bperseo\s*sirio\b/, 'Perseo Sirio'],
    [/\bbyblos\b/, 'Byblos'],
    [/\balifond\b/, 'Alifond'],
    [/\barco\b/, 'Fondo Arco'],
    [/\bprevaer\b/, 'Prevaer'],
    [/\bsolidariet[aà]\s*veneto\b/, 'Solidarietà Veneto'],
  ];
  for (const [rx, label] of knownFunds) {
    if (rx.test(normAll)) {
      return { tfrDestinationDetected: 'fondo_pensione', fondoPensioneName: label };
    }
  }
  const genericFund = rawCombined.match(
    /(?:Fondo\s+Pensione|Previdenza\s+Complementare|Dest\.?\s*TFR)\s*[:\-]?\s*([A-Za-zÀ-ü0-9.\s&'\-]{3,36})/i
  );
  if (genericFund) {
    const val = genericFund[1].trim();
    if (/tesoreria|inps/i.test(val)) return { tfrDestinationDetected: 'inps_tesoreria' };
    if (/azienda/i.test(val)) return { tfrDestinationDetected: 'azienda' };
    if (val.length >= 3 && !/est|metasalute|sanitari/i.test(val)) {
      return { tfrDestinationDetected: 'fondo_pensione', fondoPensioneName: val.slice(0, 48) };
    }
  }
  if (/\btesoreria\s+inps\b|\bfondo\s+tesoreria\b/.test(normAll)) {
    return { tfrDestinationDetected: 'inps_tesoreria' };
  }
  if (/\btfr\s*(?:in\s*)?azienda\b|\baccantonamento\s*tfr\b/.test(normAll)) {
    return { tfrDestinationDetected: 'azienda' };
  }
  return {};
}

function extractFixedElementsFromLines(lines: string[]): WorkPayslipFixedElement[] {
  const defs: [RegExp, string][] = [
    [/\bpaga\s*base\b|\bminimo\s*tabellare\b|\bminimo\s*contrattuale\b/, 'Paga Base / Minimo'],
    [/\bcontingenza\b/, 'Indennità di Contingenza'],
    [/\bsuperminimo\s*assorbibile\b/, 'Superminimo Assorbibile'],
    [/\bsuperminimo\s*non\s*assorbibile\b/, 'Superminimo Non Assorbibile'],
    [/\bsuperminimo\b/, 'Superminimo'],
    [/\bscatt[oi]\s*(?:di\s*)?anzianit/, 'Scatti di Anzianità'],
    [/\be\.?\s*d\.?\s*r\.?\b|\belemento\s*distinto/, 'E.D.R.'],
    [/\bterzo\s*elemento\b/, 'Terzo Elemento'],
    [/\bindennit[aà]\s*(?:di\s*)?(?:funzione|ruolo|cassa|mensa|trasferta)/, 'Indennità Fissa'],
  ];
  const seen = new Set<string>();
  const out: WorkPayslipFixedElement[] = [];

  for (const line of lines) {
    const norm = line
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    if (/totale|progressiv|annu[oa]|residu/.test(norm)) continue;
    for (const [rx, label] of defs) {
      if (seen.has(label)) continue;
      if (!rx.test(norm)) continue;
      const nums = extractMoneyCandidatesFromLine(line).filter((v) => v >= 1 && v <= 25_000);
      if (nums.length > 0) {
        // In fixed header blocks, last money number or first reasonable monthly element
        const val = nums[0];
        seen.add(label);
        out.push({ label, amountEur: val });
      }
    }
  }
  return out;
}

function extractLeaveCountersFromLines(lines: string[]): WorkPayslipLeaveBalance | undefined {
  const lb: WorkPayslipLeaveBalance = {};
  const assignFourCols = (
    prefix: 'ferie' | 'rol',
    nums: number[],
    normLine: string
  ) => {
    if (nums.length === 0) return;
    if (/ore\b|\bh\.?\b/.test(normLine) && !lb.unit) lb.unit = 'ore';
    if (/giorn[oi]\b|\bgg\.?\b/.test(normLine) && !lb.unit) lb.unit = 'giorni';
    if (nums.length >= 4) {
      const [prev, mat, god, res] = nums.slice(-4);
      lb[`${prefix}Prev`] = prev;
      lb[`${prefix}Maturate`] = mat;
      lb[`${prefix}Godute`] = god;
      lb[`${prefix}Residuo`] = res;
    } else if (nums.length === 3) {
      const [mat, god, res] = nums;
      lb[`${prefix}Maturate`] = mat;
      lb[`${prefix}Godute`] = god;
      lb[`${prefix}Residuo`] = res;
    } else {
      lb[`${prefix}Residuo`] = nums[nums.length - 1];
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const norm = line
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    // Skip body wage rows like "1020 Ferie godute 120,00" when looking for the footer counter unless it clearly says residuo/maturate
    const isFooterCounterContext =
      /residu|maturat|a\.?p\.?|anno\s*prec|saldo|spettant/.test(norm) ||
      extractAllDecNumbersFromLine(line).length >= 2;
    if (!isFooterCounterContext) continue;

    let nums = extractAllDecNumbersFromLine(line).filter((n) => n >= -200 && n <= 3000);
    if (nums.length === 0 && i + 1 < lines.length) {
      nums = extractAllDecNumbersFromLine(lines[i + 1]).filter((n) => n >= -200 && n <= 3000);
    }
    if (nums.length === 0) continue;

    if (/\bferie\b/.test(norm) && lb.ferieResiduo === undefined) {
      assignFourCols('ferie', nums, norm);
    } else if (/\br\.?\s*o\.?\s*l\.?\b|\briduzione\s*orario\b/.test(norm) && lb.rolResiduo === undefined) {
      assignFourCols('rol', nums, norm);
    } else if (/\bex[\s\-]*festivit[aà]\b/.test(norm) && lb.exFestResiduo === undefined) {
      lb.exFestResiduo = nums[nums.length - 1];
    }
  }

  return Object.keys(lb).length > 0 ? lb : undefined;
}

function extractBodyLineItemsFromLines(lines: string[]): WorkPayslipLineItem[] {
  const items: WorkPayslipLineItem[] = [];
  const seenKey = new Set<string>();

  const headerFooterNoiseRx =
    /\b(?:codice\s*fiscale|partita\s*iva|p\.?\s*iva|iban|abicab|via\s+|viale\s+|piazza\s+|pagina\s+\d|totale\s*competenze|totale\s*trattenute|netto\s*(?:a\s*pagare|in\s*busta|del\s*mese|cedolino)|imponibile\s*(?:inps|irpef|previdenzial|tfr|fiscale)|progressiv|anno\s*precedente|ferie\s+a\.?p\.?|rol\s+a\.?p\.?|fondo\s*tfr|data\s*assunzione|data\s*nascita|pos\.?\s*inps|inail|sede\s*lavoro|ccnl|matricola|periodo\s*di\s*paga|stampa\s*del|libro\s*unico)\b/;

  const deductionRx =
    /\b(?:trattenut|ritenut|contribut[oi]|inps|ivs|fpld|irpef|addizional|sindacal|fondo\s*est|metasalute|fondo\s*cometa|fonte|cassa|mensa|acconto|pignorament|cessione|prestito|assegno\s*nucleo\s*tratt|solidariet|conguaglio\s*(?:debito|irpef)|imposta\s*sostitutiva)\b/;

  const competenceRx =
    /\b(?:retribuz|ordinari|straordinar|ferie|permess|rol|ex\s*fest|festivit|malattia|infortun|maternit|conged|premio|bonus|una\s*tantum|tredicesim|quattordicesim|indennit|maggioraz|rimborso|trasfert|buon[oi]\s*past|welfare|paga\s*base|contingenza|superminimo|scatt|arretrat|lavoro\s*notturn|festiv)\b/;

  for (const rawLine of lines) {
    if (rawLine.length < 8 || rawLine.length > 160) continue;
    const norm = rawLine
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();

    if (headerFooterNoiseRx.test(norm)) continue;

    // Must contain at least one word of 3+ letters AND a money token
    if (!/[a-z]{3,}/.test(norm)) continue;

    const moneyTokens = Array.from(
      rawLine.matchAll(/(-?\d{1,3}(?:\.\d{3})*,\d{2}|-?\d{1,6}\.\d{2})/g)
    );
    if (moneyTokens.length === 0) continue;

    const firstMoneyIdx = moneyTokens[0].index ?? rawLine.length;
    let leftText = rawLine.slice(0, firstMoneyIdx).trim();
    if (!leftText || leftText.length < 3) continue;

    // Optional leading code (e.g. "0010", "Z0010", "100", "A12")
    let code: string | undefined;
    const codeMatch = leftText.match(/^([A-Z]?\d{2,5}|[A-Z]{1,3}\d{2,4})\s+(.+)$/);
    if (codeMatch) {
      code = codeMatch[1];
      leftText = codeMatch[2].trim();
    }

    // Separate quantity/base info if leftText ends with numeric units/hours like "168,00 ORE" or "22,00 GG"
    let quantityOrBase: string | undefined;
    const qtyMatch = leftText.match(
      /^(.+?)\s+((?:\d{1,4}(?:[.,]\d{1,3})?)\s*(?:ore|gg|giorni|h|%|x)?(?:\s*\d{1,4}[.,]\d{2,4})?)$/i
    );
    if (qtyMatch && qtyMatch[1].trim().length >= 3) {
      leftText = qtyMatch[1].trim();
      quantityOrBase = qtyMatch[2].trim();
    }

    const description = leftText.replace(/[:\-|]+$/, '').trim().slice(0, 72);
    if (!description || !/[a-zA-Z]{3,}/.test(description)) continue;
    // Filter address/date/fiscal-code fragments
    if (/^\d{2}\/\d{2}\/\d{2,4}$/.test(description)) continue;

    // Parse money amounts on the row
    const parsedAmounts = moneyTokens
      .map((m) => ({
        raw: m[1],
        val: parseItalianEuroNumber(m[1]),
        isNegative: m[1].startsWith('-'),
      }))
      .filter((x): x is { raw: string; val: number; isNegative: boolean } => x.val !== null && x.val > 0 && x.val < 60_000);

    if (parsedAmounts.length === 0) continue;

    // If there are 2+ numbers and the first looks like a base rate or quantity (e.g. "12,50" * 168 = "2100,00"), take the actual euro result (usually the last column!)
    let amountVal = parsedAmounts[parsedAmounts.length - 1].val;
    let isNeg = parsedAmounts[parsedAmounts.length - 1].isNegative;

    // Some Zucchetti rows have [Base/Tariffa, Ore, Competenza] -> check if previous token looks like hourly rate
    if (parsedAmounts.length >= 2 && !quantityOrBase) {
      const candidateBase = parsedAmounts[0];
      if (candidateBase.val < amountVal && candidateBase.val <= 200) {
        quantityOrBase = candidateBase.raw;
      }
    }

    const isDeduction = isNeg || (deductionRx.test(norm) && !competenceRx.test(norm));
    const competenzeEur = isDeduction ? undefined : amountVal;
    const trattenuteEur = isDeduction ? amountVal : undefined;

    const dedupeKey = `${code || ''}|${description.toLowerCase()}|${competenzeEur ?? 0}|${trattenuteEur ?? 0}`;
    if (seenKey.has(dedupeKey)) continue;
    seenKey.add(dedupeKey);

    items.push({
      ...(code ? { code } : {}),
      description,
      ...(quantityOrBase ? { quantityOrBase } : {}),
      ...(competenzeEur !== undefined ? { competenzeEur } : {}),
      ...(trattenuteEur !== undefined ? { trattenuteEur } : {}),
    });

    if (items.length >= 75) break;
  }

  return items;
}

export function parsePayslipFinancialsFromText(
  textContent: string,
  fileName = '',
  docHint?: { title?: string; provider?: string; notes?: string; denseText?: string }
): ExtractedPayslipFinancials {
  const meta = parsePayslipDocumentText(textContent, fileName, {
    denseText: docHint?.denseText,
  });

  const combinedText = [docHint?.denseText || '', textContent]
    .filter(Boolean)
    .join('\n');
  const lines = combinedText
    .split(/\r?\n+/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length > 0);
  const normAll = combinedText
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  const netPayEur = pickBestMonthlyValue(
    lines,
    [
      /\bnetto\s+(?:del\s+mese|a\s+pagare|in\s+busta|da\s+corrispondere|corrisposto|cedolino|stipendio)\b/,
      /\b(?:totale|importo)\s+netto\b/,
      /\bbonifico\b.*\bnetto\b|\bnetto\s+bonifico\b/,
      /\bnetto\s+mese\b/,
      /\bnetto\b/,
    ],
    [
      /imponibil/,
      /irpef\s+nett/,
      /progressiv/,
      /anno\s+preced/,
      /netto\s+a\s+credito/,
    ],
    { minEur: 150, maxEur: 35_000, preferSmallerMultiple: false }
  );

  const grossPayEur = pickBestMonthlyValue(
    lines,
    [
      /\btotale\s+competenze\b/,
      /\btotale\s+lordo\b/,
      /\bretribuzione\s+lorda\b/,
      /\bcompetenze\s+(?:del\s+)?mese\b/,
      /\blordo\s+(?:mese|cedolino|stipendio)\b/,
    ],
    [/progressiv/, /annu[oa]/, /progr\./, /trattenut/, /irpef\s+lord/],
    { minEur: 200, maxEur: 50_000, preferSmallerMultiple: true }
  );

  const totalDeductionsEur = pickBestMonthlyValue(
    lines,
    [/\btotale\s+trattenute\b/, /\btotale\s+ritenute\b/],
    [/progressiv/, /annu[oa]/, /progr\./, /ytd/],
    { minEur: 20, maxEur: 30_000, preferSmallerMultiple: true }
  );

  const taxableInpsEur = pickBestMonthlyValue(
    lines,
    [
      /\bimponibile\s+(?:previdenziale|inps|contributivo)\b/,
      /\bimp\.?\s*(?:prev\.?|inps)\b/,
    ],
    [/progressiv/, /annu[oa]/, /progr\./, /ytd/],
    { minEur: 200, maxEur: 45_000, preferSmallerMultiple: true }
  );

  const taxableIrpefEur = pickBestMonthlyValue(
    lines,
    [
      /\bimponibile\s+(?:irpef|fiscale)\b/,
      /\bimp\.?\s*(?:irpef|fisc\.?)\b/,
    ],
    [/progressiv/, /annu[oa]/, /progr\./, /ytd/],
    { minEur: 150, maxEur: 45_000, preferSmallerMultiple: true }
  );

  const irpefPaidEur = pickBestMonthlyValue(
    lines,
    [
      /\birpef\s+(?:netta|trattenuta|pagata|da\s+trattenere|mese)\b/,
      /\britenut[ae]\s+irpef\b/,
      /\bimp\.?\s*irpef\s+netta\b/,
      /\btrattenuta\s+irpef\b/,
    ],
    [/imponibile/, /progressiv/, /annu[oa]/, /progr\./, /detrazioni/, /lorda/],
    { minEur: 10, maxEur: 20_000, preferSmallerMultiple: true }
  );

  const irpefGrossEur = pickBestMonthlyValue(
    lines,
    [/\birpef\s+lorda\b/, /\bimposta\s+lorda\b/],
    [/imponibile/, /progressiv/, /annu[oa]/, /progr\./],
    { minEur: 10, maxEur: 25_000, preferSmallerMultiple: true }
  );

  const irpefDeductionsEur = pickBestMonthlyValue(
    lines,
    [
      /\bdetrazioni\s+(?:lavoro\s*)?dipendent[ei]\b/,
      /\bdetrazione\s+art\.?\s*13\b/,
      /\btotale\s+detrazioni\b/,
    ],
    [/progressiv/, /annu[oa]/, /progr\./, /familiari/],
    { minEur: 5, maxEur: 3_000, preferSmallerMultiple: true }
  );

  const regionalSurtaxEur = pickBestMonthlyValue(
    lines,
    [/\baddizionale\s+regionale\b/, /\badd\.?\s*reg\.?\b/],
    [/saldo\s+residuo/, /annu[oa]/],
    { minEur: 1, maxEur: 2_000, preferSmallerMultiple: true }
  );

  const municipalSurtaxEur = pickBestMonthlyValue(
    lines,
    [/\baddizionale\s+comunale\b/, /\badd\.?\s*com\.?\b/, /\bacconto\s+add\.?\s*comunale\b/],
    [/saldo\s+residuo/, /annu[oa]/],
    { minEur: 1, maxEur: 1_500, preferSmallerMultiple: true }
  );

  const inpsWorkerEur = pickBestMonthlyValue(
    lines,
    [
      /\b(?:totale\s+)?(?:contributi|trattenute|ritenute)\s+(?:inps|previdenziali|ivs|fpld)\b/,
      /\bcontributo\s+ivs\b/,
      /\binps\s+(?:c\/dip|dipendente|lavoratore)\b/,
    ],
    [/imponibile/, /azienda/, /ditta/, /progressiv/, /annu[oa]/, /progr\./],
    { minEur: 10, maxEur: 10_000, preferSmallerMultiple: true }
  );

  const tfrMonthEur = pickBestMonthlyValue(
    lines,
    [
      /\bquota\s+t\.?f\.?r\.?(?:\s+mese)?\b/,
      /\bt\.?f\.?r\.?\s+(?:maturato|del\s+mese|mese|accantonato)\b/,
    ],
    [/fondo\s+tfr/, /progressiv/, /residu[oa]/, /rivalutazione/],
    { minEur: 10, maxEur: 5_000, preferSmallerMultiple: true }
  );

  const tfrFundTotalEur = pickBestMonthlyValue(
    lines,
    [
      /\bfondo\s+t\.?f\.?r\.?(?:\s+(?:al|a\s+fine|maturato|complessivo|residuo))?\b/,
      /\bt\.?f\.?r\.?\s+(?:accantonato\s+al|complessivo|progressivo|residuo\s+al)\b/,
      /\baccantonamento\s+t\.?f\.?r\.?\s+totale\b/,
    ],
    [/quota\s+mese/, /del\s+mese/],
    { minEur: 50, maxEur: 400_000, preferLarger: true }
  );

  const overtimeEur = pickBestMonthlyValue(
    lines,
    [
      /\b(?:lavoro\s+)?straordinari[oa]?\b/,
      /\bpremio\s+(?:di\s+)?risultato\b/,
      /\buna\s+tantum\b/,
    ],
    [/maggiorazion.*ferie/, /residu/],
    { minEur: 5, maxEur: 15_000, preferSmallerMultiple: true }
  );

  const ytdGrossEur = pickBestMonthlyValue(
    lines,
    [
      /\b(?:imponibile|lordo|retribuzione)\s+(?:fiscale\s+|irpef\s+|inps\s+)?progressiv[oa]\b/,
      /\bprogr(?:essivo)?\.?\s*(?:imp(?:onibile)?\.?\s*(?:irpef|inps|fisc)|lordo)\b/,
    ],
    [],
    { minEur: 500, maxEur: 500_000, preferLarger: true }
  );

  const ytdInpsEur = pickBestMonthlyValue(
    lines,
    [/\b(?:inps|contributi)\s+progressiv[oi]\b/, /\bprogr\.?\s*inps\b/],
    [/imponibile/],
    { minEur: 50, maxEur: 80_000, preferLarger: true }
  );

  const ytdIrpefEur = pickBestMonthlyValue(
    lines,
    [/\birpef\s+(?:pagata\s+|trattenuta\s+|netta\s+)?progressiv[oa]\b/, /\bprogr\.?\s*irpef\b/],
    [/imponibile/],
    { minEur: 20, maxEur: 180_000, preferLarger: true }
  );

  // Contractual & work attendance info
  const contractType = detectContractTypeFromLines(normAll);
  const ccnlName = detectCcnlFromText(combinedText, normAll);
  const level = detectLevelFromText(combinedText);
  const { hireDate, hireYear } = detectHireDateFromText(combinedText);
  const { tfrDestinationDetected, fondoPensioneName } = detectTfrDestinationAndFund(
    normAll,
    combinedText
  );

  let partTimePct: number | undefined;
  const ptMatch = combinedText.match(
    /(?:part[\s\-]*time|%\s*(?:orario|part)|orario\s*%)\s*[:\-]?\s*(\d{2,3}(?:[.,]\d{1,2})?)\s*%?/i
  );
  if (ptMatch) {
    const pNum = Number(ptMatch[1].replace(',', '.'));
    if (Number.isFinite(pNum) && pNum >= 10 && pNum <= 100) partTimePct = pNum;
  } else if (/\bfull[\s\-]*time\b|\btempo\s*pieno\b/.test(normAll)) {
    partTimePct = 100;
  }

  let workedDays: number | undefined;
  const ggMatch = combinedText.match(
    /(?:giorni\s*lavorati|gg\.?\s*lav\.?|gg\.?\s*retrib\.?)\s*[:\-]?\s*(\d{1,2}(?:[.,]\d{1,2})?)/i
  );
  if (ggMatch) {
    const dNum = Number(ggMatch[1].replace(',', '.'));
    if (Number.isFinite(dNum) && dNum > 0 && dNum <= 31) workedDays = dNum;
  }

  let workedHours: number | undefined;
  const hhMatch = combinedText.match(
    /(?:ore\s*lavorate|ore\s*ordinarie|ore\s*retribuite)\s*[:\-]?\s*(\d{1,3}(?:[.,]\d{1,2})?)/i
  );
  if (hhMatch) {
    const hNum = Number(hhMatch[1].replace(',', '.'));
    if (Number.isFinite(hNum) && hNum > 0 && hNum <= 250) workedHours = hNum;
  }

  let mensilitaDetected: 12 | 13 | 14 | undefined;
  if (/\b14\s*mensil|\bquattordicesima\b/.test(normAll)) mensilitaDetected = 14;
  else if (/\b13\s*mensil|\btredicesima\b/.test(normAll)) mensilitaDetected = 13;
  else if (/\b12\s*mensil/.test(normAll)) mensilitaDetected = 12;

  const payDateM = combinedText.match(
    /(?:data\s*(?:valuta|pagamento|bonifico)|valuta\s*accredito)\s*[:\-]?\s*(\d{1,2}[\/\-.]\d{1,2}[\/\-.](?:20\d{2}|\d{2}))/i
  );
  const paymentDate = payDateM ? payDateM[1].replace(/\./g, '/').replace(/-/g, '/') : undefined;

  const ibanM = combinedText.match(/\b(IT\d{2}[A-Z0-9*\s]{10,27})\b/);
  const ibanMasked = ibanM
    ? (() => {
        const compact = ibanM[1].replace(/\s+/g, '');
        if (compact.length >= 12) {
          return `${compact.slice(0, 6)}••••${compact.slice(-4)}`;
        }
        return compact;
      })()
    : undefined;

  const fixedElements = extractFixedElementsFromLines(lines);
  const lineItems = extractBodyLineItemsFromLines(lines);
  const leaveBalances = extractLeaveCountersFromLines(lines);

  // Sanity guard: if gross < net (can happen on weird tables with arrears), ignore obviously wrong gross
  const cleanGross =
    typeof grossPayEur === 'number' &&
    typeof netPayEur === 'number' &&
    grossPayEur < netPayEur * 0.85
      ? undefined
      : grossPayEur;

  let confidenceScore = 0;
  if (typeof netPayEur === 'number') confidenceScore += 45;
  if (typeof cleanGross === 'number') confidenceScore += 20;
  if (typeof irpefPaidEur === 'number') confidenceScore += 15;
  if (typeof inpsWorkerEur === 'number') confidenceScore += 10;
  if (meta.year && meta.month) confidenceScore += 10;

  const company =
    meta.provider && meta.provider !== 'Datore di Lavoro'
      ? meta.provider
      : docHint?.provider && docHint.provider !== 'Datore di Lavoro'
        ? docHint.provider
        : 'Datore di Lavoro';

  return {
    holder: meta.holder,
    year: meta.year,
    month: meta.month,
    specialTag: meta.specialTag,
    company,
    netPayEur,
    grossPayEur: cleanGross,
    totalDeductionsEur,
    taxableInpsEur,
    taxableIrpefEur,
    irpefPaidEur,
    irpefGrossEur,
    irpefDeductionsEur,
    regionalSurtaxEur,
    municipalSurtaxEur,
    inpsWorkerEur,
    tfrMonthEur,
    tfrFundTotalEur,
    overtimeEur,
    ytdGrossEur,
    ytdInpsEur,
    ytdIrpefEur,
    contractType,
    ccnlName,
    level,
    hireDate,
    hireYear,
    partTimePct,
    workedDays,
    workedHours,
    tfrDestinationDetected,
    fondoPensioneName,
    mensilitaDetected,
    paymentDate,
    ibanMasked,
    fixedElements,
    lineItems,
    leaveBalances,
    confidenceScore,
  };
}

// ---------------------------------------------------------------------------
// PDF-Certified Immutability & Profile Field Locking
// ---------------------------------------------------------------------------

export function formatContractTypeLabel(
  ct: WorkCareerProfile['contractType'] | undefined
): string {
  switch (ct) {
    case 'indeterminato':
      return 'Tempo Indeterminato';
    case 'determinato':
      return 'Tempo Determinato';
    case 'pa':
      return 'Pubblica Amministrazione';
    case 'apprendistato':
      return 'Apprendistato';
    case 'autonomo':
      return 'Autonomo / P.IVA';
    default:
      return 'Non specificato';
  }
}

export function formatPayslipPeriodLabel(p: Pick<WorkPayslipEntry, 'year' | 'month' | 'specialTag'>): string {
  const mLabel =
    p.month >= 1 && p.month <= 12
      ? ITALIAN_MONTHS[p.month - 1]
      : p.month === 13
        ? 'Tredicesima'
        : 'Quattordicesima';
  return `Cedolino ${mLabel} ${p.year}${p.specialTag && p.month <= 12 ? ` (${p.specialTag})` : ''}`;
}

export function computeLockedProfileFromPayslips(
  baseProfile: WorkCareerProfile,
  payslips: WorkPayslipEntry[]
): {
  effectiveProfile: WorkCareerProfile;
  lockedFields: Partial<Record<WorkLockableProfileField, WorkProfileFieldLock>>;
} {
  const certifiedNewestFirst = payslips
    .filter((p) => p.holder === baseProfile.holder && p.parsedFromPdf)
    .sort((a, b) => b.year - a.year || b.month - a.month || (b.updatedAtMs || 0) - (a.updatedAtMs || 0));

  const effectiveProfile: WorkCareerProfile = { ...baseProfile };
  const lockedFields: Partial<Record<WorkLockableProfileField, WorkProfileFieldLock>> = {};

  for (const p of certifiedNewestFirst) {
    const label = formatPayslipPeriodLabel(p);

    if (!lockedFields.companyName && p.company && p.company !== 'Datore di Lavoro') {
      effectiveProfile.companyName = p.company;
      lockedFields.companyName = { value: p.company, sourceLabel: label, sourceDocId: p.sourceDocId };
    }
    if (!lockedFields.contractType && p.contractType) {
      effectiveProfile.contractType = p.contractType;
      lockedFields.contractType = {
        value: p.contractType,
        sourceLabel: label,
        sourceDocId: p.sourceDocId,
      };
    }
    if (!lockedFields.ccnlName && p.ccnlName) {
      effectiveProfile.ccnlName = p.ccnlName;
      lockedFields.ccnlName = { value: p.ccnlName, sourceLabel: label, sourceDocId: p.sourceDocId };
    }
    if (!lockedFields.currentLevel && p.level) {
      effectiveProfile.currentLevel = p.level;
      lockedFields.currentLevel = { value: p.level, sourceLabel: label, sourceDocId: p.sourceDocId };
    }
    if (!lockedFields.workStartYear && typeof p.hireYear === 'number' && p.hireYear >= 1965) {
      effectiveProfile.workStartYear = p.hireYear;
      lockedFields.workStartYear = {
        value: p.hireYear,
        sourceLabel: p.hireDate ? `${label} (ass. ${p.hireDate})` : label,
        sourceDocId: p.sourceDocId,
      };
    }
    if (!lockedFields.tfrDestination && p.tfrDestinationDetected) {
      effectiveProfile.tfrDestination = p.tfrDestinationDetected;
      lockedFields.tfrDestination = {
        value: p.tfrDestinationDetected,
        sourceLabel: label,
        sourceDocId: p.sourceDocId,
      };
    }
    if (!lockedFields.fondoPensioneName && p.fondoPensioneName) {
      effectiveProfile.fondoPensioneName = p.fondoPensioneName;
      lockedFields.fondoPensioneName = {
        value: p.fondoPensioneName,
        sourceLabel: label,
        sourceDocId: p.sourceDocId,
      };
    }
    if (!lockedFields.mensilitaCount && p.mensilitaDetected) {
      effectiveProfile.mensilitaCount = p.mensilitaDetected;
      lockedFields.mensilitaCount = {
        value: p.mensilitaDetected,
        sourceLabel: label,
        sourceDocId: p.sourceDocId,
      };
    }
  }

  return { effectiveProfile, lockedFields };
}

// ---------------------------------------------------------------------------
// Analytics, Growth & Italian INPS + TFR/Pension Fund Projection Engine
// ---------------------------------------------------------------------------

// Official INPS D.M. transformation coefficients (2025-2026)
const INPS_TRANSFORM_COEFF_BY_AGE: Record<number, number> = {
  57: 0.04204,
  58: 0.04304,
  59: 0.04407,
  60: 0.04515,
  61: 0.04639,
  62: 0.0477,
  63: 0.0491,
  64: 0.0506,
  65: 0.0522,
  66: 0.05391,
  67: 0.05608,
  68: 0.05839,
  69: 0.06089,
  70: 0.06359,
  71: 0.06655,
};

export function getInpsTransformCoefficient(age: number): number {
  const clamped = Math.min(71, Math.max(57, Math.round(age)));
  return INPS_TRANSFORM_COEFF_BY_AGE[clamped] ?? 0.05608;
}

export function estimateItalianNetAnnualFromGrossPension(grossAnnual: number): number {
  if (grossAnnual <= 0) return 0;
  // IRPEF 2025/2026 brackets: 23% <= 28k, 35% 28-50k, 43% > 50k
  let irpef = 0;
  if (grossAnnual <= 28_000) {
    irpef = grossAnnual * 0.23;
  } else if (grossAnnual <= 50_000) {
    irpef = 28_000 * 0.23 + (grossAnnual - 28_000) * 0.35;
  } else {
    irpef = 28_000 * 0.23 + 22_000 * 0.35 + (grossAnnual - 50_000) * 0.43;
  }
  // Standard pensioner deduction approximation (Art. 13 TUIR)
  let detrazione = 0;
  if (grossAnnual <= 8_500) {
    detrazione = 1_955;
  } else if (grossAnnual <= 28_000) {
    detrazione = 700 + 1_255 * ((28_000 - grossAnnual) / 19_500);
  } else if (grossAnnual <= 50_000) {
    detrazione = 700 * ((50_000 - grossAnnual) / 22_000);
  }
  const addizionali = grossAnnual * 0.021; // ~2.1% regional + municipal average
  const totalTax = Math.max(0, irpef - detrazione) + (grossAnnual > 8_500 ? addizionali : 0);
  return Math.max(0, Math.round((grossAnnual - totalTax) * 100) / 100);
}

export function estimateRalFromMonthlyNet(monthlyNetEur: number, mensilitaCount: number): number {
  if (monthlyNetEur <= 0) return 0;
  const annualNet = monthlyNetEur * mensilitaCount;
  // Empirical Italian employee net-to-RAL multiplier (accounts for 9.19% INPS + progressive IRPEF + addizionali)
  let grossFactor = 1.33;
  if (annualNet > 26_000) grossFactor = 1.44;
  if (annualNet > 36_000) grossFactor = 1.54;
  if (annualNet > 48_000) grossFactor = 1.66;
  return Math.round(annualNet * grossFactor);
}

export interface WorkMonthlySeriesPoint {
  key: string;
  year: number;
  month: number;
  label: string;
  shortLabel: string;
  netPayEur: number;
  grossPayEur: number;
  irpefPaidEur: number;
  inpsWorkerEur: number;
  tfrMonthEur: number;
  overtimeEur: number;
  specialTag?: 'Tredicesima' | 'Quattordicesima' | null;
  company?: string;
  parsedFromPdf?: boolean;
  entryId: string;
}

export interface WorkAnnualSeriesPoint {
  year: number;
  ralEur: number;
  netAnnualEur: number;
  avgMonthlyNetEur: number;
  totalIrpefEur: number;
  totalInpsWorkerEur: number;
  totalInpsEmployerEur: number;
  totalTfrAccruedEur: number;
  payslipCount: number;
  isEstimated: boolean;
  hasExplicitRal: boolean;
  yoyRalDeltaEur: number | null;
  yoyRalPct: number | null;
  yoyNetPct: number | null;
  cumulativeRalPct: number | null;
  company?: string;
  level?: string;
}

export interface WorkProjectionPoint {
  year: number;
  age: number;
  contributiveYears: number;
  projectedRalEur: number;
  projectedMonthlyNetEur: number;
  inpsMontanteEur: number;
  tfrOrFundBalanceEur: number;
  fondoAltBalanceEur: number;
  aziendaAltBalanceEur: number;
  estimatedMonthlyPensionInpsNetEur: number;
  estimatedMonthlyPensionInpsGrossEur: number;
  estimatedMonthlyIntegrativeEur: number;
  estimatedMonthlyPensionTotalNetEur: number;
  replacementRatePct: number;
}

export interface WorkScenarioComparison {
  id: string;
  label: string;
  age: number;
  year: number;
  contributiveYears: number;
  inpsMontanteEur: number;
  tfrOrFundEur: number;
  monthlyInpsNetEur: number;
  monthlyIntegrativeNetEur: number;
  monthlyTotalNetEur: number;
  replacementRatePct: number;
  note: string;
}

export interface WorkCareerAnalytics {
  currentYear: number;
  currentAge: number;
  yearsWorkedSinceStart: number;
  totalContributiveYearsToday: number;
  earlyRetirementRequiredYears: number;
  earlyRetirementAge: number;
  earlyRetirementYear: number;
  oldAgeRetirementAge: number;
  oldAgeRetirementYear: number;
  targetRetirementYear: number;
  inpsMontanteSource: 'manuale_inps' | 'stimato_carriera';
  currentEstimatedInpsMontanteEur: number;
  currentRalEur: number;
  startingRalEur: number;
  totalRalGrowthEur: number;
  totalRalGrowthPct: number | null;
  ralCagrPct: number | null;
  latestMonthlyNetEur: number | null;
  avgMonthlyNet12mEur: number | null;
  totalPayslipNetSumEur: number;
  totalPayslipGrossSumEur: number;
  totalPayslipIrpefSumEur: number;
  totalPayslipInpsSumEur: number;
  totalPayslipTfrSumEur: number;
  effectiveTaxAndInpsPct: number;
  estimatedAnnualTfrEur: number;
  estimatedAnnualInpsTotalEur: number;
  latestTfrFundTotalEur: number | null;
  latestLeaveBalances: WorkPayslipLeaveBalance | null;
  latestPartTimePct: number | null;
  targetProjection: WorkProjectionPoint | null;
  monthlySeries: WorkMonthlySeriesPoint[];
  annualSeries: WorkAnnualSeriesPoint[];
  projectionSeries: WorkProjectionPoint[];
  scenarios: WorkScenarioComparison[];
}

export function computeWorkCareerAnalytics(
  profile: WorkCareerProfile,
  payslips: WorkPayslipEntry[]
): WorkCareerAnalytics {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentAge = Math.max(18, currentYear - profile.birthYear);
  const yearsWorkedSinceStart = Math.max(0, currentYear - profile.workStartYear + 1);
  const totalContributiveYearsToday =
    yearsWorkedSinceStart + Math.max(0, profile.priorContributiveYears || 0);

  // Build sorted monthly payslip points
  const holderPayslips = payslips
    .filter((p) => p.holder === profile.holder)
    .sort((a, b) => {
      if (a.year !== b.year) return a.year - b.year;
      if (a.month !== b.month) return a.month - b.month;
      const tagWeight = (t?: 'Tredicesima' | 'Quattordicesima' | null) =>
        t === 'Quattordicesima' ? 1 : t === 'Tredicesima' ? 2 : 0;
      return tagWeight(a.specialTag) - tagWeight(b.specialTag);
    });

  const monthlySeries: WorkMonthlySeriesPoint[] = holderPayslips.map((p) => {
    const mShort =
      p.month >= 1 && p.month <= 12
        ? ITALIAN_MONTHS_SHORT[p.month - 1]
        : p.month === 13
          ? '13ª'
          : '14ª';
    const mFull =
      p.month >= 1 && p.month <= 12
        ? ITALIAN_MONTHS[p.month - 1]
        : p.month === 13
          ? 'Tredicesima'
          : 'Quattordicesima';
    const tagSuffix = p.specialTag ? ` (${p.specialTag === 'Tredicesima' ? '13ª' : '14ª'})` : '';
    const grossFallback =
      p.grossPayEur && p.grossPayEur > 0
        ? p.grossPayEur
        : Math.round(p.netPayEur * 1.42 * 100) / 100;
    const inpsVal =
      typeof p.inpsWorkerEur === 'number'
        ? p.inpsWorkerEur
        : Math.round(grossFallback * 0.0919 * 100) / 100;
    const irpefVal =
      typeof p.irpefPaidEur === 'number'
        ? p.irpefPaidEur
        : Math.max(0, Math.round((grossFallback - p.netPayEur - inpsVal) * 100) / 100);
    const tfrVal =
      typeof p.tfrMonthEur === 'number'
        ? p.tfrMonthEur
        : Math.round(grossFallback * 0.0691 * 100) / 100;

    return {
      key: p.id,
      year: p.year,
      month: p.month,
      label: `${mFull} ${p.year}${tagSuffix}`,
      shortLabel: `${mShort} ${String(p.year).slice(-2)}${p.specialTag ? '*' : ''}`,
      netPayEur: Math.round(p.netPayEur * 100) / 100,
      grossPayEur: Math.round(grossFallback * 100) / 100,
      irpefPaidEur: irpefVal,
      inpsWorkerEur: inpsVal,
      tfrMonthEur: tfrVal,
      overtimeEur: p.overtimeEur ?? 0,
      specialTag: p.specialTag || null,
      company: p.company,
      parsedFromPdf: p.parsedFromPdf,
      entryId: p.id,
    };
  });

  // Annual aggregation merging ralHistory + payslips
  const ralByYear = new Map<number, WorkRalHistoryItem>();
  for (const r of profile.ralHistory) {
    ralByYear.set(r.year, r);
  }
  const payslipsByYear = new Map<number, WorkMonthlySeriesPoint[]>();
  for (const m of monthlySeries) {
    const arr = payslipsByYear.get(m.year) || [];
    arr.push(m);
    payslipsByYear.set(m.year, arr);
  }

  const allYears = Array.from(
    new Set<number>([...ralByYear.keys(), ...payslipsByYear.keys()])
  ).sort((a, b) => a - b);

  const rawAnnual: Omit<
    WorkAnnualSeriesPoint,
    'yoyRalDeltaEur' | 'yoyRalPct' | 'yoyNetPct' | 'cumulativeRalPct'
  >[] = allYears.map((yr) => {
    const explicit = ralByYear.get(yr);
    const rows = payslipsByYear.get(yr) || [];
    const count = rows.length;
    const sumNet = rows.reduce((s, r) => s + r.netPayEur, 0);
    const sumGross = rows.reduce((s, r) => s + r.grossPayEur, 0);
    const sumIrpef = rows.reduce((s, r) => s + r.irpefPaidEur, 0);
    const sumInps = rows.reduce((s, r) => s + r.inpsWorkerEur, 0);
    const sumTfr = rows.reduce((s, r) => s + r.tfrMonthEur, 0);

    const avgMonthNet = count > 0 ? Math.round((sumNet / count) * 100) / 100 : 0;
    const annualizeFactor =
      count > 0 && count < profile.mensilitaCount ? profile.mensilitaCount / count : 1;
    const estimatedNetAnnual =
      count > 0
        ? Math.round(sumNet * annualizeFactor * 100) / 100
        : explicit?.netAnnualEur ?? 0;

    const netAnnualEur =
      explicit?.netAnnualEur && explicit.netAnnualEur > 0
        ? explicit.netAnnualEur
        : estimatedNetAnnual > 0
          ? estimatedNetAnnual
          : explicit
            ? Math.round((explicit.ralEur / 1.44) * 100) / 100
            : 0;

    const estimatedRalFromPayslips =
      sumGross > 0 && count > 0
        ? Math.round(sumGross * annualizeFactor)
        : avgMonthNet > 0
          ? estimateRalFromMonthlyNet(avgMonthNet, profile.mensilitaCount)
          : 0;

    const ralEur = explicit?.ralEur && explicit.ralEur > 0 ? explicit.ralEur : estimatedRalFromPayslips;
    const totalInpsEmployerEur = Math.round(ralEur * 0.2381);
    const totalTfrAccruedEur =
      sumTfr > 0 && count >= 10 ? Math.round(sumTfr) : Math.round(ralEur * 0.0691);

    return {
      year: yr,
      ralEur,
      netAnnualEur,
      avgMonthlyNetEur:
        avgMonthNet > 0
          ? avgMonthNet
          : netAnnualEur > 0
            ? Math.round((netAnnualEur / profile.mensilitaCount) * 100) / 100
            : 0,
      totalIrpefEur:
        count > 0
          ? Math.round(sumIrpef * annualizeFactor)
          : Math.max(0, Math.round(ralEur - netAnnualEur - ralEur * 0.0919)),
      totalInpsWorkerEur:
        count > 0 ? Math.round(sumInps * annualizeFactor) : Math.round(ralEur * 0.0919),
      totalInpsEmployerEur,
      totalTfrAccruedEur,
      payslipCount: count,
      isEstimated: !explicit && count > 0 && count < profile.mensilitaCount,
      hasExplicitRal: Boolean(explicit),
      company: explicit?.company || rows[rows.length - 1]?.company || profile.companyName,
      level: explicit?.level || profile.currentLevel,
    };
  });

  const firstValidRal = rawAnnual.find((a) => a.ralEur > 0)?.ralEur ?? 0;
  const annualSeries: WorkAnnualSeriesPoint[] = rawAnnual.map((row, idx) => {
    const prev = idx > 0 ? rawAnnual[idx - 1] : null;
    const yoyRalDeltaEur =
      prev && prev.ralEur > 0 && row.ralEur > 0
        ? Math.round((row.ralEur - prev.ralEur) * 100) / 100
        : null;
    const yoyRalPct =
      prev && prev.ralEur > 0 && row.ralEur > 0
        ? Math.round(((row.ralEur - prev.ralEur) / prev.ralEur) * 1000) / 10
        : null;
    const yoyNetPct =
      prev && prev.netAnnualEur > 0 && row.netAnnualEur > 0
        ? Math.round(((row.netAnnualEur - prev.netAnnualEur) / prev.netAnnualEur) * 1000) / 10
        : null;
    const cumulativeRalPct =
      firstValidRal > 0 && row.ralEur > 0
        ? Math.round(((row.ralEur - firstValidRal) / firstValidRal) * 1000) / 10
        : null;
    return {
      ...row,
      yoyRalDeltaEur,
      yoyRalPct,
      yoyNetPct,
      cumulativeRalPct,
    };
  });

  const latestAnnual = [...annualSeries].reverse().find((a) => a.ralEur > 0) || null;
  const startingAnnual = annualSeries.find((a) => a.ralEur > 0) || null;
  const currentRalEur = latestAnnual?.ralEur || 0;
  const startingRalEur = startingAnnual?.ralEur || 0;
  const totalRalGrowthEur =
    currentRalEur > 0 && startingRalEur > 0 ? Math.round(currentRalEur - startingRalEur) : 0;
  const totalRalGrowthPct =
    currentRalEur > 0 && startingRalEur > 0 && annualSeries.length > 1
      ? Math.round(((currentRalEur - startingRalEur) / startingRalEur) * 1000) / 10
      : null;

  let ralCagrPct: number | null = null;
  if (
    latestAnnual &&
    startingAnnual &&
    latestAnnual.year > startingAnnual.year &&
    startingRalEur > 0 &&
    currentRalEur > 0
  ) {
    const span = latestAnnual.year - startingAnnual.year;
    ralCagrPct = Math.round((Math.pow(currentRalEur / startingRalEur, 1 / span) - 1) * 1000) / 10;
  }

  const latestMonthlyNetEur =
    monthlySeries.length > 0 ? monthlySeries[monthlySeries.length - 1].netPayEur : null;
  const recent12 = monthlySeries.slice(-12);
  const avgMonthlyNet12mEur =
    recent12.length > 0
      ? Math.round((recent12.reduce((s, m) => s + m.netPayEur, 0) / recent12.length) * 100) / 100
      : latestAnnual?.avgMonthlyNetEur || null;

  const totalPayslipNetSumEur =
    Math.round(monthlySeries.reduce((s, m) => s + m.netPayEur, 0) * 100) / 100;
  const totalPayslipGrossSumEur =
    Math.round(monthlySeries.reduce((s, m) => s + m.grossPayEur, 0) * 100) / 100;
  const totalPayslipIrpefSumEur =
    Math.round(monthlySeries.reduce((s, m) => s + m.irpefPaidEur, 0) * 100) / 100;
  const totalPayslipInpsSumEur =
    Math.round(monthlySeries.reduce((s, m) => s + m.inpsWorkerEur, 0) * 100) / 100;
  const totalPayslipTfrSumEur =
    Math.round(monthlySeries.reduce((s, m) => s + m.tfrMonthEur, 0) * 100) / 100;

  const effectiveTaxAndInpsPct =
    totalPayslipGrossSumEur > 0
      ? Math.round(
          ((totalPayslipIrpefSumEur + totalPayslipInpsSumEur) / totalPayslipGrossSumEur) * 1000
        ) / 10
      : currentRalEur > 0 && latestAnnual
        ? Math.round(
            ((currentRalEur - latestAnnual.netAnnualEur) / currentRalEur) * 1000
          ) / 10
        : 0;

  // Estimate starting INPS Montante if user didn't paste it from Estratto Conto INPS
  const baseRalForMontante = currentRalEur > 0 ? currentRalEur : 28_000;
  let inpsMontanteSource: 'manuale_inps' | 'stimato_carriera' = 'stimato_carriera';
  let currentEstimatedInpsMontanteEur = 0;
  if (profile.priorInpsMontanteEur > 0) {
    inpsMontanteSource = 'manuale_inps';
    currentEstimatedInpsMontanteEur = profile.priorInpsMontanteEur;
  } else {
    // Reconstruct past contributions year by year from workStartYear - priorContributiveYears
    const pilRate = Math.max(0, profile.expectedPilGrowthPct / 100);
    const startCalYear = Math.max(
      1970,
      profile.workStartYear - Math.round(profile.priorContributiveYears || 0)
    );
    let mAcc = 0;
    for (let y = startCalYear; y <= currentYear; y++) {
      const annualEntry = annualSeries.find((a) => a.year === y);
      const yrRal =
        annualEntry?.ralEur && annualEntry.ralEur > 0
          ? annualEntry.ralEur
          : Math.round(
              (startingRalEur > 0 ? startingRalEur : baseRalForMontante) *
                Math.pow(1 + Math.max(0, profile.expectedSalaryGrowthPct) / 100, Math.max(0, y - profile.workStartYear))
            );
      const inpsRate = profile.contractType === 'autonomo' ? 0.24 : 0.33;
      mAcc = mAcc * (1 + pilRate) + yrRal * inpsRate;
    }
    currentEstimatedInpsMontanteEur = Math.round(mAcc);
  }

  // Pension milestones
  const earlyRetirementRequiredYears = profile.gender === 'F' ? 41.83 : 42.83; // 41a 10m F / 42a 10m M
  const yearsRemainingForEarly = Math.max(
    0,
    Math.ceil(earlyRetirementRequiredYears - totalContributiveYearsToday)
  );
  const earlyRetirementYear = currentYear + yearsRemainingForEarly;
  const earlyRetirementAge = currentAge + yearsRemainingForEarly;

  const oldAgeRetirementAge = 67;
  const oldAgeRetirementYear = Math.max(currentYear, profile.birthYear + oldAgeRetirementAge);
  const targetRetirementAge = Math.min(72, Math.max(currentAge + 1, profile.targetRetirementAge));
  const targetRetirementYear = Math.max(currentYear, profile.birthYear + targetRetirementAge);

  const horizonEndYear = Math.max(targetRetirementYear, oldAgeRetirementYear, earlyRetirementYear, currentYear + 5);

  const salaryGrowthRate = profile.expectedSalaryGrowthPct / 100;
  const pilGrowthRate = profile.expectedPilGrowthPct / 100;
  const fundYieldRate = profile.expectedFundYieldPct / 100;
  const aziendaTfrRate = 0.03; // 1.5% + 75% * 2% standard inflation
  const inpsRate = profile.contractType === 'autonomo' ? 0.24 : 0.33;

  let latestTfrFundTotalEur: number | null = null;
  let latestLeaveBalances: WorkPayslipLeaveBalance | null = null;
  let latestPartTimePct: number | null = null;
  for (let i = holderPayslips.length - 1; i >= 0; i--) {
    const hp = holderPayslips[i];
    if (latestTfrFundTotalEur === null && typeof hp.tfrFundTotalEur === 'number' && hp.tfrFundTotalEur > 0) {
      latestTfrFundTotalEur = hp.tfrFundTotalEur;
    }
    if (latestLeaveBalances === null && hp.leaveBalances) {
      latestLeaveBalances = hp.leaveBalances;
    }
    if (latestPartTimePct === null && typeof hp.partTimePct === 'number') {
      latestPartTimePct = hp.partTimePct;
    }
    if (latestTfrFundTotalEur !== null && latestLeaveBalances !== null && latestPartTimePct !== null) {
      break;
    }
  }

  const startingTfrCapital =
    profile.fondoPensioneBalanceEur > 0
      ? profile.fondoPensioneBalanceEur
      : latestTfrFundTotalEur ?? 0;

  let simMontante = currentEstimatedInpsMontanteEur;
  let simActiveBalance = startingTfrCapital;
  let simFondoAlt = startingTfrCapital;
  let simAziendaAlt = startingTfrCapital;

  // If user didn't enter TFR balance yet, avoid over-projecting unknown past TFR, start from current value (0 or entered/payslip)
  const projectionSeries: WorkProjectionPoint[] = [];

  for (let yr = currentYear; yr <= horizonEndYear; yr++) {
    const step = yr - currentYear;
    const age = currentAge + step;
    const contribYears = Math.round((totalContributiveYearsToday + step) * 10) / 10;
    const projRal = Math.round(baseRalForMontante * Math.pow(1 + salaryGrowthRate, step));
    const projNetAnnual = estimateItalianNetAnnualFromGrossPension(projRal * (1 - 0.0919)); // approx employee net
    const projMonthlyNet = Math.round((projNetAnnual / profile.mensilitaCount) * 100) / 100;

    if (step > 0) {
      simMontante = simMontante * (1 + pilGrowthRate) + projRal * inpsRate;
      const tfrYear = projRal * 0.0691;
      const extraYear = projRal * (profile.fondoPensioneExtraPct / 100);
      const activeYield =
        profile.tfrDestination === 'fondo_pensione' ? fundYieldRate : aziendaTfrRate;
      simActiveBalance =
        simActiveBalance * (1 + activeYield) +
        tfrYear +
        (profile.tfrDestination === 'fondo_pensione' ? extraYear : 0);

      simFondoAlt =
        simFondoAlt * (1 + fundYieldRate) +
        tfrYear +
        extraYear +
        (profile.fondoPensioneExtraPct > 0 ? projRal * 0.01 : 0); // employer match incentive if contributing
      simAziendaAlt = simAziendaAlt * (1 + aziendaTfrRate) + tfrYear;
    }

    const coeff = getInpsTransformCoefficient(age);
    const grossAnnualPension = simMontante * coeff;
    const netAnnualPension = estimateItalianNetAnnualFromGrossPension(grossAnnualPension);
    const monthlyGrossPension = Math.round((grossAnnualPension / 13) * 100) / 100;
    const monthlyNetPension = Math.round((netAnnualPension / 13) * 100) / 100;

    // Integrative pension / TFR drawdown (~4.5% net conversion factor / 12 months, after ~11% tax)
    const taxFactor = profile.tfrDestination === 'fondo_pensione' ? 0.89 : 0.77;
    const monthlyIntegrative = Math.round(((simActiveBalance * taxFactor * 0.045) / 12) * 100) / 100;
    const monthlyTotalNet = Math.round((monthlyNetPension + monthlyIntegrative) * 100) / 100;
    const replacementRatePct =
      projMonthlyNet > 0 ? Math.round((monthlyTotalNet / projMonthlyNet) * 1000) / 10 : 0;

    projectionSeries.push({
      year: yr,
      age,
      contributiveYears: contribYears,
      projectedRalEur: projRal,
      projectedMonthlyNetEur: projMonthlyNet,
      inpsMontanteEur: Math.round(simMontante),
      tfrOrFundBalanceEur: Math.round(simActiveBalance),
      fondoAltBalanceEur: Math.round(simFondoAlt),
      aziendaAltBalanceEur: Math.round(simAziendaAlt),
      estimatedMonthlyPensionInpsGrossEur: monthlyGrossPension,
      estimatedMonthlyPensionInpsNetEur: monthlyNetPension,
      estimatedMonthlyIntegrativeEur: monthlyIntegrative,
      estimatedMonthlyPensionTotalNetEur: monthlyTotalNet,
      replacementRatePct,
    });
  }

  const findPointByYear = (yr: number): WorkProjectionPoint | null =>
    projectionSeries.find((p) => p.year === yr) || projectionSeries[projectionSeries.length - 1] || null;

  const targetProjection = findPointByYear(targetRetirementYear);
  const earlyPoint = findPointByYear(earlyRetirementYear);
  const oldAgePoint = findPointByYear(oldAgeRetirementYear);
  const age69Point = findPointByYear(Math.min(horizonEndYear, profile.birthYear + 69));

  const scenarios: WorkScenarioComparison[] = [];
  if (earlyPoint) {
    scenarios.push({
      id: 'anticipata',
      label: `Anticipata (${earlyPoint.age} anni)`,
      age: earlyPoint.age,
      year: earlyPoint.year,
      contributiveYears: earlyPoint.contributiveYears,
      inpsMontanteEur: earlyPoint.inpsMontanteEur,
      tfrOrFundEur: earlyPoint.tfrOrFundBalanceEur,
      monthlyInpsNetEur: earlyPoint.estimatedMonthlyPensionInpsNetEur,
      monthlyIntegrativeNetEur: earlyPoint.estimatedMonthlyIntegrativeEur,
      monthlyTotalNetEur: earlyPoint.estimatedMonthlyPensionTotalNetEur,
      replacementRatePct: earlyPoint.replacementRatePct,
      note:
        profile.gender === 'F'
          ? 'Requisito ordinario 41 anni e 10 mesi di contributi'
          : 'Requisito ordinario 42 anni e 10 mesi di contributi',
    });
  }
  if (oldAgePoint) {
    scenarios.push({
      id: 'vecchiaia',
      label: `Vecchiaia (${oldAgePoint.age} anni)`,
      age: oldAgePoint.age,
      year: oldAgePoint.year,
      contributiveYears: oldAgePoint.contributiveYears,
      inpsMontanteEur: oldAgePoint.inpsMontanteEur,
      tfrOrFundEur: oldAgePoint.tfrOrFundBalanceEur,
      monthlyInpsNetEur: oldAgePoint.estimatedMonthlyPensionInpsNetEur,
      monthlyIntegrativeNetEur: oldAgePoint.estimatedMonthlyIntegrativeEur,
      monthlyTotalNetEur: oldAgePoint.estimatedMonthlyPensionTotalNetEur,
      replacementRatePct: oldAgePoint.replacementRatePct,
      note: 'Pensione di vecchiaia standard (minimo 20 anni di contributi)',
    });
  }
  if (targetProjection && targetProjection.age !== 67 && targetProjection.age !== earlyPoint?.age) {
    scenarios.push({
      id: 'target',
      label: `Tuo Target (${targetProjection.age} anni)`,
      age: targetProjection.age,
      year: targetProjection.year,
      contributiveYears: targetProjection.contributiveYears,
      inpsMontanteEur: targetProjection.inpsMontanteEur,
      tfrOrFundEur: targetProjection.tfrOrFundBalanceEur,
      monthlyInpsNetEur: targetProjection.estimatedMonthlyPensionInpsNetEur,
      monthlyIntegrativeNetEur: targetProjection.estimatedMonthlyIntegrativeEur,
      monthlyTotalNetEur: targetProjection.estimatedMonthlyPensionTotalNetEur,
      replacementRatePct: targetProjection.replacementRatePct,
      note: 'Età obiettivo impostata nel tuo profilo previdenziale',
    });
  } else if (age69Point && age69Point.age > 67) {
    scenarios.push({
      id: 'fondo_plus',
      label: `Fondo Integrativo @${oldAgeRetirementAge}`,
      age: oldAgePoint?.age ?? 67,
      year: oldAgePoint?.year ?? oldAgeRetirementYear,
      contributiveYears: oldAgePoint?.contributiveYears ?? totalContributiveYearsToday,
      inpsMontanteEur: oldAgePoint?.inpsMontanteEur ?? 0,
      tfrOrFundEur: oldAgePoint?.fondoAltBalanceEur ?? 0,
      monthlyInpsNetEur: oldAgePoint?.estimatedMonthlyPensionInpsNetEur ?? 0,
      monthlyIntegrativeNetEur: Math.round(
        (((oldAgePoint?.fondoAltBalanceEur ?? 0) * 0.89 * 0.045) / 12) * 100
      ) / 100,
      monthlyTotalNetEur: Math.round(
        ((oldAgePoint?.estimatedMonthlyPensionInpsNetEur ?? 0) +
          ((oldAgePoint?.fondoAltBalanceEur ?? 0) * 0.89 * 0.045) / 12) *
          100
      ) / 100,
      replacementRatePct:
        oldAgePoint && oldAgePoint.projectedMonthlyNetEur > 0
          ? Math.round(
              (((oldAgePoint.estimatedMonthlyPensionInpsNetEur +
                ((oldAgePoint.fondoAltBalanceEur * 0.89 * 0.045) / 12)) /
                oldAgePoint.projectedMonthlyNetEur) *
                1000)
            ) / 10
          : 0,
      note: `TFR + 1% in Fondo Pensione al ${profile.expectedFundYieldPct.toFixed(1)}% annuo`,
    });
  }

  return {
    currentYear,
    currentAge,
    yearsWorkedSinceStart,
    totalContributiveYearsToday,
    earlyRetirementRequiredYears,
    earlyRetirementAge,
    earlyRetirementYear,
    oldAgeRetirementAge,
    oldAgeRetirementYear,
    targetRetirementYear,
    inpsMontanteSource,
    currentEstimatedInpsMontanteEur,
    currentRalEur,
    startingRalEur,
    totalRalGrowthEur,
    totalRalGrowthPct,
    ralCagrPct,
    latestMonthlyNetEur,
    avgMonthlyNet12mEur,
    totalPayslipNetSumEur,
    totalPayslipGrossSumEur,
    totalPayslipIrpefSumEur,
    totalPayslipInpsSumEur,
    totalPayslipTfrSumEur,
    effectiveTaxAndInpsPct,
    estimatedAnnualTfrEur: Math.round(baseRalForMontante * 0.0691),
    estimatedAnnualInpsTotalEur: Math.round(baseRalForMontante * inpsRate),
    latestTfrFundTotalEur,
    latestLeaveBalances,
    latestPartTimePct,
    targetProjection,
    monthlySeries,
    annualSeries,
    projectionSeries,
    scenarios,
  };
}
