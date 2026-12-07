import {
  HomeArticleRecord,
  WorkCareerProfile,
  WorkHolderId,
  WorkLockableProfileField,
  WorkPayslipEntry,
  WorkPayslipFixedElement,
  WorkPayslipLeaveBalance,
  WorkPayslipLineItem,
  WorkPayslipLineKind,
  WorkProfileFieldLock,
  WorkRalHistoryItem,
} from '../types/home';
import {
  detectPayslipHolderFromText,
  extractCertificazioneUnicaMetadata,
  formatCedolinoHolderLabel,
  formatSlashDateParts,
  getOfficialCareerDocKind,
  isCorruptedPayslipCompanyLabel,
  ITALIAN_MONTHS,
  ITALIAN_MONTHS_SHORT,
  looksLikeCertificazioneUnicaText,
  OfficialCareerDocKind,
  parsePayslipDocumentText,
} from './recurringDocuments';

export const SYSTEM_ROOM_LAVORO = '__lavoro__';
export const CURRENT_PAYSLIP_DEEP_VERSION = 9;
export const CURRENT_OFFICIAL_CAREER_SYNC_VERSION = 3;

export function payslipNeedsDeepUpgrade(p: WorkPayslipEntry): boolean {
  if ((p.deepVersion || 0) < CURRENT_PAYSLIP_DEEP_VERSION) return true;
  if (
    typeof p.mealVouchersTotalEur === 'number' &&
    p.mealVouchersTotalEur > 0 &&
    p.mealVouchersTotalEur <= 15 &&
    (!p.mealVouchersCount || p.mealVouchersCount >= 2)
  ) {
    return true;
  }
  if (
    typeof p.grossPayEur === 'number' &&
    p.grossPayEur > 1000 &&
    p.lineItems?.some(
      (li) =>
        /^stipendio$/i.test(li.description.trim()) &&
        typeof li.competenzeEur === 'number' &&
        li.competenzeEur < 1000 &&
        li.competenzeEur < p.grossPayEur! * 0.45
    )
  ) {
    return true;
  }
  if (
    isCorruptedPayslipCompanyLabel(p.company) ||
    p.lineItems?.some((li) =>
      /^(?:totale\s*totale|lav\.?\s*dip\.?|n\.?\s*gg\.?\s*detr\.)|\b(?:figli|coniuge|imp\.?\s*lorda|detraz\.?\s*mese|dati\s+fiscali|altri\s+dati)\b/i.test(
        li.description.trim()
      )
    )
  ) {
    return true;
  }
  if (
    !p.specialTag &&
    p.lineItems?.some(
      (li) =>
        li.kind === 'competenza' &&
        /\b(?:tredicesim[ao]|13[\s°ª^]*(?:ma|esim[ao])\s*mens|gratifica\s+natalizia)\b/i.test(
          li.description
        ) &&
        !/\b(?:rate[oi]|accant|matur)\b/i.test(li.description)
    ) &&
    !p.lineItems?.some(
      (li) =>
        li.kind === 'competenza' &&
        /\b(?:stipendio|paga\s+base|retribuzione\s+ordinaria)\b/i.test(li.description)
    )
  ) {
    return true;
  }
  return false;
}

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
      contractType: 'pa',
      ccnlName: 'Istruzione e Ricerca (Scuola Media)',
      companyName: 'Ministero Istruzione e Merito (NoiPA)',
      currentLevel: 'Docente di Ruolo',
      mensilitaCount: 13,
      tfrDestination: 'inps_tesoreria',
      fondoPensioneName: '',
      fondoPensioneBalanceEur: 0,
      fondoPensioneExtraPct: 0,
      expectedSalaryGrowthPct: 2.2,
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
          taxableIrpefEur: sanitizeOptionalMoney(item.taxableIrpefEur),
          inpsWorkerEur: sanitizeOptionalMoney(item.inpsWorkerEur),
          irpefPaidEur: sanitizeOptionalMoney(item.irpefPaidEur),
          regionalSurtaxEur: sanitizeOptionalMoney(item.regionalSurtaxEur),
          municipalSurtaxEur: sanitizeOptionalMoney(item.municipalSurtaxEur),
          irpefGrossEur: sanitizeOptionalMoney(item.irpefGrossEur),
          irpefDeductionsEur: sanitizeOptionalMoney(item.irpefDeductionsEur),
          trattamentoIntegrativoEur: sanitizeOptionalMoney(item.trattamentoIntegrativoEur),
          tfrAccruedAziendaEur: sanitizeOptionalMoney(item.tfrAccruedAziendaEur),
          tfrAccruedFondoEur: sanitizeOptionalMoney(item.tfrAccruedFondoEur),
          welfareBenefitEur: sanitizeOptionalMoney(item.welfareBenefitEur),
          healthFundEur: sanitizeOptionalMoney(item.healthFundEur),
          workedDays: sanitizeOptionalMoney(item.workedDays),
          sourceDocId: item.sourceDocId ? String(item.sourceDocId).trim().slice(0, 80) : undefined,
          company: item.company ? String(item.company).trim().slice(0, 60) : undefined,
          level: item.level ? String(item.level).trim().slice(0, 40) : undefined,
          notes: item.notes ? String(item.notes).trim().slice(0, 120) : undefined,
        };
      })
      .filter((x): x is WorkRalHistoryItem => Boolean(x))
      .sort((a, b) => a.year - b.year);

    const isRobertaLegacyPlaceholder =
      holder === 'roberta' &&
      !parsed.fondoSourceDocId &&
      (!parsed.ccnlName || parsed.ccnlName === 'Commercio / Terziario') &&
      (!parsed.companyName || parsed.companyName.trim() === '');

    const mensilitaRaw = Number(parsed.mensilitaCount);
    const mensilitaCount: 12 | 13 | 14 =
      isRobertaLegacyPlaceholder && mensilitaRaw === 14
        ? 13
        : mensilitaRaw === 12 || mensilitaRaw === 14
          ? mensilitaRaw
          : 13;

    const contractRaw = parsed.contractType;
    const contractType: WorkCareerProfile['contractType'] = isRobertaLegacyPlaceholder
      ? 'pa'
      : contractRaw === 'determinato' ||
          contractRaw === 'pa' ||
          contractRaw === 'apprendistato' ||
          contractRaw === 'autonomo'
        ? contractRaw
        : 'indeterminato';

    const tfrRaw = parsed.tfrDestination;
    const tfrDestination: WorkCareerProfile['tfrDestination'] =
      isRobertaLegacyPlaceholder && (tfrRaw === 'azienda' || !tfrRaw)
        ? 'inps_tesoreria'
        : tfrRaw === 'inps_tesoreria' || tfrRaw === 'fondo_pensione'
          ? tfrRaw
          : 'azienda';

    const syncedCareerDocIds = Array.isArray(parsed.syncedCareerDocIds)
      ? parsed.syncedCareerDocIds
          .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
          .slice(-30)
      : undefined;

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
      inpsTotalContributiveYears:
        typeof parsed.inpsTotalContributiveYears === 'number' &&
        Number.isFinite(parsed.inpsTotalContributiveYears) &&
        parsed.inpsTotalContributiveYears > 0
          ? sanitizeFiniteNumber(parsed.inpsTotalContributiveYears, 0, 0, 55)
          : undefined,
      inpsMontanteRefDate:
        typeof parsed.inpsMontanteRefDate === 'string' && parsed.inpsMontanteRefDate.trim()
          ? parsed.inpsMontanteRefDate.trim().slice(0, 20)
          : undefined,
      inpsSourceDocId:
        typeof parsed.inpsSourceDocId === 'string' && parsed.inpsSourceDocId.trim()
          ? parsed.inpsSourceDocId.trim().slice(0, 80)
          : undefined,
      inpsSourceDocLabel:
        typeof parsed.inpsSourceDocLabel === 'string' && parsed.inpsSourceDocLabel.trim()
          ? parsed.inpsSourceDocLabel.trim().slice(0, 80)
          : undefined,
      cuTfrAziendaEur: sanitizeOptionalMoney(parsed.cuTfrAziendaEur),
      cuTfrRefYear:
        typeof parsed.cuTfrRefYear === 'number' &&
        Number.isFinite(parsed.cuTfrRefYear) &&
        parsed.cuTfrRefYear >= 1990 &&
        parsed.cuTfrRefYear <= 2060
          ? Math.round(parsed.cuTfrRefYear)
          : undefined,
      cuTfrSourceDocId:
        typeof parsed.cuTfrSourceDocId === 'string' && parsed.cuTfrSourceDocId.trim()
          ? parsed.cuTfrSourceDocId.trim().slice(0, 80)
          : undefined,
      cuTfrSourceDocLabel:
        typeof parsed.cuTfrSourceDocLabel === 'string' && parsed.cuTfrSourceDocLabel.trim()
          ? parsed.cuTfrSourceDocLabel.trim().slice(0, 80)
          : undefined,
      contractType,
      ccnlName: isRobertaLegacyPlaceholder
        ? def.ccnlName
        : typeof parsed.ccnlName === 'string' && parsed.ccnlName.trim()
          ? parsed.ccnlName.trim().slice(0, 60)
          : def.ccnlName,
      companyName:
        typeof parsed.companyName === 'string' && parsed.companyName.trim()
          ? parsed.companyName.trim().slice(0, 60)
          : def.companyName,
      currentLevel:
        typeof parsed.currentLevel === 'string' && parsed.currentLevel.trim()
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
      fondoSourceDocId:
        typeof parsed.fondoSourceDocId === 'string' && parsed.fondoSourceDocId.trim()
          ? parsed.fondoSourceDocId.trim().slice(0, 80)
          : undefined,
      fondoSourceDocLabel:
        typeof parsed.fondoSourceDocLabel === 'string' && parsed.fondoSourceDocLabel.trim()
          ? parsed.fondoSourceDocLabel.trim().slice(0, 80)
          : undefined,
      syncedCareerDocIds:
        syncedCareerDocIds && syncedCareerDocIds.length > 0 ? syncedCareerDocIds : undefined,
      officialCareerSyncVersion:
        typeof parsed.officialCareerSyncVersion === 'number' &&
        Number.isFinite(parsed.officialCareerSyncVersion)
          ? Math.round(parsed.officialCareerSyncVersion)
          : undefined,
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
  const cleanSyncedIds = Array.isArray(profile.syncedCareerDocIds)
    ? Array.from(new Set(profile.syncedCareerDocIds.filter((s) => s.trim()))).slice(-30)
    : undefined;
  const cleanProfile: WorkCareerProfile = {
    ...profile,
    ccnlName: profile.ccnlName?.trim().slice(0, 60) || undefined,
    companyName: profile.companyName?.trim().slice(0, 60) || undefined,
    currentLevel: profile.currentLevel?.trim().slice(0, 40) || undefined,
    fondoPensioneName: profile.fondoPensioneName?.trim().slice(0, 60) || undefined,
    inpsTotalContributiveYears:
      typeof profile.inpsTotalContributiveYears === 'number' &&
      Number.isFinite(profile.inpsTotalContributiveYears) &&
      profile.inpsTotalContributiveYears > 0
        ? Math.round(profile.inpsTotalContributiveYears * 100) / 100
        : undefined,
    inpsMontanteRefDate: profile.inpsMontanteRefDate?.trim().slice(0, 20) || undefined,
    inpsSourceDocId: profile.inpsSourceDocId?.trim().slice(0, 80) || undefined,
    inpsSourceDocLabel: profile.inpsSourceDocLabel?.trim().slice(0, 80) || undefined,
    cuTfrAziendaEur: sanitizeOptionalMoney(profile.cuTfrAziendaEur),
    cuTfrRefYear:
      typeof profile.cuTfrRefYear === 'number' &&
      Number.isFinite(profile.cuTfrRefYear) &&
      profile.cuTfrRefYear >= 1990 &&
      profile.cuTfrRefYear <= 2060
        ? Math.round(profile.cuTfrRefYear)
        : undefined,
    cuTfrSourceDocId: profile.cuTfrSourceDocId?.trim().slice(0, 80) || undefined,
    cuTfrSourceDocLabel: profile.cuTfrSourceDocLabel?.trim().slice(0, 80) || undefined,
    fondoSourceDocId: profile.fondoSourceDocId?.trim().slice(0, 80) || undefined,
    fondoSourceDocLabel: profile.fondoSourceDocLabel?.trim().slice(0, 80) || undefined,
    syncedCareerDocIds: cleanSyncedIds && cleanSyncedIds.length > 0 ? cleanSyncedIds : undefined,
    officialCareerSyncVersion:
      typeof profile.officialCareerSyncVersion === 'number' &&
      Number.isFinite(profile.officialCareerSyncVersion)
        ? Math.round(profile.officialCareerSyncVersion)
        : undefined,
    ralHistory: sortedHistory.map((r) => ({
      year: Math.round(r.year),
      ralEur: Math.round(r.ralEur * 100) / 100,
      ...(typeof r.netAnnualEur === 'number' && Number.isFinite(r.netAnnualEur)
        ? { netAnnualEur: Math.round(r.netAnnualEur * 100) / 100 }
        : {}),
      ...(typeof r.taxableIrpefEur === 'number' && Number.isFinite(r.taxableIrpefEur)
        ? { taxableIrpefEur: Math.round(r.taxableIrpefEur * 100) / 100 }
        : {}),
      ...(typeof r.inpsWorkerEur === 'number' && Number.isFinite(r.inpsWorkerEur)
        ? { inpsWorkerEur: Math.round(r.inpsWorkerEur * 100) / 100 }
        : {}),
      ...(typeof r.irpefPaidEur === 'number' && Number.isFinite(r.irpefPaidEur)
        ? { irpefPaidEur: Math.round(r.irpefPaidEur * 100) / 100 }
        : {}),
      ...(typeof r.regionalSurtaxEur === 'number' && Number.isFinite(r.regionalSurtaxEur)
        ? { regionalSurtaxEur: Math.round(r.regionalSurtaxEur * 100) / 100 }
        : {}),
      ...(typeof r.municipalSurtaxEur === 'number' && Number.isFinite(r.municipalSurtaxEur)
        ? { municipalSurtaxEur: Math.round(r.municipalSurtaxEur * 100) / 100 }
        : {}),
      ...(typeof r.irpefGrossEur === 'number' && Number.isFinite(r.irpefGrossEur)
        ? { irpefGrossEur: Math.round(r.irpefGrossEur * 100) / 100 }
        : {}),
      ...(typeof r.irpefDeductionsEur === 'number' && Number.isFinite(r.irpefDeductionsEur)
        ? { irpefDeductionsEur: Math.round(r.irpefDeductionsEur * 100) / 100 }
        : {}),
      ...(typeof r.tfrAccruedAziendaEur === 'number' && Number.isFinite(r.tfrAccruedAziendaEur)
        ? { tfrAccruedAziendaEur: Math.round(r.tfrAccruedAziendaEur * 100) / 100 }
        : {}),
      ...(typeof r.tfrAccruedFondoEur === 'number' && Number.isFinite(r.tfrAccruedFondoEur)
        ? { tfrAccruedFondoEur: Math.round(r.tfrAccruedFondoEur * 100) / 100 }
        : {}),
      ...(typeof r.welfareBenefitEur === 'number' && Number.isFinite(r.welfareBenefitEur)
        ? { welfareBenefitEur: Math.round(r.welfareBenefitEur * 100) / 100 }
        : {}),
      ...(typeof r.healthFundEur === 'number' && Number.isFinite(r.healthFundEur)
        ? { healthFundEur: Math.round(r.healthFundEur * 100) / 100 }
        : {}),
      ...(typeof r.workedDays === 'number' && Number.isFinite(r.workedDays)
        ? { workedDays: Math.round(r.workedDays) }
        : {}),
      ...(r.sourceDocId?.trim() ? { sourceDocId: r.sourceDocId.trim().slice(0, 80) } : {}),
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

function sanitizeLineKind(raw: unknown): WorkPayslipLineKind | undefined {
  if (
    raw === 'competenza' ||
    raw === 'trattenuta' ||
    raw === 'ticket' ||
    raw === 'informativa'
  ) {
    return raw;
  }
  return undefined;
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
    const informativeEur = sanitizeOptionalMoney(li.informativeEur);
    if (
      competenzeEur === undefined &&
      trattenuteEur === undefined &&
      informativeEur === undefined
    ) {
      continue;
    }
    const code = li.code ? String(li.code).trim().slice(0, 14) : undefined;
    const quantityOrBase = li.quantityOrBase
      ? String(li.quantityOrBase).trim().slice(0, 32)
      : undefined;
    const kind = sanitizeLineKind(li.kind);
    out.push({
      ...(code ? { code } : {}),
      description,
      ...(quantityOrBase ? { quantityOrBase } : {}),
      ...(competenzeEur !== undefined ? { competenzeEur } : {}),
      ...(trattenuteEur !== undefined ? { trattenuteEur } : {}),
      ...(kind ? { kind } : {}),
      ...(informativeEur !== undefined ? { informativeEur } : {}),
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
        mealVouchersCount: sanitizeOptionalMoney(p.mealVouchersCount),
        mealVoucherUnitEur: sanitizeOptionalMoney(p.mealVoucherUnitEur),
        mealVouchersTotalEur: sanitizeOptionalMoney(p.mealVouchersTotalEur),
        trattamentoIntegrativoOrUltDetrEur: sanitizeOptionalMoney(
          p.trattamentoIntegrativoOrUltDetrEur
        ),
        empHealthFundName: p.empHealthFundName
          ? String(p.empHealthFundName).trim().slice(0, 50)
          : undefined,
        empHealthFundEur: sanitizeOptionalMoney(p.empHealthFundEur),
        ytdGrossEur: sanitizeOptionalMoney(p.ytdGrossEur),
        ytdInpsEur: sanitizeOptionalMoney(p.ytdInpsEur),
        ytdIrpefEur: sanitizeOptionalMoney(p.ytdIrpefEur),
        birthYear:
          typeof p.birthYear === 'number' && p.birthYear >= 1945 && p.birthYear <= 2012
            ? Math.round(p.birthYear)
            : undefined,
        gender: p.gender === 'M' || p.gender === 'F' ? p.gender : undefined,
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
  const mealVouchersCount = sanitizeOptionalMoney(entry.mealVouchersCount);
  const mealVoucherUnitEur = sanitizeOptionalMoney(entry.mealVoucherUnitEur);
  const mealVouchersTotalEur = sanitizeOptionalMoney(entry.mealVouchersTotalEur);
  const trattamentoIntegrativoOrUltDetrEur = sanitizeOptionalMoney(
    entry.trattamentoIntegrativoOrUltDetrEur
  );
  const empHealthFundName = entry.empHealthFundName?.trim().slice(0, 50) || undefined;
  const empHealthFundEur = sanitizeOptionalMoney(entry.empHealthFundEur);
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
    mealVouchersCount,
    mealVoucherUnitEur,
    mealVouchersTotalEur,
    trattamentoIntegrativoOrUltDetrEur,
    empHealthFundName,
    empHealthFundEur,
    ytdGrossEur,
    ytdInpsEur,
    ytdIrpefEur,
    birthYear:
      typeof entry.birthYear === 'number' && entry.birthYear >= 1945 && entry.birthYear <= 2012
        ? Math.round(entry.birthYear)
        : undefined,
    gender: entry.gender === 'M' || entry.gender === 'F' ? entry.gender : undefined,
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
    entry.specialTag === 'Tredicesima' || month === 13
      ? `Cedolino Tredicesima ${year}`
      : entry.specialTag === 'Quattordicesima' || month === 14
        ? `Cedolino Quattordicesima ${year}`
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
    specs: `L:${(grossPayEur ?? 0).toFixed(0)}|N:${netPayEur.toFixed(0)}|INPS:${(inpsWorkerEur ?? 0).toFixed(0)}|IRPEF:${(irpefPaidEur ?? 0).toFixed(0)}|TKT:${(mealVouchersTotalEur ?? 0).toFixed(0)}`.slice(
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
  mealVouchersCount?: number;
  mealVoucherUnitEur?: number;
  mealVouchersTotalEur?: number;
  trattamentoIntegrativoOrUltDetrEur?: number;
  empHealthFundName?: string;
  empHealthFundEur?: number;
  ytdGrossEur?: number;
  ytdInpsEur?: number;
  ytdIrpefEur?: number;
  birthYear?: number;
  gender?: 'M' | 'F';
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
  const matches =
    line.match(
      /(?<![\d.,])(?:\d{1,3}(?:\.\d{3})+,\d{2}|\d{1,6},\d{2}|\d{1,3}(?:,\d{3})+\.\d{2}|\d{1,6}\.\d{2})(?!\d)/g
    ) || [];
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
  const matches =
    line.match(/-?\b\d{1,4}(?:\.\d{3})*(?:,\d{1,4})\b|-?\b\d{1,5}\.\d{1,4}\b|-?\b\d{1,4}\b/g) ||
    [];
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

function stripDiacriticsPreserveLen(s: string): string {
  return s.replace(/[àáâãäå]/gi, 'a').replace(/[èéêë]/gi, 'e').replace(/[ìíîï]/gi, 'i').replace(/[òóôõö]/gi, 'o').replace(/[ùúûü]/gi, 'u');
}

function pickLabeledValueAdjacent(
  lines: string[],
  patterns: RegExp[],
  options: {
    minEur: number;
    maxEur: number;
    excludePatterns?: RegExp[];
    allowBefore?: boolean;
  }
): number | undefined {
  for (let pIdx = 0; pIdx < patterns.length; pIdx++) {
    const rx = patterns[pIdx];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const asciiLine = stripDiacriticsPreserveLen(line).toLowerCase();
      if (options.excludePatterns?.some((ex) => ex.test(asciiLine))) continue;
      const m = rx.exec(asciiLine);
      if (!m) continue;

      const after = line.slice(m.index + m[0].length, m.index + m[0].length + 46);
      // Stop right before another alphabetical label of 3+ chars so multi-column Zucchetti boxes never leak into each other
      const nextWordCut = after.match(/^([^A-Za-zÀ-ü]*(?:€|EUR)?[^A-Za-zÀ-ü]*)/i);
      const afterSlice = nextWordCut ? nextWordCut[1] : after;
      const afterNums = extractMoneyCandidatesFromLine(afterSlice).filter(
        (v) => v >= options.minEur && v <= options.maxEur
      );
      if (afterNums.length > 0) return afterNums[0];

      if (options.allowBefore) {
        const before = line.slice(Math.max(0, m.index - 34), m.index);
        const beforeNums = extractMoneyCandidatesFromLine(before).filter(
          (v) => v >= options.minEur && v <= options.maxEur
        );
        if (beforeNums.length > 0) return beforeNums[beforeNums.length - 1];
      }

      // Multi-line table header support (e.g. NoiPA / Zucchetti column header on line i, amount on line i+1)
      if (
        i + 1 < lines.length &&
        extractMoneyCandidatesFromLine(line).length === 0
      ) {
        const nextLine = lines[i + 1];
        const nextAscii = stripDiacriticsPreserveLen(nextLine).toLowerCase();
        if (!options.excludePatterns?.some((ex) => ex.test(nextAscii))) {
          const nextNums = extractMoneyCandidatesFromLine(nextLine).filter(
            (v) => v >= options.minEur && v <= options.maxEur
          );
          if (nextNums.length > 0) {
            if (nextNums.length === 1) return nextNums[0];
            const tailWords = line
              .slice(m.index + m[0].length)
              .replace(/[€\s:.\-–—/|()]/g, '');
            const headWords = line
              .slice(0, m.index)
              .replace(/[€\s:.\-–—/|()]/g, '');
            if (tailWords.length === 0) return nextNums[nextNums.length - 1];
            if (headWords.length === 0) return nextNums[0];
          }
        }
      }
    }
  }
  return undefined;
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
  // Check PA / NoiPA / Scuola BEFORE generic "tempo indeterminato" because tenured teachers' NoiPA payslips contain both
  if (
    /\bnoipa\b|\bpubblica\s*amministrazione\b|\bcomparto\s*(?:istruzione|scuola|funzioni)\b|\bministero\s+(?:dell['’]?\s*)?istruzione|\bistituto\s+comprensivo\b|\bpersonale\s+scolastico\b|\br\.?\s*p\.?\s*d\.?\b/.test(
      normAll
    )
  ) {
    return 'pa';
  }
  if (/\btempo\s*determinat[oa]\b|\bcontratto\s*(?:a\s*)?termine\b|\bscad\.?\s*contratto\b/.test(normAll)) {
    return 'determinato';
  }
  if (/\bapprendistat[oa]\b/.test(normAll)) {
    return 'apprendistato';
  }
  if (/\btempo\s*indeterminat[oa]\b|\bcontratto\s*indeterminat[oa]\b|\bindeterminat[oa]\b/.test(normAll)) {
    return 'indeterminato';
  }
  return undefined;
}

function detectCcnlFromText(rawCombined: string, normAll: string): string | undefined {
  const known: [RegExp, string][] = [
    [
      /\bscuola\s*(?:secondaria|media|primaria|infanzia)\b|\bcomparto\s*(?:istruzione|scuola)\b|\bistruzione\s*e\s*ricerca\b|\bistituto\s*comprensivo\b|\bdocent[ei]\b|\bnoipa\b.*\b(?:docent|istruz|scuola|r\.?p\.?d\.?)\b/,
      'Istruzione e Ricerca (Scuola)',
    ],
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
  return undefined;
}

function detectLevelFromText(rawCombined: string): string | undefined {
  const m = rawCombined.match(
    /(?:Livello(?:\s+Categoria)?|Liv\.?|Inquadramento|Fascia(?:\s+stipendiale)?)\s*[:\-]?\s*(?:LIV\.?\s*)?([A-Z0-9]{1,4}(?:°|\s*S|\s*Liv\.?)?(?:[\-\/]\d{1,2})?(?:\s*[A-Za-zÀ-ü]{0,14})?)/i
  );
  if (m) {
    const val = m[1]
      .split(/\s+(?:Qualifica|Mansione|Assunz|Data|Paga|Ore|Part)/i)[0]
      .trim();
    if (
      val &&
      val.length <= 28 &&
      !/^(?:di|del|dal|il|la|in|su|categoria|livello|liv|stipendiale)$/i.test(val)
    ) {
      return val;
    }
  }
  const docenteMatch = rawCombined.match(
    /\bQualifica\s*[:\-]?\s*(Docente(?:\s+(?:Scuola\s+)?(?:Secondaria(?:\s+[I1°]+\s*Grado)?|Media|di\s+Ruolo|Infanzia|Primaria))?|Insegnante(?:\s+[A-Za-zÀ-ü\s]{0,20})?)/i
  );
  if (docenteMatch) return docenteMatch[1].trim().slice(0, 36);
  const qualM = rawCombined.match(
    /\bQualifica\s*[:\-]?\s*(Quadro|Dirigente|Impiegat[oa](?:\s*[A-Z0-9°]{1,4})?|Operai[oa](?:\s*[A-Z0-9°]{1,4})?)/i
  );
  if (qualM) return qualM[1].trim().slice(0, 32);
  if (/\bdocent[ei]\b/i.test(rawCombined) && /\bnoipa\b|\bistituto\s+comprensivo\b/i.test(rawCombined)) {
    return 'Docente di Ruolo';
  }
  return undefined;
}

function detectHireDateFromText(rawCombined: string): { hireDate?: string; hireYear?: number } {
  const m = rawCombined.match(
    /(?:Data\s*(?:di\s*)?assunzione|Assunt[oa]\s*il|Data\s*inizio\s*rapporto|Immissione\s*in\s*ruolo|Decorrenza\s*giuridica)\s*[:\-]?\s*(\d{1,2})[\/\-.](\d{1,2})[\/\-.]((?:19|20)\d{2}|\d{2})/i
  );
  if (m) {
    const dd = m[1].padStart(2, '0');
    const mm = m[2].padStart(2, '0');
    const yrNum =
      m[3].length === 2
        ? Number(m[3]) >= 70
          ? 1900 + Number(m[3])
          : 2000 + Number(m[3])
        : Number(m[3]);
    if (yrNum >= 1965 && yrNum <= new Date().getFullYear() + 1) {
      return {
        hireDate: `${dd}/${mm}/${yrNum}`,
        hireYear: yrNum,
      };
    }
  }
  // Zucchetti compact hire date in TFR box: "DATA A.CO 13092021"
  const compactM = rawCombined.match(/\bDATA\s*A\.?\s*CO\s*[:\-]?\s*(\d{2})(\d{2})((?:19|20)\d{2})\b/i);
  if (compactM) {
    const yrNum = Number(compactM[3]);
    if (yrNum >= 1965 && yrNum <= new Date().getFullYear() + 1) {
      return {
        hireDate: `${compactM[1]}/${compactM[2]}/${yrNum}`,
        hireYear: yrNum,
      };
    }
  }
  return {};
}

function detectTfrDestinationAndFund(normAll: string, rawCombined: string): {
  tfrDestinationDetected?: WorkCareerProfile['tfrDestination'];
  fondoPensioneName?: string;
} {
  const knownFunds: [RegExp, string][] = [
    [/\bfondo\s*espero\b|\bespero\b/, 'Fondo Espero'],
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
    if (/tesoreria|inps|inpdap/i.test(val)) return { tfrDestinationDetected: 'inps_tesoreria' };
    if (/azienda/i.test(val)) return { tfrDestinationDetected: 'azienda' };
    if (val.length >= 3 && !/est|metasalute|sanitari/i.test(val)) {
      return { tfrDestinationDetected: 'fondo_pensione', fondoPensioneName: val.slice(0, 48) };
    }
  }
  if (
    /\btesoreria\s+inps\b|\bfondo\s+tesoreria\b|\bopera\s*(?:di\s*)?previdenza\b|\bex[\s\-]*inpdap\b|\bt\.?\s*f\.?\s*s\.?\b|\bgestione\s*dipendenti\s*pubblici\b/.test(
      normAll
    )
  ) {
    return { tfrDestinationDetected: 'inps_tesoreria' };
  }
  if (/\btfr\s*(?:in\s*)?azienda\b|\baccantonamento\s*tfr\b/.test(normAll)) {
    return { tfrDestinationDetected: 'azienda' };
  }
  return {};
}

function extractFixedElementsFromLines(lines: string[]): WorkPayslipFixedElement[] {
  const defs: [RegExp, string][] = [
    [/\bstipendio\s*tabellare\b|\btabellare\b/, 'Stipendio Tabellare'],
    [/\bpaga\s*base\b|\bminimo\s*tabellare\b|\bminimo\s*contrattuale\b|\bminimo\b/, 'Paga Base / Minimo'],
    [/\bi\.?\s*i\.?\s*s\.?\b|\bindennit[aà]\s*integrativa\s*speciale\b/, 'I.I.S. (Indennità Integrativa Speciale)'],
    [/\br\.?\s*p\.?\s*d\.?\b|\bretribuzione\s*professionale\s*docent|\bretrib\.?\s*prof\.?\s*doc/, 'R.P.D. (Retrib. Professionale Docenti)'],
    [/\bi\.?\s*v\.?\s*c\.?\b|\bindennit[aà]\s*vacanza\s*contrattuale\b/, 'I.V.C. (Vacanza Contrattuale)'],
    [/\bcontingenza\b/, 'Indennità di Contingenza'],
    [/\bsuperminimo\s*assorbibile\b/, 'Superminimo Assorbibile'],
    [/\bsuperminimo\s*non\s*assorbibile\b/, 'Superminimo Non Assorbibile'],
    [/\bsuperminimo\b|\bsuperm\./, 'Superminimo'],
    [/\bscatt[oi]\s*(?:di\s*)?anzianit|\bscatti\b|\bgradon[ei]\b|\bfascia\s*(?:di\s*)?anzianit|\bposizione\s*stipendiale\b/, 'Scatti / Fascia di Anzianità'],
    [/\be\.?\s*d\.?\s*r\.?\b|\belemento\s*distinto/, 'E.D.R.'],
    [/\bterzo\s*elemento\b/, 'Terzo Elemento'],
    [/\bindennit[aà]\s*(?:di\s*)?(?:funzione|ruolo|cassa|mensa|trasferta)/, 'Indennità Fissa'],
  ];
  const seen = new Set<string>();
  const out: WorkPayslipFixedElement[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const norm = line
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();

    // Zucchetti tabular header row: "MINIMO SCATTI SC.CONG. PR.PROD. SUPERM. ..." or "MINIMO 2370,33 SCATTI 64,86"
    if (/^minimo\b/.test(norm) && /\bscatti\b/.test(norm)) {
      const sameNums = extractMoneyCandidatesFromLine(line).filter((v) => v >= 1 && v <= 25_000);
      const nextNums =
        sameNums.length === 0 && i + 1 < lines.length
          ? extractMoneyCandidatesFromLine(lines[i + 1]).filter((v) => v >= 1 && v <= 25_000)
          : sameNums;
      if (nextNums.length > 0) {
        if (!seen.has('Paga Base / Minimo')) {
          seen.add('Paga Base / Minimo');
          out.push({ label: 'Paga Base / Minimo', amountEur: nextNums[0] });
        }
        if (nextNums.length >= 2 && !seen.has('Scatti di Anzianità')) {
          seen.add('Scatti di Anzianità');
          out.push({ label: 'Scatti di Anzianità', amountEur: nextNums[1] });
        }
        if (nextNums.length >= 3 && !seen.has('Superminimo')) {
          seen.add('Superminimo');
          out.push({ label: 'Superminimo', amountEur: nextNums[2] });
        }
        continue;
      }
    }

    if (/totale|progressiv|annu[oa]|residu|data\s+scatti/.test(norm)) continue;
    for (const [rx, label] of defs) {
      if (seen.has(label)) continue;
      if (!rx.test(norm)) continue;
      const nums = extractMoneyCandidatesFromLine(line).filter((v) => v >= 1 && v <= 25_000);
      if (nums.length > 0) {
        seen.add(label);
        out.push({ label, amountEur: nums[0] });
      }
    }
  }
  return out;
}

function extractLeaveCountersFromLines(lines: string[]): WorkPayslipLeaveBalance | undefined {
  const lb: WorkPayslipLeaveBalance = {};
  const assignCols = (
    prefix: 'ferie' | 'rol',
    nums: number[],
    normLine: string,
    isPar = false
  ) => {
    if (nums.length === 0) return;
    if (/\bore\b|\bh\.?\b/.test(normLine)) lb.unit = 'ore';
    else if (/\bgiorn[oi]\b|\bgg\.?\b/.test(normLine)) lb.unit = 'giorni';
    else if (isPar) lb.unit = 'ore';

    if (nums.length >= 4) {
      const [prev, mat, god, res] = nums.slice(-4);
      lb[`${prefix}Prev`] = prev;
      lb[`${prefix}Maturate`] = mat;
      lb[`${prefix}Godute`] = god;
      lb[`${prefix}Residuo`] = res;
    } else if (nums.length === 3) {
      const [a, b, c] = nums;
      // Zucchetti leaves "Godute" blank when 0: [A.prec, Spettanti, Saldo] where A + B ≈ C
      if (Math.abs(a + b - c) <= 0.1) {
        lb[`${prefix}Prev`] = a;
        lb[`${prefix}Maturate`] = b;
        lb[`${prefix}Godute`] = 0;
        lb[`${prefix}Residuo`] = c;
      } else {
        lb[`${prefix}Maturate`] = a;
        lb[`${prefix}Godute`] = b;
        lb[`${prefix}Residuo`] = c;
      }
    } else if (nums.length === 2) {
      lb[`${prefix}Maturate`] = nums[0];
      lb[`${prefix}Residuo`] = nums[1];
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
    const isFooterCounterContext =
      /residu|maturat|spett|a\.?\s*prec|anno\s*prec|saldo/.test(norm) ||
      extractAllDecNumbersFromLine(line).length >= 2;
    if (!isFooterCounterContext) continue;

    let nums = extractAllDecNumbersFromLine(line).filter((n) => n >= -200 && n <= 3000);
    if (nums.length === 0 && i + 1 < lines.length) {
      nums = extractAllDecNumbersFromLine(lines[i + 1]).filter((n) => n >= -200 && n <= 3000);
    }
    if (nums.length === 0) continue;

    if (/\bferie\b/.test(norm) && lb.ferieResiduo === undefined) {
      assignCols('ferie', nums, norm);
    } else if (
      (/\br\.?\s*o\.?\s*l\.?\b|\briduzione\s*orario\b|\bp\.?\s*a\.?\s*r\.?\b/.test(norm)) &&
      lb.rolResiduo === undefined
    ) {
      assignCols('rol', nums, norm, /\bp\.?\s*a\.?\s*r\.?\b/.test(norm));
    } else if (/\bex[\s\-]*festivit[aà]?\b|\bex[\s\-]*fest\.?\b/.test(norm) && lb.exFestResiduo === undefined) {
      lb.exFestResiduo = nums[nums.length - 1];
    }
  }

  return Object.keys(lb).length > 0 ? lb : undefined;
}

interface ParsedTicketFragment {
  code?: string;
  count?: number;
  unitEur?: number;
  totalEur?: number;
  rateLabel?: string;
  isUnitOnlyOrAmbiguous?: boolean;
  isExplicitUnitMention?: boolean;
}

const TICKET_KEYWORD_RX =
  /\bticket(?:\s*restaurant)?\b|\bbuon[oi]\s*(?:past|edenred|pellegrini|sodexo|pluxee|day)|\bindennit[aà]\s*mensa\b|\bedenred\b|\bsodexo\b|\bpluxee\b|\bday\s*tronik\b/;
const TICKET_EXCLUDE_RX =
  /\b(trattenut|recuper|addebit|storno|rimborso\s+ticket\s+non)\b/;
const TICKET_THRESHOLD_NOTE_RX =
  /\b(?:fino\s*a|limite|soglia|franchigia|massimale|esente\s+fino|esenzione)\b/;
const NON_TICKET_ADJACENT_ROW_RX =
  /\b(?:stipendio|paga\s*base|minimo|contingenza|superminimo|irpef|inps|f\.?\s*a\.?\s*p\.?|ivs|t\.?\s*f\.?\s*r\.?|t\.?\s*f\.?\s*s\.?|addiz|detraz|totale\s+(?:competenze|trattenute|netto)|netto\s+(?:a|da)\s+pagare|imponibile|trattenut|ferie|r\.?\s*o\.?\s*l\.?|p\.?\s*a\.?\s*r\.?|metasalute|cometa|espero)\b/;

function extractTicketFromTextFragment(
  rawLine: string,
  norm: string
): ParsedTicketFragment | null {
  if (!TICKET_KEYWORD_RX.test(norm)) return null;
  if (TICKET_EXCLUDE_RX.test(norm)) return null;

  const isExplicitUnitMention =
    /\b(?:valore(?:\s+(?:unitario|nominale))?|importo\s+unitario|cad\.?|cadauno|l['’]?uno|al\s+(?:giorno|ticket|buono))\b/.test(
      norm
    );
  const hasExplicitCountCue =
    /\b\d{1,2}\s*(?:gg\.?|giorn[oi]|buon[oi]|ticket|past[oi]|[×x*])\b/i.test(norm) ||
    /\b(?:n\.?|nr\.?|num\.?|q\.?\s*t[aà]\.?|quantit[aà]|spettant[ei]|maturat[ei]|erogat[ei])\s*[:=\-]?\s*\d{1,2}\b/i.test(
      norm
    );

  if (TICKET_THRESHOLD_NOTE_RX.test(norm) && !hasExplicitCountCue) {
    return null;
  }

  // Strip Zucchetti flags ("0 0 ") and leading 3-5 digit or alphanumeric item code ("2308 ")
  const withoutFlags = rawLine
    .replace(/^(?:[0-2]\s+){1,2}(?=[A-Z]?\d{2,5}\b)/, '')
    .trim();
  const codeM = withoutFlags.match(/^([A-Z]{1,3}\d{2,5}|\d{3,5}|0\d{2,4})\s+(?=[A-Za-zÀ-ü])/);
  const code = codeM ? codeM[1] : undefined;
  const bodyLine = codeM ? withoutFlags.slice(codeM[0].length).trim() : withoutFlags;

  // Mask timestamps (e.g. Zucchetti footer print clock "10:19:05"), dates, MM/YYYY periods, years, and percentages
  const scanLine = bodyLine
    .replace(/\b\d{1,2}:\d{2}(?::\d{2})?\b/g, ' ')
    .replace(/\b\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4}\b/g, ' ')
    .replace(/\b(?:0?[1-9]|1[0-2])[\/\-.]20[1-3]\d\b/g, ' ')
    .replace(/\b20[1-3]\d[\/\-.](?:0?[1-9]|1[0-2])\b/g, ' ')
    .replace(/\b20[1-3]\d\b/g, ' ')
    .replace(/\b\d+(?:[.,]\d+)?\s*%/g, ' ');

  let maskedScan = scanLine;

  // 1) High-precision unit / total numbers (3..5 decimals, e.g. "7,00000" or "147,000")
  let highDecUnit: number | undefined;
  const highDecTotals: number[] = [];
  maskedScan = maskedScan.replace(/\b(\d{1,5}[.,]\d{3,5})\b/g, (full) => {
    const val = Math.round(Number(full.replace(',', '.')) * 100) / 100;
    if (Number.isFinite(val)) {
      if (val >= 1.5 && val <= 20 && highDecUnit === undefined) {
        highDecUnit = val;
      } else if (val > 20 && val < 10_000) {
        highDecTotals.push(val);
      }
    }
    return ' ';
  });

  // 2) Standard 1- or 2-decimal monetary/quantity tokens (e.g. "147,00", "21,00", "7,00", "7,5")
  const twoDecTokens: number[] = [];
  maskedScan = maskedScan.replace(
    /(?<![\d.,])(\d{1,3}(?:\.\d{3})+,\d{1,2}|\d{1,5},\d{1,2}|\d{1,5}\.\d{2})(?!\d)/g,
    (full) => {
      const val = parseItalianEuroNumber(full);
      if (val !== null && val > 0 && val < 10_000) {
        twoDecTokens.push(val);
      }
      return ' ';
    }
  );

  // 3) Explicit multiplication syntax ("21 x 7", "21 × 7,00", "7,00 x 21")
  let multCount: number | undefined;
  let multUnit: number | undefined;
  const multM1 = scanLine.match(
    /\b(\d{1,2})\s*[×x*]\s*(?:€\s*)?(\d{1,2}(?:[.,]\d{1,5})?)\b/i
  );
  const multM2 = !multM1
    ? scanLine.match(
        /(?:€\s*)?(\d{1,2}(?:[.,]\d{1,5})?)\s*[×x*]\s*(\d{1,2})\b/i
      )
    : null;
  if (multM1) {
    const c = Number(multM1[1]);
    const u = Math.round(Number(multM1[2].replace(',', '.')) * 100) / 100;
    if (c >= 1 && c <= 35 && u >= 1.5 && u <= 20) {
      multCount = c;
      multUnit = u;
    }
  } else if (multM2) {
    const u = Math.round(Number(multM2[1].replace(',', '.')) * 100) / 100;
    const c = Number(multM2[2]);
    if (c >= 1 && c <= 35 && u >= 1.5 && u <= 20) {
      multCount = c;
      multUnit = u;
    }
  }

  // 4) Explicit integer euro mentions without decimals ("da 7 euro", "€ 7", "7 €", "valore 7")
  let explicitIntUnitEur: number | undefined;
  let explicitIntTotalEur: number | undefined;
  const applyExplicitIntAmount = (rawNum: string, allowTotal: boolean) => {
    const v = Number(rawNum);
    if (!Number.isFinite(v) || v <= 0 || v >= 10_000) return;
    if (v >= 2 && v <= 20 && explicitIntUnitEur === undefined) {
      explicitIntUnitEur = v;
    } else if (allowTotal && v > 20 && explicitIntTotalEur === undefined) {
      explicitIntTotalEur = v;
    }
  };
  maskedScan = maskedScan
    .replace(/(?:€|eur(?:o)?)\s*(\d{1,4})\b(?![.,]\d)/gi, (_m, n) => {
      applyExplicitIntAmount(n, true);
      return ' ';
    })
    .replace(/\b(\d{1,4})\s*(?:€|eur(?:o)?)\b/gi, (_m, n) => {
      applyExplicitIntAmount(n, true);
      return ' ';
    })
    .replace(
      /\bda\s+(?:€\s*)?(\d{1,2})\s*(?:€|eur(?:o)?|cad\.?|cadauno|l['’]?uno)?\b(?![.,]\d)/gi,
      (_m, n) => {
        applyExplicitIntAmount(n, false);
        return ' ';
      }
    )
    .replace(
      /\b(?:valore(?:\s+(?:unitario|nominale))?|importo(?:\s+unitario)?|quota)\s*[:=\-]?\s*(?:€\s*)?(\d{1,2})\b(?![.,]\d)/gi,
      (_m, n) => {
        applyExplicitIntAmount(n, false);
        return ' ';
      }
    );

  // 5) Count detection (tagged, labelled, or standalone integer 1..35)
  const taggedCountM = scanLine.match(
    /\b(\d{1,2})\s*(?:gg\.?|giorn[oi]|buon[oi](?:\s*past[oi])?|ticket(?:\s*past[oi])?|past[oi]|pz\.?|pezz[oi]|[×x*])\b/i
  );
  const labelledCountM = scanLine.match(
    /\b(?:n\.?|nr\.?|num\.?|numero|q\.?\s*t[aà]\.?|quantit[aà]|spettant[ei]|maturat[ei]|erogat[ei]|assegnat[ei]|riconosciut[ei]|totale\s+(?:buoni|ticket)|giorn[oi]|gg\.?)\s*[:=\-]?\s*(\d{1,2})(?:[.,]00)?\b/i
  );
  const explicitCountCandidate =
    multCount ??
    (taggedCountM ? Number(taggedCountM[1]) : undefined) ??
    (labelledCountM ? Number(labelledCountM[1]) : undefined);
  const explicitCount =
    explicitCountCandidate && explicitCountCandidate >= 1 && explicitCountCandidate <= 35
      ? explicitCountCandidate
      : undefined;

  const remainingInts = (maskedScan.match(/\b\d{1,2}\b/g) || [])
    .map((n) => Number(n))
    .filter((n) => Number.isFinite(n) && n >= 1 && n <= 35);

  let count = explicitCount;
  let unitEur = highDecUnit ?? multUnit ?? explicitIntUnitEur;

  if (!count && remainingInts.length === 1) {
    // Do not confuse a lone unit integer when unitEur isn't known yet unless it looks like day count (>15) or we already have unitEur
    if (unitEur !== undefined || twoDecTokens.length > 0 || remainingInts[0] > 15) {
      count = remainingInts[0];
    }
  } else if (!count && remainingInts.length >= 2 && unitEur === undefined) {
    // e.g. "TICKET PASTO 21 7" -> larger in 10..35 is count, 2..15 is unit
    const sortedInts = [...remainingInts].sort((a, b) => a - b);
    const possibleU = sortedInts.find((v) => v >= 2 && v <= 15);
    const possibleC = [...sortedInts].reverse().find((v) => v >= 1 && v <= 35 && v !== possibleU);
    if (possibleU && possibleC && possibleC > possibleU) {
      unitEur = possibleU;
      count = possibleC;
    }
  }

  const allAmounts = [
    ...twoDecTokens,
    ...highDecTotals,
    ...(explicitIntTotalEur ? [explicitIntTotalEur] : []),
  ];

  let totalEur: number | undefined;
  let isUnitOnlyOrAmbiguous = false;

  if (unitEur !== undefined) {
    // Check if a 2-decimal token holds integer days (e.g. Zucchetti "21,00")
    if (!count) {
      const twoDecCount = twoDecTokens.find(
        (v) =>
          v >= 1 &&
          v <= 35 &&
          Math.abs(v - Math.round(v)) < 0.01 &&
          Math.abs(v - unitEur!) > 0.05
      );
      if (twoDecCount) count = Math.round(twoDecCount);
    }

    if (count) {
      const matchingTotal = allAmounts.find(
        (v) =>
          v > 15 &&
          Math.abs(v - count! * unitEur!) <= Math.max(0.8, count! * 0.05)
      );
      totalEur = matchingTotal ?? Math.round(count * unitEur * 100) / 100;
    } else {
      const largeTotal = allAmounts.find((v) => v > 15 && v > unitEur! * 1.4);
      if (largeTotal) {
        totalEur = largeTotal;
        const implied = largeTotal / unitEur;
        if (
          Math.abs(implied - Math.round(implied)) <= 0.05 &&
          implied >= 1 &&
          implied <= 35
        ) {
          count = Math.round(implied);
        }
      } else {
        // Only unit price was present on this line (e.g. "7,00000" or "da € 7,00" with count elsewhere)
        totalEur = unitEur;
        isUnitOnlyOrAmbiguous = true;
      }
    }
  } else if (allAmounts.length >= 2) {
    const sorted = [...allAmounts].sort((a, b) => a - b);
    const smallUnit = sorted.find((v) => v >= 2 && v <= 15);
    const largeCandidate = sorted[sorted.length - 1];

    // Check explicit or tabular count * unit = total
    let matchedCount: number | undefined = count;
    if (!matchedCount) {
      matchedCount = sorted.find(
        (v) =>
          v >= 1 &&
          v <= 35 &&
          v !== smallUnit &&
          v !== largeCandidate &&
          Math.abs(v - Math.round(v)) < 0.01
      );
      if (matchedCount) matchedCount = Math.round(matchedCount);
    }

    if (
      smallUnit &&
      matchedCount &&
      largeCandidate > 15 &&
      Math.abs(smallUnit * matchedCount - largeCandidate) <= Math.max(1, matchedCount * 0.05)
    ) {
      unitEur = smallUnit;
      count = matchedCount;
      totalEur = largeCandidate;
    } else if (
      smallUnit &&
      !matchedCount &&
      largeCandidate > 20 &&
      Math.abs(largeCandidate / smallUnit - Math.round(largeCandidate / smallUnit)) <= 0.05 &&
      Math.round(largeCandidate / smallUnit) >= 2 &&
      Math.round(largeCandidate / smallUnit) <= 35
    ) {
      unitEur = smallUnit;
      count = Math.round(largeCandidate / smallUnit);
      totalEur = largeCandidate;
    } else if (
      smallUnit &&
      sorted.length === 2 &&
      Math.abs(largeCandidate - Math.round(largeCandidate)) < 0.01 &&
      largeCandidate >= 1 &&
      largeCandidate <= 35 &&
      (matchedCount === Math.round(largeCandidate) ||
        (!matchedCount && largeCandidate >= 10 && Math.abs(largeCandidate % smallUnit) > 0.05) ||
        (!matchedCount && largeCandidate >= 12))
    ) {
      // E.g. ["7,00", "21,00"] where 21,00 is quantity and 147,00 total was omitted!
      unitEur = smallUnit;
      count = Math.round(largeCandidate);
      totalEur = Math.round(unitEur * count * 100) / 100;
    } else if (smallUnit && count && count >= 2) {
      unitEur = smallUnit;
      totalEur =
        largeCandidate > 15 && Math.abs(largeCandidate - count * smallUnit) <= 1.5
          ? largeCandidate
          : Math.round(count * smallUnit * 100) / 100;
    } else {
      totalEur = largeCandidate;
      if (smallUnit && smallUnit !== largeCandidate) unitEur = smallUnit;
      if (matchedCount && !count) count = matchedCount;
    }
  } else if (allAmounts.length === 1) {
    const v = allAmounts[0];
    if (count && count >= 2) {
      if (v >= 2 && v <= 15) {
        // CRITICAL: with 21 vouchers and single decimal "7,00", 7,00 is the UNIT price -> total is 147,00!
        unitEur = v;
        totalEur = Math.round(count * v * 100) / 100;
      } else {
        totalEur = v;
        const impliedUnit = Math.round((totalEur / count) * 100) / 100;
        if (impliedUnit >= 2 && impliedUnit <= 15) unitEur = impliedUnit;
      }
    } else if (count === 1) {
      totalEur = v;
      if (v >= 2 && v <= 15) unitEur = v;
    } else if (v > 15) {
      totalEur = v;
    } else if (v >= 2 && v <= 15) {
      // Single small unit-sized value (e.g. "7,00") without count on this line -> mark ambiguous!
      unitEur = v;
      totalEur = v;
      isUnitOnlyOrAmbiguous = true;
    } else {
      totalEur = v;
    }
  }

  if (totalEur === undefined && count === undefined && unitEur === undefined) return null;

  if (totalEur === undefined && count && unitEur) {
    totalEur = Math.round(count * unitEur * 100) / 100;
  }

  const resolvedUnit = unitEur;
  const rateLabel =
    count && resolvedUnit
      ? `${count} × ${resolvedUnit.toFixed(2).replace('.', ',')} €`
      : count
        ? `${count} buoni`
        : resolvedUnit && !isUnitOnlyOrAmbiguous
          ? `${resolvedUnit.toFixed(2).replace('.', ',')} €/buono`
          : undefined;

  return {
    ...(code ? { code } : {}),
    count,
    unitEur: resolvedUnit,
    totalEur,
    rateLabel,
    isUnitOnlyOrAmbiguous: isUnitOnlyOrAmbiguous || isExplicitUnitMention,
    isExplicitUnitMention,
  };
}

function collectTicketFragmentsFromLines(lines: string[]): ParsedTicketFragment[] {
  const fragments: ParsedTicketFragment[] = [];
  const seenKeys = new Set<string>();

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const norm = rawLine.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    if (!TICKET_KEYWORD_RX.test(norm) || TICKET_EXCLUDE_RX.test(norm)) continue;

    let parsed = extractTicketFromTextFragment(rawLine, norm);

    // If current line missed count or total (or only saw an ambiguous small amount like "7,00"),
    // inspect immediate continuation lines (e.g. split table cells or multi-line cell).
    const needsMoreContext =
      !parsed ||
      parsed.totalEur === undefined ||
      parsed.isUnitOnlyOrAmbiguous ||
      !parsed.count;

    if (needsMoreContext) {
      const candidateMerges: string[] = [];
      if (i + 1 < lines.length) {
        const nextNorm = lines[i + 1]
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase();
        if (!NON_TICKET_ADJACENT_ROW_RX.test(nextNorm)) {
          candidateMerges.push(`${rawLine} ${lines[i + 1]}`);
          if (i + 2 < lines.length) {
            const next2Norm = lines[i + 2]
              .normalize('NFD')
              .replace(/[\u0300-\u036f]/g, '')
              .toLowerCase();
            if (!NON_TICKET_ADJACENT_ROW_RX.test(next2Norm) && /^[\d\s.,€x×*]+$/.test(nextNorm)) {
              candidateMerges.push(`${rawLine} ${lines[i + 1]} ${lines[i + 2]}`);
            }
          }
        }
      }
      if (i - 1 >= 0) {
        const prevNorm = lines[i - 1]
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase();
        if (
          !NON_TICKET_ADJACENT_ROW_RX.test(prevNorm) &&
          /^[\d\s.,€x×*]{1,24}$/.test(prevNorm)
        ) {
          candidateMerges.push(`${lines[i - 1]} ${rawLine}`);
        }
      }

      for (const merged of candidateMerges) {
        const mergedNorm = merged
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase();
        const mergedParsed = extractTicketFromTextFragment(merged, mergedNorm);
        if (
          mergedParsed &&
          ((mergedParsed.count && (!parsed?.count || mergedParsed.count > parsed.count)) ||
            (!mergedParsed.isUnitOnlyOrAmbiguous &&
              typeof mergedParsed.totalEur === 'number' &&
              mergedParsed.totalEur > (parsed?.totalEur || 0)))
        ) {
          parsed = mergedParsed;
          break;
        }
      }
    }

    if (!parsed) continue;
    const key = `${parsed.code || ''}|${parsed.count || 0}|${parsed.unitEur?.toFixed(2) || ''}|${parsed.totalEur?.toFixed(2) || ''}|${parsed.isUnitOnlyOrAmbiguous ? 'u' : 'c'}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    fragments.push(parsed);
  }

  return fragments;
}

function resolvePayslipMealVouchersFromLines(lines: string[]): {
  mealVouchersCount?: number;
  mealVoucherUnitEur?: number;
  mealVouchersTotalEur?: number;
  rateLabel?: string;
  code?: string;
} {
  const fragments = collectTicketFragmentsFromLines(lines);
  if (fragments.length === 0) return {};

  const completeGrants = fragments.filter(
    (f) => typeof f.totalEur === 'number' && f.totalEur > 0 && !f.isUnitOnlyOrAmbiguous
  );
  const countOnly = fragments.filter((f) => typeof f.count === 'number' && f.count > 0 && !f.totalEur);
  const unitOrAmbiguous = fragments.filter((f) => f.isUnitOnlyOrAmbiguous);

  let mealVouchersTotalEur: number | undefined;
  let mealVouchersCount: number | undefined;
  let mealVoucherUnitEur: number | undefined;
  let code: string | undefined;

  if (completeGrants.length > 0) {
    for (const g of completeGrants) {
      mealVouchersTotalEur =
        Math.round(((mealVouchersTotalEur || 0) + (g.totalEur || 0)) * 100) / 100;
      if (g.count) mealVouchersCount = (mealVouchersCount || 0) + g.count;
      if (g.unitEur && !mealVoucherUnitEur) mealVoucherUnitEur = g.unitEur;
      if (g.code && !code) code = g.code;
    }
    if (!mealVouchersCount && countOnly.length > 0) {
      mealVouchersCount = countOnly[0].count;
    }
    if (!mealVoucherUnitEur && unitOrAmbiguous.length > 0) {
      mealVoucherUnitEur = unitOrAmbiguous.find((u) => u.unitEur)?.unitEur;
    }
    if (!mealVouchersCount && mealVouchersTotalEur && mealVoucherUnitEur) {
      const implied = mealVouchersTotalEur / mealVoucherUnitEur;
      if (Math.abs(implied - Math.round(implied)) <= 0.05 && implied >= 1 && implied <= 35) {
        mealVouchersCount = Math.round(implied);
      }
    }
  } else {
    const bestCount = countOnly[0]?.count ?? unitOrAmbiguous.find((f) => f.count)?.count;
    const bestUnit = unitOrAmbiguous.find((f) => f.unitEur)?.unitEur;

    if (bestCount && bestUnit) {
      mealVouchersCount = bestCount;
      mealVoucherUnitEur = bestUnit;
      mealVouchersTotalEur = Math.round(bestCount * bestUnit * 100) / 100;
      code = countOnly[0]?.code || unitOrAmbiguous[0]?.code;
    } else {
      const nonExplicitFallback = unitOrAmbiguous.find(
        (f) =>
          !f.isExplicitUnitMention &&
          typeof f.totalEur === 'number' &&
          f.totalEur > 0 &&
          (f.totalEur > 15 || f.count === 1)
      );
      if (nonExplicitFallback) {
        mealVouchersTotalEur = nonExplicitFallback.totalEur;
        mealVouchersCount = nonExplicitFallback.count;
        mealVoucherUnitEur = nonExplicitFallback.unitEur;
        code = nonExplicitFallback.code;
      } else if (bestUnit) {
        mealVoucherUnitEur = bestUnit;
      }
    }
  }

  const rateLabel =
    mealVouchersCount && mealVoucherUnitEur
      ? `${mealVouchersCount} × ${mealVoucherUnitEur.toFixed(2).replace('.', ',')} €`
      : mealVouchersCount
        ? `${mealVouchersCount} buoni`
        : undefined;

  return {
    mealVouchersCount,
    mealVoucherUnitEur,
    mealVouchersTotalEur,
    rateLabel,
    code,
  };
}

function extractBodyLineItemsFromLines(lines: string[]): WorkPayslipLineItem[] {
  const items: WorkPayslipLineItem[] = [];
  const seenKey = new Set<string>();

  const headerFooterNoiseRx =
    /\b(?:codice\s*fiscale|partita\s*iva|p\.?\s*iva|iban|abicab|via\s+|viale\s+|piazza\s+|pagina\s+\d|totaletotale|totale\s+totale|totale\s*competenze|totale\s*trattenute|totale\s*retributivo|netto\s*(?:a\s*pagare|da\s*pagare|in\s*busta|del\s*mese|cedolino)|imponibile\s*(?:inps|irpef|previdenzial|tfr|fiscale)|imp\.?\s*(?:prev\.?|inail|fisc\.?|lorda|ctr\.?\s*tfr)|ctr\.?\s*(?:prev|0,50%)|detraz\.?\s*(?:mese|prog|l\.?\s*dip|fam)|detr\.?\s*(?:l\.?\s*dip|fam|per\s*oneri)|coniuge|figli|dati\s+(?:fiscali|previdenziali)|altri\s+dati|detrazioni|lav\.?\s*dip\.?\s*\d+|n\.?\s*gg\.?\s*detr\.?|retr\.?\s*ut\.?\s*tfr|acc\.?\s*tfr|tfr\s*12\s*ap|progressiv|anno\s*precedente|ferie\s+a\.?\s*p\.?|rol\s+a\.?\s*p\.?|fondo\s*tfr|data\s*assunzione|data\s*nascita|data\s*scatti|pos\.?\s*inps|inail|sede\s*lavoro|matricola|periodo\s*di\s*paga|stampa\s*:?data|libro\s*unico|minimo\s+(?:[\d.,]+\s+)?scatti|versamento\s+in\s+c\/c|numerazione\s+unica)\b|^ccnl\b|\bccnl\s*:|^(?:ferie|p\.?\s*a\.?\s*r\.?|r\.?\s*o\.?\s*l\.?|ex[\s\-]*fest\.?)\s+[\d.,\-]+(?:\s+[\d.,\-]+){1,4}$/;

  const deductionRx =
    /\b(?:trattenut|ritenut|contribut[oi]|f\.?\s*a\.?\s*p\.?|inps|ivs|fpld|irpef|imposta\s*netta|cod\.?\s*1001|addiz(?:\.|ionale\b)|ad\.?\s*le\b|det\.?\s*ne\b|sindacal|fondo\s*est|metasalute|fondo\s*cometa|fonte|espero|perseo|fondo\s*credito|cassa\s*unica\s*credito|opera\s*(?:di\s*)?previdenza|ex[\s\-]*inpdap|ex[\s\-]*enam|cassa|mensa|acconto|pignorament|cessione|prestito|assegno\s*nucleo\s*tratt|solidariet|conguaglio\s*(?:debito|irpef)|imposta\s*sostitutiva|arr\.?\s*mese\s*preced)/;

  const competenceRx =
    /\b(?:retribuz|ordinari|straordinar|ferie|permess|rol|ex\s*fest|festivit|malattia|infortun|maternit|conged|premio|bonus|una\s*tantum|tredicesim|quattordicesim|indennit|maggioraz|rimborso|trasfert|welfare|paga\s*base|contingenza|superminimo|scatt|arretrat|lavoro\s*notturn|stipendio|arrotondamento|r\.?\s*p\.?\s*d\.?|i\.?\s*i\.?\s*s\.?|i\.?\s*v\.?\s*c\.?|vacanza\s*contrattuale|ore\s*eccedenti|fondo\s*(?:d['’]?\s*)?istituto|funzion[ei]\s*strumental|esame\s*(?:di\s*)?stato|compensi\s*accessori|forfettario|collaboratore\s*d(?:el\s*)?ds)\b/;

  const informativeRx =
    /\b(?:imponibile\s*non\s*arrotond|ult\.?\s*detrazione|ulterior[ei]\s*detrazion|c\/\s*az\.?|c\/\s*ditta|carico\s*azienda)/;

  for (const rawLine of lines) {
    if (rawLine.length < 7 || rawLine.length > 180) continue;
    const norm = rawLine
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();

    if (headerFooterNoiseRx.test(norm)) continue;
    if (/^totale\s+\d/.test(norm)) continue;
    if (!/[a-z]{3,}/.test(norm)) continue;

    // Strip Zucchetti optional Prev/Fisc 1-digit prefix columns before line code (e.g. "1 1 2000 STIPENDIO", "2 5817 CONTRIBUTO")
    const strippedFlagsLine = rawLine.replace(/^(?:[0-2]\s+){1,2}(?=[A-Z]?\d{3,5}\b)/, '').trim();

    // Special case: Ticket / Buoni pasto row (resolved cleanly via resolvePayslipMealVouchersFromLines)
    if (TICKET_KEYWORD_RX.test(norm) && !TICKET_EXCLUDE_RX.test(norm)) {
      const ticket = extractTicketFromTextFragment(strippedFlagsLine, norm);
      if (
        ticket &&
        !ticket.isUnitOnlyOrAmbiguous &&
        typeof ticket.totalEur === 'number' &&
        ticket.totalEur > 0
      ) {
        const dedupeKey = `${ticket.code || ''}|ticket|${ticket.totalEur}`;
        if (!seenKey.has(dedupeKey)) {
          seenKey.add(dedupeKey);
          items.push({
            ...(ticket.code ? { code: ticket.code } : {}),
            description: 'TICKET PASTO (Buoni Pasto)',
            ...(ticket.rateLabel ? { quantityOrBase: ticket.rateLabel } : {}),
            kind: 'ticket',
            informativeEur: ticket.totalEur,
          });
        }
      }
      continue;
    }

    const moneyTokens = Array.from(
      strippedFlagsLine.matchAll(
        /(?<![\d.,])(-?\d{1,3}(?:\.\d{3})+,\d{2}|-?\d{1,6},\d{2}|-?\d{1,3}(?:,\d{3})+\.\d{2}|-?\d{1,6}\.\d{2})(?!\d)/g
      )
    );
    if (moneyTokens.length === 0) continue;

    const firstMoneyIdx = moneyTokens[0].index ?? strippedFlagsLine.length;
    let leftText = strippedFlagsLine.slice(0, firstMoneyIdx).trim();
    if (!leftText || leftText.length < 3) continue;

    // Optional leading code (e.g. "2000", "0010", "Z0010")
    let code: string | undefined;
    const codeMatch = leftText.match(/^([A-Z]?\d{2,5}|[A-Z]{1,3}\d{2,4})\s+(.+)$/);
    if (codeMatch) {
      code = codeMatch[1];
      leftText = codeMatch[2].trim();
    }

    let quantityOrBase: string | undefined;
    const qtyMatch = leftText.match(
      /^(.+?)\s+((?:\d{1,4}(?:[.,]\d{1,3})?)\s*(?:ore|gg|giorni|h|%|x)?(?:\s*\d{1,4}[.,]\d{2,4})?)$/i
    );
    if (qtyMatch && qtyMatch[1].trim().length >= 3 && !/\d{2}\/\d{2}/.test(qtyMatch[2]) && !/%$/.test(qtyMatch[2])) {
      leftText = qtyMatch[1].trim();
      quantityOrBase = qtyMatch[2].trim();
    }

    const description = leftText.replace(/[:\-|]+$/, '').trim().slice(0, 72);
    if (!description || !/[a-zA-Z]{3,}/.test(description)) continue;
    if (/^\d{2}\/\d{2}\/\d{2,4}$/.test(description)) continue;
    if (
      !code &&
      /\b(?:coniuge|figli|imp\.?\s*lorda|detraz\.?\s*mese|dati\s+fiscali|altri\s+dati)\b/i.test(
        norm
      )
    ) {
      continue;
    }

    const parsedAmounts = moneyTokens
      .map((m) => ({
        raw: m[1],
        val: parseItalianEuroNumber(m[1]),
        isNegative: m[1].startsWith('-'),
      }))
      .filter((x): x is { raw: string; val: number; isNegative: boolean } => x.val !== null && x.val > 0 && x.val < 60_000);

    if (parsedAmounts.length === 0) continue;

    // Capture 5-decimal Zucchetti unit rate if present on row (e.g. "26,00 93,66115 2435,19")
    const unitRateMatch = strippedFlagsLine.match(/\b(\d{1,4},\d{4,5})\b/);
    const amountVal = parsedAmounts[parsedAmounts.length - 1].val;
    const isNeg = parsedAmounts[parsedAmounts.length - 1].isNegative;

    if (unitRateMatch && parsedAmounts.length >= 2) {
      const unitShort = (Math.round(Number(unitRateMatch[1].replace(',', '.')) * 100) / 100)
        .toFixed(2)
        .replace('.', ',');
      const qtyTok = parsedAmounts[0].raw;
      quantityOrBase = `${qtyTok} × ${unitShort} €`;
    } else if (parsedAmounts.length >= 2 && !quantityOrBase) {
      const baseTok =
        parsedAmounts.length >= 3
          ? parsedAmounts[parsedAmounts.length - 2].raw
          : parsedAmounts[0].raw;
      if (baseTok !== parsedAmounts[parsedAmounts.length - 1].raw) {
        quantityOrBase = `base ${baseTok} €`;
      }
    }

    // Check informative / employer-paid rows BEFORE treating as cash trattenuta/competenza
    if (informativeRx.test(norm)) {
      const isUltDetr = /\bult\.?\s*detrazione\b|\bulteriore\s*detrazione\b/.test(norm);
      const infoVal = isUltDetr ? parsedAmounts[0].val : amountVal;
      const infoQty =
        isUltDetr && parsedAmounts.length >= 2
          ? `Mese ${parsedAmounts[0].raw} € · Anno ${parsedAmounts[1].raw} €`
          : quantityOrBase;
      const dedupeKey = `${code || ''}|info|${description.toLowerCase()}|${infoVal}`;
      if (!seenKey.has(dedupeKey)) {
        seenKey.add(dedupeKey);
        items.push({
          ...(code ? { code } : {}),
          description,
          ...(infoQty ? { quantityOrBase: infoQty } : {}),
          kind: 'informativa',
          informativeEur: infoVal,
        });
      }
      continue;
    }

    const isDeduction = isNeg || (deductionRx.test(norm) && !competenceRx.test(norm));
    const competenzeEur = isDeduction ? undefined : amountVal;
    const trattenuteEur = isDeduction ? amountVal : undefined;
    const kind: WorkPayslipLineKind = isDeduction ? 'trattenuta' : 'competenza';

    const normDescKey = description.toLowerCase().replace(/\s+/g, '');
    const dedupeKey = `${code || ''}|${normDescKey}|${competenzeEur ?? 0}|${trattenuteEur ?? 0}`;
    if (seenKey.has(dedupeKey)) continue;
    seenKey.add(dedupeKey);

    items.push({
      ...(code ? { code } : {}),
      description,
      ...(quantityOrBase ? { quantityOrBase } : {}),
      ...(competenzeEur !== undefined ? { competenzeEur } : {}),
      ...(trattenuteEur !== undefined ? { trattenuteEur } : {}),
      kind,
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

  // Extract body rows first so exact line-level totals can assist reconciliation
  const fixedElements = extractFixedElementsFromLines(lines);
  const lineItems = extractBodyLineItemsFromLines(lines);
  const leaveBalances = extractLeaveCountersFromLines(lines);

  let resolvedSpecialTag: 'Tredicesima' | 'Quattordicesima' | null = meta.specialTag;
  let resolvedMonth: number | null = meta.month;
  if (resolvedMonth === 13) {
    resolvedMonth = 12;
    resolvedSpecialTag = resolvedSpecialTag || 'Tredicesima';
  } else if (resolvedMonth === 14) {
    resolvedMonth = 6;
    resolvedSpecialTag = resolvedSpecialTag || 'Quattordicesima';
  }
  if (!resolvedSpecialTag) {
    const hasOrdinarySalaryLine = lineItems.some(
      (li) =>
        li.kind === 'competenza' &&
        /\b(?:stipendio|paga\s+base|retribuzione\s+ordinaria)\b/i.test(li.description)
    );
    const hasTredicesimaLine = lineItems.some(
      (li) =>
        li.kind === 'competenza' &&
        /\b(?:tredicesim[ao]|13[\s°ª^]*(?:ma|esim[ao])?\s*mens|gratifica\s+natalizia)\b/i.test(
          li.description
        ) &&
        !/\b(?:rate[oi]|accant|matur)\b/i.test(li.description)
    );
    const hasQuattordicesimaLine = lineItems.some(
      (li) =>
        li.kind === 'competenza' &&
        /\b(?:quattordicesim[ao]|14[\s°ª^]*(?:ma|esim[ao])?\s*mens)\b/i.test(li.description) &&
        !/\b(?:rate[oi]|accant|matur)\b/i.test(li.description)
    );
    if (hasTredicesimaLine && !hasOrdinarySalaryLine) {
      resolvedSpecialTag = 'Tredicesima';
      if (!resolvedMonth) resolvedMonth = 12;
    } else if (hasQuattordicesimaLine && !hasOrdinarySalaryLine) {
      resolvedSpecialTag = 'Quattordicesima';
      if (!resolvedMonth) resolvedMonth = 6;
    }
  }

  const netPayEur =
    pickLabeledValueAdjacent(
      lines,
      [
        /\bnetto\s+(?:da\s+pagare|a\s+pagare|del\s+mese|in\s+busta|da\s+corrispondere|corrisposto|cedolino|stipendio)\b/,
        /\b(?:totale|importo|stipendio)\s+netto(?:\s+(?:a\s+pagare|da\s+corrispondere|in\s+busta|del\s+mese|cedolino))?\b/,
        /\b(?:importo|somma|totale)\s+(?:da\s+(?:pagare|corrispondere)|bonificat[oa]|liquidat[oa])\b/,
      ],
      {
        minEur: 100,
        maxEur: 35_000,
        excludePatterns: [/imponibil/, /irpef\s+nett/, /imposta\s+nett/, /trattenut.*nett/, /ritenut.*nett/, /progressiv/, /anno\s+preced/],
        allowBefore: true,
      }
    ) ??
    pickBestMonthlyValue(
      lines,
      [
        /\bnetto\s+(?:da\s+pagare|del\s+mese|a\s+pagare|in\s+busta|da\s+corrispondere|corrisposto|cedolino|stipendio)\b/,
        /\b(?:totale|importo|stipendio)\s+netto(?:\s+(?:a\s+pagare|da\s+corrispondere|in\s+busta|del\s+mese|cedolino))?\b/,
        /\b(?:importo|somma|totale)\s+(?:da\s+(?:pagare|corrispondere)|bonificat[oa]|liquidat[oa])\b/,
        /\bbonifico\b.*\bnetto\b|\bnetto\s+bonifico\b/,
        /\bnetto\s+mese\b/,
        /\bnetto\b/,
      ],
      [/imponibil/, /irpef\s+nett/, /imposta\s+nett/, /trattenut.*nett/, /ritenut.*nett/, /progressiv/, /anno\s+preced/, /netto\s+a\s+credito/],
      { minEur: 100, maxEur: 35_000, preferLarger: true }
    );

  // Check Zucchetti footer row: "Totale  650,61  2622,61"
  let zucchettiTotalDedEur: number | undefined;
  let zucchettiTotalCompEur: number | undefined;
  for (const line of lines) {
    const trimmedLower = stripDiacriticsPreserveLen(line).trim().toLowerCase();
    if (/^totale(?:\s|$)/.test(trimmedLower) && !/retributivo|detrazioni|progressiv/.test(trimmedLower)) {
      const pair = extractMoneyCandidatesFromLine(line).filter((v) => v >= 1 && v <= 60_000);
      if (pair.length === 2) {
        const [smallV, largeV] = pair[0] <= pair[1] ? [pair[0], pair[1]] : [pair[1], pair[0]];
        if (
          typeof netPayEur !== 'number' ||
          Math.abs(largeV - smallV - netPayEur) <= 1.5
        ) {
          zucchettiTotalDedEur = smallV;
          zucchettiTotalCompEur = largeV;
          break;
        }
      }
    }
  }

  const lineCompSum = Math.round(
    lineItems.reduce((s, li) => s + (li.competenzeEur ?? 0), 0) * 100
  ) / 100;
  const lineDedSum = Math.round(
    lineItems.reduce((s, li) => s + (li.trattenuteEur ?? 0), 0) * 100
  ) / 100;

  const grossPayEur =
    zucchettiTotalCompEur ??
    pickLabeledValueAdjacent(
      lines,
      [
        /\btotale\s+competenze\b/,
        /\btotale\s+lordo\b/,
        /\bretribuzione\s+lorda\b/,
        /\bcompetenze\s+(?:del\s+)?mese\b/,
      ],
      { minEur: 200, maxEur: 50_000, excludePatterns: [/progressiv/, /annu[oa]/, /progr\./, /irpef\s+lord/] }
    ) ??
    (lineCompSum >= 200 ? lineCompSum : undefined);

  const totalDeductionsEur =
    zucchettiTotalDedEur ??
    pickLabeledValueAdjacent(lines, [/\btotale\s+trattenute\b/, /\btotale\s+ritenute\b/], {
      minEur: 10,
      maxEur: 30_000,
      excludePatterns: [/progressiv/, /annu[oa]/, /progr\./],
    }) ??
    (lineDedSum >= 10 ? lineDedSum : undefined);

  const taxableInpsEur = pickLabeledValueAdjacent(
    lines,
    [/\bimponibile\s+(?:previdenziale|inps|contributivo)\b/, /\bimp\.?\s*(?:prev\.?(?!\s*pr\b)|inps)\b/],
    {
      minEur: 200,
      maxEur: 45_000,
      excludePatterns: [/progressiv/, /annu[oa]/, /progr\./],
    }
  );

  const taxableIrpefEur = pickLabeledValueAdjacent(
    lines,
    [/\bimponibile\s+(?:irpef|fiscale)\b/, /\bimp\.?\s*(?:irpef|fisc\.?)(?:\s+mese)?\b/],
    {
      minEur: 150,
      maxEur: 45_000,
      excludePatterns: [/progressiv/, /annu[oa]/, /progr\./],
    }
  );

  const irpefFromItems = Math.round(
    lineItems
      .filter((li) => {
        const d = li.description.toLowerCase();
        return li.trattenuteEur && (/\bimposta\s*netta\b|\bcod\.?\s*1001\b|\birpef\b/.test(d)) && !/addiz|ad\.le/.test(d);
      })
      .reduce((s, li) => s + (li.trattenuteEur || 0), 0) * 100
  ) / 100;

  const irpefPaidEur =
    (irpefFromItems > 0 ? irpefFromItems : undefined) ??
    pickLabeledValueAdjacent(
      lines,
      [
        /\bimposta\s+netta(?:\s*\(cod\.?\s*1001\))?\b/,
        /\birpef\s+(?:netta|trattenuta|pagata|da\s+trattenere|mese)\b/,
        /\britenut[ae]\s+irpef\b/,
      ],
      {
        minEur: 5,
        maxEur: 20_000,
        excludePatterns: [/imponibile/, /progressiv/, /annu[oa]/, /progr\./, /detraz/, /lorda/],
      }
    );

  const irpefGrossEur = pickLabeledValueAdjacent(
    lines,
    [/\bimp(?:osta)?\.?\s*lorda(?:\s+mese)?\b/, /\birpef\s+lorda\b/],
    {
      minEur: 10,
      maxEur: 25_000,
      excludePatterns: [/imponibile/, /progressiv/, /annu[oa]/, /progr\./],
    }
  );

  const irpefDeductionsEur = pickLabeledValueAdjacent(
    lines,
    [
      /\bdetraz\.?\s*mese\b/,
      /\bdetrazioni\s+(?:lavoro\s*)?dipendent[ei]\b/,
      /\bdetrazione\s+art\.?\s*13\b/,
      /\btotale\s+detrazioni\b/,
    ],
    {
      minEur: 5,
      maxEur: 3_000,
      excludePatterns: [/progressiv/, /annu[oa]/, /progr\./, /familiari/, /ult\.?\s*detrazione/],
    }
  );

  const regFromItems = Math.round(
    lineItems
      .filter((li) => li.trattenuteEur && /addiz(?:ionale|\.)\s*regional|add\.?\s*reg/i.test(li.description))
      .reduce((s, li) => s + (li.trattenuteEur || 0), 0) * 100
  ) / 100;

  const regionalSurtaxEur =
    (regFromItems > 0 ? regFromItems : undefined) ??
    pickLabeledValueAdjacent(
      lines,
      [/\baddiz(?:ionale|\.)\s*regionale(?:\s*a\.?p\.?)?\b/, /\badd\.?\s*reg\.?\b/],
      { minEur: 1, maxEur: 2_000, excludePatterns: [/saldo\s+residuo/, /annu[oa]/] }
    );

  const munFromItems = Math.round(
    lineItems
      .filter((li) => li.trattenuteEur && /(?:ad\.?\s*le|addiz(?:ionale|\.)|add\.?)\s*comunal/i.test(li.description))
      .reduce((s, li) => s + (li.trattenuteEur || 0), 0) * 100
  ) / 100;

  const municipalSurtaxEur =
    (munFromItems > 0 ? munFromItems : undefined) ??
    pickLabeledValueAdjacent(
      lines,
      [/\bad\.?\s*le\s*comunale\b/, /\baddiz(?:ionale|\.)\s*comunale\b/, /\badd\.?\s*com\.?\b/],
      { minEur: 1, maxEur: 1_500, excludePatterns: [/saldo\s+residuo/, /annu[oa]/] }
    );

  const inpsFromItems = Math.round(
    lineItems
      .filter((li) =>
        li.trattenuteEur &&
        /\bf\.?\s*a\.?\s*p\.?\b|\bivs\b|\bfpld\b|\bcontribut[oi]\s*inps\b|\binps\s*(?:c\/dip|dipendente)|\bex[\s\-]*inpdap\b|\bopera\s*(?:di\s*)?previdenza\b|\bfondo\s*credito\b|\bcassa\s*pensioni\b|\bctps\b/i.test(
          li.description
        )
      )
      .reduce((s, li) => s + (li.trattenuteEur || 0), 0) * 100
  ) / 100;

  const inpsWorkerEur =
    (inpsFromItems > 0 ? inpsFromItems : undefined) ??
    pickLabeledValueAdjacent(
      lines,
      [
        /\bcontributo\s+f\.?\s*a\.?\s*p\.?\b/,
        /\b(?:totale\s+)?(?:contributi|trattenute|ritenute)\s+(?:inps|previdenziali|ivs|fpld|ex[\s\-]*inpdap)\b/,
        /\bcontributo\s+ivs\b/,
        /\binps\s+(?:c\/dip|dipendente|lavoratore)\b/,
      ],
      { minEur: 10, maxEur: 10_000, excludePatterns: [/imponibile/, /azienda/, /ditta/, /progressiv/, /progr\./] }
    );

  const tfrMonthEur = pickLabeledValueAdjacent(
    lines,
    [
      /\bacc\.?\s*t\.?\s*f\.?\s*r\.?\s*mese\b/,
      /\bquota\s+t\.?f\.?r\.?(?:\s+mese)?\b/,
      /\bt\.?f\.?r\.?\s+(?:maturato|del\s+mese|mese|accantonato)\b/,
      /\bacc\.?\s*t\.?\s*f\.?\s*s\.?\b/,
    ],
    {
      minEur: 10,
      maxEur: 5_000,
      excludePatterns: [/fondo\s*tfr/, /progressiv/, /residu[oa]/, /rivalutazione/, /ctr\.?\s*0,50%/],
    }
  );

  const tfrFundTotalEur = pickLabeledValueAdjacent(
    lines,
    [
      /\bfondo\s+t\.?f\.?r\.?(?:\s+(?:al|a\s+fine|maturato|complessivo|residuo))?\b/,
      /\bt\.?f\.?r\.?\s+(?:accantonato\s+al|complessivo|progressivo|residuo\s+al)\b/,
      /\btfr\s*12\s*ap\b/,
      /\baccantonamento\s+t\.?f\.?r\.?\s+totale\b/,
    ],
    { minEur: 50, maxEur: 400_000, excludePatterns: [/quota\s+mese/, /del\s+mese/] }
  );

  const overtimeEur = pickBestMonthlyValue(
    lines,
    [
      /\b(?:lavoro\s+)?straordinari[oa]?\b/,
      /\bpremio\s+(?:di\s+)?risultato\b/,
      /\buna\s+tantum\b/,
      /\bf\.?\s*i\.?\s*s\.?\b/,
      /\bfondo\s*(?:d['’]?\s*)?istituto\b/,
      /\bore\s*eccedenti\b/,
      /\bfunzion[ei]\s*strumental/,
      /\besame\s*(?:di\s*)?stato\b/,
      /\bcompensi\s*accessori\b/,
      /\barretrati\b/,
    ],
    [/maggiorazion.*ferie/, /residu/, /r\.?\s*p\.?\s*d\.?/, /i\.?\s*i\.?\s*s\.?/, /i\.?\s*v\.?\s*c\.?/],
    { minEur: 5, maxEur: 15_000, preferSmallerMultiple: true }
  );

  // Ticket / Buoni Pasto summary: resolve textContent and denseText independently so we never double-sum duplicates
  const splitNonEmptyLines = (txt: string) =>
    txt
      .split(/\r?\n+/)
      .map((l) => l.replace(/\s+/g, ' ').trim())
      .filter((l) => l.length > 0);
  const stdLines = splitNonEmptyLines(textContent);
  const denseLines = docHint?.denseText ? splitNonEmptyLines(docHint.denseText) : [];
  const stdTicketRes = resolvePayslipMealVouchersFromLines(stdLines);
  const denseTicketRes =
    denseLines.length > 0 ? resolvePayslipMealVouchersFromLines(denseLines) : {};

  const scoreTicketRes = (r: ReturnType<typeof resolvePayslipMealVouchersFromLines>) => {
    let s = 0;
    if (typeof r.mealVouchersTotalEur === 'number' && r.mealVouchersTotalEur > 0) s += 10;
    if (typeof r.mealVouchersTotalEur === 'number' && r.mealVouchersTotalEur > 15) s += 10;
    if (typeof r.mealVouchersCount === 'number' && r.mealVouchersCount > 0) s += 6;
    if (typeof r.mealVoucherUnitEur === 'number' && r.mealVoucherUnitEur > 0) s += 4;
    return s;
  };
  const chosenTickets =
    scoreTicketRes(denseTicketRes) > scoreTicketRes(stdTicketRes)
      ? denseTicketRes
      : stdTicketRes;

  const isExtraMensilita =
    resolvedSpecialTag === 'Tredicesima' || resolvedSpecialTag === 'Quattordicesima';
  const hasExplicitMultiTicketGrant =
    typeof chosenTickets.mealVouchersTotalEur === 'number' &&
    chosenTickets.mealVouchersTotalEur > 15 &&
    typeof chosenTickets.mealVouchersCount === 'number' &&
    chosenTickets.mealVouchersCount >= 2;

  const mealVouchersCount =
    isExtraMensilita && !hasExplicitMultiTicketGrant ? undefined : chosenTickets.mealVouchersCount;
  const mealVoucherUnitEur =
    isExtraMensilita && !hasExplicitMultiTicketGrant ? undefined : chosenTickets.mealVoucherUnitEur;
  const mealVouchersTotalEur =
    isExtraMensilita && !hasExplicitMultiTicketGrant ? undefined : chosenTickets.mealVouchersTotalEur;

  // Keep lineItems 'ticket' rows aligned with the resolved monthly meal voucher summary
  if (typeof mealVouchersTotalEur === 'number' && mealVouchersTotalEur > 0) {
    const firstTicketIdx = lineItems.findIndex((li) => li.kind === 'ticket');
    const cleanTicketItem: WorkPayslipLineItem = {
      ...(chosenTickets.code ? { code: chosenTickets.code } : {}),
      description: 'TICKET PASTO (Buoni Pasto)',
      ...(chosenTickets.rateLabel ? { quantityOrBase: chosenTickets.rateLabel } : {}),
      kind: 'ticket',
      informativeEur: mealVouchersTotalEur,
    };
    for (let idx = lineItems.length - 1; idx >= 0; idx--) {
      if (lineItems[idx].kind === 'ticket') lineItems.splice(idx, 1);
    }
    if (firstTicketIdx >= 0) {
      lineItems.splice(Math.min(firstTicketIdx, lineItems.length), 0, cleanTicketItem);
    } else {
      lineItems.push(cleanTicketItem);
    }
  } else if (isExtraMensilita) {
    for (let idx = lineItems.length - 1; idx >= 0; idx--) {
      if (lineItems[idx].kind === 'ticket') lineItems.splice(idx, 1);
    }
  }

  // Employer health fund (C/AZ.) & Ulteriore detrazione / Trattamento integrativo
  const healthItem = lineItems.find(
    (li) => li.kind === 'informativa' && /metasalute|fondo\s*est|cassa\s*sanit|quas/i.test(li.description)
  );
  const empHealthFundEur = healthItem?.informativeEur;
  const empHealthFundName = healthItem
    ? /metasalute/i.test(healthItem.description)
      ? 'Fondo Metasalute (pagato da azienda)'
      : /fondo\s*est/i.test(healthItem.description)
        ? 'Fondo Est (pagato da azienda)'
        : healthItem.description
    : undefined;

  const ultDetrItem = lineItems.find(
    (li) =>
      /\bult\.?\s*detrazione\b|\bulteriore\s*detrazione\b|\btrattamento\s*integrativo\b/i.test(
        li.description
      )
  );
  const trattamentoIntegrativoOrUltDetrEur =
    ultDetrItem?.informativeEur ?? ultDetrItem?.competenzeEur;

  const ytdGrossEur =
    pickLabeledValueAdjacent(
      lines,
      [
        /\bimp\.?\s*prev\.?\s*pr\.?\b/,
        /\bimp\.?\s*fisc\.?\s*prog\.?\b/,
        /\b(?:imponibile|lordo|retribuzione)\s+(?:fiscale\s+|irpef\s+|inps\s+)?progressiv[oa]\b/,
      ],
      { minEur: 300, maxEur: 500_000 }
    ) ?? undefined;

  const ytdInpsEur = pickLabeledValueAdjacent(
    lines,
    [/\bctr\.?\s*prev\.?\s*pr\.?\b/, /\b(?:inps|contributi)\s+progressiv[oi]\b/, /\bprogr\.?\s*inps\b/],
    { minEur: 20, maxEur: 80_000, excludePatterns: [/imponibile/] }
  );

  const ytdIrpefExplicit = pickLabeledValueAdjacent(
    lines,
    [/\birpef\s+(?:pagata\s+|trattenuta\s+|netta\s+)?progressiv[oa]\b/, /\bprogr\.?\s*irpef\b/],
    { minEur: 20, maxEur: 180_000, excludePatterns: [/imponibile/] }
  );
  const ytdIrpefGross = pickLabeledValueAdjacent(lines, [/\bimp\.?\s*lorda\s*prog\.?\b/], {
    minEur: 20,
    maxEur: 200_000,
  });
  const ytdDetr = pickLabeledValueAdjacent(lines, [/\bdetraz\.?\s*prog\.?\b/], {
    minEur: 10,
    maxEur: 50_000,
  });
  const ytdIrpefEur =
    ytdIrpefExplicit ??
    (typeof ytdIrpefGross === 'number' && typeof ytdDetr === 'number'
      ? Math.max(0, Math.round((ytdIrpefGross - ytdDetr) * 100) / 100)
      : ytdIrpefGross);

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
  const ggMatch =
    combinedText.match(
      /(?:giorni\s*lavorati|gg\.?\s*lav\.?|gg\.?\s*retrib\.?)\s*[:\-]?\s*(\d{1,2}(?:[.,]\d{1,2})?)/i
    ) || (!isExtraMensilita ? combinedText.match(/\bSTIPENDIO\s+(\d{1,2}(?:,\d{2})?)\b/i) : null);
  if (ggMatch) {
    const dNum = Number(ggMatch[1].replace(',', '.'));
    if (Number.isFinite(dNum) && dNum > 0 && dNum <= 31) workedDays = dNum;
  } else if (!isExtraMensilita) {
    const prevDays = combinedText.match(/\bGiorni\b\s+(?:Settimane\s+)?(\d{1,2})\b/i);
    if (prevDays) {
      const dNum = Number(prevDays[1]);
      if (Number.isFinite(dNum) && dNum > 0 && dNum <= 31) workedDays = dNum;
    }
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

  const ibanM = combinedText.match(/\b(IT\s*\d{2}\s*[A-Z]\s*(?:[\dA-Z*]{4,5}\s*){2,6}[\dA-Z*]{1,12})\b/);
  const ibanMasked = ibanM
    ? (() => {
        const compact = ibanM[1].replace(/\s+/g, '');
        if (compact.length >= 12) {
          return `${compact.slice(0, 6)}••••${compact.slice(-4)}`;
        }
        return compact;
      })()
    : undefined;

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

  const cleanMetaProvider =
    meta.provider &&
    meta.provider !== 'Datore di Lavoro' &&
    !isCorruptedPayslipCompanyLabel(meta.provider)
      ? meta.provider
      : undefined;
  const cleanHintProvider =
    docHint?.provider &&
    docHint.provider !== 'Datore di Lavoro' &&
    !isCorruptedPayslipCompanyLabel(docHint.provider)
      ? docHint.provider
      : undefined;
  const company = cleanMetaProvider || cleanHintProvider || 'Datore di Lavoro';

  const cfIdentity = extractBirthGenderFromCodiceFiscale(combinedText, meta.holder);

  return {
    holder: meta.holder,
    year: meta.year,
    month: resolvedMonth,
    specialTag: resolvedSpecialTag,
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
    mealVouchersCount,
    mealVoucherUnitEur,
    mealVouchersTotalEur,
    trattamentoIntegrativoOrUltDetrEur,
    empHealthFundName,
    empHealthFundEur,
    ytdGrossEur,
    ytdInpsEur,
    ytdIrpefEur,
    birthYear: cfIdentity.birthYear,
    gender: cfIdentity.gender,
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
  if (p.specialTag === 'Tredicesima' || p.month === 13) {
    return `Cedolino Tredicesima ${p.year}`;
  }
  if (p.specialTag === 'Quattordicesima' || p.month === 14) {
    return `Cedolino Quattordicesima ${p.year}`;
  }
  const mLabel =
    p.month >= 1 && p.month <= 12 ? ITALIAN_MONTHS[p.month - 1] : `Mese ${p.month}`;
  return `Cedolino ${mLabel} ${p.year}${p.specialTag ? ` (${p.specialTag})` : ''}`;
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

    if (!lockedFields.birthYear && typeof p.birthYear === 'number' && p.birthYear >= 1945) {
      effectiveProfile.birthYear = p.birthYear;
      lockedFields.birthYear = {
        value: p.birthYear,
        sourceLabel: `${label} (Codice Fiscale)`,
        sourceDocId: p.sourceDocId,
      };
    }
    if (!lockedFields.gender && (p.gender === 'M' || p.gender === 'F')) {
      effectiveProfile.gender = p.gender;
      lockedFields.gender = {
        value: p.gender,
        sourceLabel: `${label} (Codice Fiscale)`,
        sourceDocId: p.sourceDocId,
      };
    }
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
      const hasEarlierInpsStart =
        Boolean(baseProfile.inpsSourceDocId) &&
        baseProfile.workStartYear >= 1965 &&
        baseProfile.workStartYear < p.hireYear;
      if (hasEarlierInpsStart) {
        lockedFields.workStartYear = {
          value: baseProfile.workStartYear,
          sourceLabel: baseProfile.inpsSourceDocLabel || 'Estratto Conto INPS',
          sourceDocId: baseProfile.inpsSourceDocId,
        };
      } else {
        effectiveProfile.workStartYear = p.hireYear;
        lockedFields.workStartYear = {
          value: p.hireYear,
          sourceLabel: p.hireDate ? `${label} (ass. ${p.hireDate})` : label,
          sourceDocId: p.sourceDocId,
        };
      }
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

  if (!lockedFields.workStartYear && baseProfile.inpsSourceDocId && baseProfile.workStartYear >= 1965) {
    lockedFields.workStartYear = {
      value: baseProfile.workStartYear,
      sourceLabel: baseProfile.inpsSourceDocLabel || 'Estratto Conto INPS',
      sourceDocId: baseProfile.inpsSourceDocId,
    };
  }
  if (!lockedFields.fondoPensioneName && baseProfile.fondoSourceDocId && baseProfile.fondoPensioneName) {
    lockedFields.fondoPensioneName = {
      value: baseProfile.fondoPensioneName,
      sourceLabel: baseProfile.fondoSourceDocLabel || 'Prospetto Fondo Pensione',
      sourceDocId: baseProfile.fondoSourceDocId,
    };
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

export function estimateItalianNetAnnualFromRal(ralEur: number): number {
  if (ralEur <= 0) return 0;
  // Employee INPS contribution ~9.19%
  const inpsEmployee = ralEur * 0.0919;
  const imponibile = Math.max(0, ralEur - inpsEmployee);

  // IRPEF 2025/2026 brackets: 23% <= 28k, 35% 28-50k, 43% > 50k
  let irpef = 0;
  if (imponibile <= 28_000) {
    irpef = imponibile * 0.23;
  } else if (imponibile <= 50_000) {
    irpef = 28_000 * 0.23 + (imponibile - 28_000) * 0.35;
  } else {
    irpef = 28_000 * 0.23 + 22_000 * 0.35 + (imponibile - 50_000) * 0.43;
  }

  // Standard employee deduction (Art. 13 TUIR, lavoro dipendente)
  let detrazione = 0;
  if (imponibile <= 15_000) {
    detrazione = 1_955;
  } else if (imponibile <= 28_000) {
    detrazione = 1_910 + 1_190 * ((28_000 - imponibile) / 13_000);
  } else if (imponibile <= 50_000) {
    detrazione = 1_910 * ((50_000 - imponibile) / 22_000);
  }

  const netIrpef = Math.max(0, irpef - detrazione);
  const addizionali = netIrpef > 0 ? imponibile * 0.019 : 0; // ~1.9% regional + municipal average
  return Math.max(0, Math.round((imponibile - netIrpef - addizionali) * 100) / 100);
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

export function isTeacherPaProfile(
  profile: Pick<WorkCareerProfile, 'holder' | 'contractType' | 'ccnlName' | 'companyName'>,
  payslips: Pick<WorkPayslipEntry, 'holder' | 'contractType' | 'ccnlName' | 'company'>[] = []
): boolean {
  if (profile.holder === 'roberta') return true;
  const hay = [
    profile.ccnlName || '',
    profile.companyName || '',
    ...payslips
      .filter((p) => p.holder === profile.holder)
      .slice(-4)
      .flatMap((p) => [p.ccnlName || '', p.company || '']),
  ]
    .join(' ')
    .toLowerCase();
  if (/\b(?:scuola|docent|istruzione|noipa|ministero\s+(?:dell['’]?\s*)?istruz|istituto\s+comprensivo)\b/.test(hay)) {
    return true;
  }
  return profile.contractType === 'pa' && !/commercio|metalmeccan/i.test(hay);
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
  rpdFixedEur: number;
  accessoriScuolaEur: number;
  mealVouchersCount: number;
  mealVoucherUnitEur: number | null;
  mealVouchersTotalEur: number;
  totalPurchasingPowerEur: number;
  specialTag?: 'Tredicesima' | 'Quattordicesima' | null;
  company?: string;
  parsedFromPdf?: boolean;
  entryId: string;
}

export type WorkAnnualRalSource =
  | 'cu_cud'
  | 'inps_estratto'
  | 'cedolino_ytd'
  | 'cedolino_contratto'
  | 'cedolino_stimato'
  | 'legacy_manual';

export interface WorkAnnualSeriesPoint {
  year: number;
  ralEur: number;
  ralSource: WorkAnnualRalSource;
  netAnnualEur: number;
  netSource: 'cedolini' | 'cu_cud' | 'stima_ral' | 'legacy_manual';
  avgMonthlyNetEur: number;
  totalIrpefEur: number;
  totalInpsWorkerEur: number;
  totalInpsEmployerEur: number;
  totalTfrAccruedEur: number;
  totalAccessoriScuolaEur: number;
  totalMealVouchersEur: number;
  totalMealVouchersCount: number;
  payslipCount: number;
  isEstimated: boolean;
  hasExplicitRal: boolean;
  yoyRalDeltaEur: number | null;
  yoyRalPct: number | null;
  yoyNetPct: number | null;
  cumulativeRalPct: number | null;
  company?: string;
  level?: string;
  taxableIrpefEur?: number;
  irpefGrossEur?: number;
  irpefDeductionsEur?: number;
  regionalSurtaxEur?: number;
  municipalSurtaxEur?: number;
  welfareBenefitEur?: number;
  healthFundEur?: number;
  workedDays?: number;
  tfrAccruedAziendaEur?: number;
  tfrAccruedFondoEur?: number;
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
  isTeacherPa: boolean;
  cartaDocenteAnnualEur: number;
  latestRpdFixedEur: number | null;
  totalAccessoriScuolaEur: number;
  latestAccessoriScuolaEur: number | null;
  currentYearAccessoriScuolaEur: number;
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
  inpsMontanteSource: 'documento_inps' | 'manuale_inps' | 'stimato_carriera';
  inpsContributiveSource: 'documento_inps' | 'stimato_carriera';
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
  totalMealVouchersEur: number;
  totalMealVouchersCount: number;
  latestMealVouchersEur: number | null;
  latestMealVouchersCount: number | null;
  latestMealVoucherUnitEur: number | null;
  avgMonthlyMealVouchersEur: number | null;
  currentYearMealVouchersEur: number;
  currentYearMealVouchersCount: number;
  effectiveTaxAndInpsPct: number;
  estimatedAnnualTfrEur: number;
  estimatedAnnualInpsTotalEur: number;
  latestTfrFundTotalEur: number | null;
  tfrFundSource: 'fondo_pensione' | 'cu_azienda' | 'cedolino' | null;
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
  const isTeacherPa = isTeacherPaProfile(profile, payslips);
  const cartaDocenteAnnualEur = isTeacherPa ? 500 : 0;
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentAge = Math.max(18, currentYear - profile.birthYear);
  const yearsWorkedSinceStart = Math.max(0, currentYear - profile.workStartYear + 1);
  let inpsContributiveSource: 'documento_inps' | 'stimato_carriera' = 'stimato_carriera';
  let totalContributiveYearsToday =
    yearsWorkedSinceStart + Math.max(0, profile.priorContributiveYears || 0);
  if (
    typeof profile.inpsTotalContributiveYears === 'number' &&
    profile.inpsTotalContributiveYears > 0
  ) {
    inpsContributiveSource = 'documento_inps';
    const refYearMatch = (profile.inpsMontanteRefDate || '').match(/\b(20\d{2})\b/);
    const refYear = refYearMatch ? Number(refYearMatch[1]) : currentYear;
    const elapsedSinceDoc =
      Number.isFinite(refYear) && refYear >= 2000 && refYear < currentYear
        ? Math.max(0, currentYear - refYear)
        : 0;
    totalContributiveYearsToday =
      Math.round((profile.inpsTotalContributiveYears + elapsedSinceDoc) * 10) / 10;
  }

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
    const ticketFallbackLine = p.lineItems?.find(
      (li) => li.kind === 'ticket' || /\bticket\s*pasto|\bbuon[oi]\s*past/i.test(li.description)
    );
    const ticketLineEur =
      typeof ticketFallbackLine?.informativeEur === 'number' && ticketFallbackLine.informativeEur > 0
        ? Math.round(ticketFallbackLine.informativeEur * 100) / 100
        : typeof ticketFallbackLine?.competenzeEur === 'number' && ticketFallbackLine.competenzeEur > 0
          ? Math.round(ticketFallbackLine.competenzeEur * 100) / 100
          : 0;
    const isPreV4Doubled =
      Boolean(p.parsedFromPdf) &&
      (p.deepVersion || 0) < 4 &&
      typeof p.mealVouchersTotalEur === 'number' &&
      ticketLineEur > 0 &&
      Math.abs(p.mealVouchersTotalEur - ticketLineEur * 2) <= 0.1;

    const vouchersTotal = isPreV4Doubled
      ? ticketLineEur
      : typeof p.mealVouchersTotalEur === 'number' && p.mealVouchersTotalEur > 0
        ? Math.round(p.mealVouchersTotalEur * 100) / 100
        : ticketLineEur;
    const rateMatch = ticketFallbackLine?.quantityOrBase?.match(
      /^(\d{1,3})\s*[×x]\s*(\d{1,3}(?:[.,]\d{1,2})?)/i
    );
    const buoniOnlyMatch = ticketFallbackLine?.quantityOrBase?.match(/^(\d{1,3})\s*buon/i);
    const parsedUnit = rateMatch ? Number(rateMatch[2].replace(',', '.')) : undefined;
    const parsedCount = rateMatch
      ? Number(rateMatch[1])
      : buoniOnlyMatch
        ? Number(buoniOnlyMatch[1])
        : undefined;
    let vouchersUnit =
      typeof p.mealVoucherUnitEur === 'number' && p.mealVoucherUnitEur > 0
        ? Math.round(p.mealVoucherUnitEur * 100) / 100
        : parsedUnit && Number.isFinite(parsedUnit) && parsedUnit > 0
          ? Math.round(parsedUnit * 100) / 100
          : null;
    const vouchersCount = isPreV4Doubled
      ? parsedCount && Number.isFinite(parsedCount) && parsedCount > 0
        ? Math.round(parsedCount)
        : typeof p.mealVouchersCount === 'number' && p.mealVouchersCount > 0
          ? Math.round(p.mealVouchersCount / 2)
          : vouchersTotal > 0 && vouchersUnit
            ? Math.round(vouchersTotal / vouchersUnit)
            : 0
      : typeof p.mealVouchersCount === 'number' && p.mealVouchersCount > 0
        ? Math.round(p.mealVouchersCount)
        : parsedCount && Number.isFinite(parsedCount) && parsedCount > 0
          ? Math.round(parsedCount)
          : vouchersTotal > 0 && vouchersUnit
            ? Math.round(vouchersTotal / vouchersUnit)
            : 0;
    let resolvedVouchersTotal = vouchersTotal;
    if (vouchersCount >= 2 && resolvedVouchersTotal > 0 && resolvedVouchersTotal <= 15) {
      if (!vouchersUnit) vouchersUnit = resolvedVouchersTotal;
      resolvedVouchersTotal = Math.round(vouchersCount * vouchersUnit * 100) / 100;
    }
    const netRounded = Math.round(p.netPayEur * 100) / 100;
    const rpdFixedFromFixed = p.fixedElements?.find((el) =>
      /\br\.?\s*p\.?\s*d\.?\b|retrib.*prof.*doc/i.test(el.label)
    )?.amountEur;
    const rpdFixedFromLine = p.lineItems?.find(
      (li) =>
        li.competenzeEur &&
        li.competenzeEur > 0 &&
        /\br\.?\s*p\.?\s*d\.?\b|retrib.*prof.*doc/i.test(li.description)
    )?.competenzeEur;
    const rpdFixedEur =
      Math.round(((rpdFixedFromFixed ?? rpdFixedFromLine) || 0) * 100) / 100;

    const schoolAccessoryLinesSum =
      p.lineItems
        ?.filter(
          (li) =>
            li.competenzeEur &&
            li.competenzeEur > 0 &&
            /\bf\.?\s*i\.?\s*s\.?\b|fondo\s*(?:d['’]?\s*)?istituto|ore\s*eccedenti|funzion[ei]\s*strumental|esame\s*(?:di\s*)?stato|compensi\s*accessori|arretrati|forfettario/i.test(
              li.description
            )
        )
        .reduce((s, li) => s + (li.competenzeEur || 0), 0) || 0;
    const accessoriScuolaEur = isTeacherPa
      ? Math.round((schoolAccessoryLinesSum > 0 ? schoolAccessoryLinesSum : p.overtimeEur ?? 0) * 100) / 100
      : 0;

    const isTred = p.specialTag === 'Tredicesima' || p.month === 13;
    const isQuatt = p.specialTag === 'Quattordicesima' || p.month === 14;

    return {
      key: p.id,
      year: p.year,
      month: p.month,
      label: isTred
        ? `Tredicesima ${p.year}`
        : isQuatt
          ? `Quattordicesima ${p.year}`
          : `${mFull} ${p.year}${tagSuffix}`,
      shortLabel: isTred
        ? `13ª ${String(p.year).slice(-2)}`
        : isQuatt
          ? `14ª ${String(p.year).slice(-2)}`
          : `${mShort} ${String(p.year).slice(-2)}${p.specialTag ? '*' : ''}`,
      netPayEur: netRounded,
      grossPayEur: Math.round(grossFallback * 100) / 100,
      irpefPaidEur: irpefVal,
      inpsWorkerEur: inpsVal,
      tfrMonthEur: tfrVal,
      overtimeEur: p.overtimeEur ?? 0,
      rpdFixedEur,
      accessoriScuolaEur,
      mealVouchersCount: isTeacherPa ? 0 : vouchersCount,
      mealVoucherUnitEur: isTeacherPa ? null : vouchersUnit,
      mealVouchersTotalEur: isTeacherPa ? 0 : resolvedVouchersTotal,
      totalPurchasingPowerEur: Math.round((netRounded + (isTeacherPa ? 0 : resolvedVouchersTotal)) * 100) / 100,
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
  const rawPayslipsByYear = new Map<number, WorkPayslipEntry[]>();
  for (const p of holderPayslips) {
    const arr = rawPayslipsByYear.get(p.year) || [];
    arr.push(p);
    rawPayslipsByYear.set(p.year, arr);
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
    const rawRows = rawPayslipsByYear.get(yr) || [];
    const count = rows.length;
    const sumNet = rows.reduce((s, r) => s + r.netPayEur, 0);
    const sumGross = rows.reduce((s, r) => s + r.grossPayEur, 0);
    const sumIrpef = rows.reduce((s, r) => s + r.irpefPaidEur, 0);
    const sumInps = rows.reduce((s, r) => s + r.inpsWorkerEur, 0);
    const sumTfr = rows.reduce((s, r) => s + r.tfrMonthEur, 0);
    const sumAccessoriScuola = Math.round(rows.reduce((s, r) => s + r.accessoriScuolaEur, 0) * 100) / 100;
    const sumTicketsEur = Math.round(rows.reduce((s, r) => s + r.mealVouchersTotalEur, 0) * 100) / 100;
    const sumTicketsCount = rows.reduce((s, r) => s + r.mealVouchersCount, 0);

    const ordinaryRows = rows.filter((r) => r.month <= 12 && !r.specialTag);
    const ordinaryRawRows = rawRows.filter((p) => p.month <= 12 && !p.specialTag);
    const avgMonthNet =
      ordinaryRows.length > 0
        ? Math.round(
            (ordinaryRows.reduce((s, r) => s + r.netPayEur, 0) / ordinaryRows.length) * 100
          ) / 100
        : count > 0
          ? Math.round((sumNet / count) * 100) / 100
          : 0;
    const annualizeFactor =
      count > 0 && count < profile.mensilitaCount
        ? profile.mensilitaCount / Math.max(1, ordinaryRows.length || count)
        : 1;
    const estimatedNetAnnual =
      count >= profile.mensilitaCount
        ? Math.round(sumNet * 100) / 100
        : ordinaryRows.length > 0
          ? Math.round(avgMonthNet * profile.mensilitaCount * 100) / 100
          : count > 0
            ? Math.round(sumNet * annualizeFactor * 100) / 100
            : 0;

    // 3) Full-year / December YTD candidate (computed before hasFullYearPayslips)
    const decOrLateRows = rawRows.filter((p) => p.month >= 12);
    const maxDecYtd = decOrLateRows.reduce(
      (mx, p) => (typeof p.ytdGrossEur === 'number' && p.ytdGrossEur > mx ? p.ytdGrossEur : mx),
      0
    );
    let ytdRalCandidate = 0;
    if (maxDecYtd > 0 && maxDecYtd >= sumGross * 0.85) {
      ytdRalCandidate = Math.round(maxDecYtd);
    } else if (count >= profile.mensilitaCount && sumGross > 0) {
      ytdRalCandidate = Math.round(sumGross);
    }

    const hasAllMonthlyPayslips = count >= profile.mensilitaCount;
    const hasFullYearPayslips = hasAllMonthlyPayslips || ytdRalCandidate > 0;
    const explicitNotes = explicit?.notes || '';
    const isExplicitCu = Boolean(
      explicit &&
        explicit.ralEur > 0 &&
        (/certificazione unica|\(cu\)|\bcud\b/i.test(explicitNotes) ||
          typeof explicit.taxableIrpefEur === 'number' ||
          typeof explicit.irpefPaidEur === 'number')
    );
    const isExplicitInps = Boolean(
      explicit && explicit.ralEur > 0 && /estratto conto inps|\binps\b/i.test(explicitNotes)
    );

    const cuHasExactNet = Boolean(
      isExplicitCu &&
        explicit &&
        typeof explicit.netAnnualEur === 'number' &&
        explicit.netAnnualEur > 0 &&
        !hasAllMonthlyPayslips
    );

    // Net annual prefers complete year cedolini (>= mensilitaCount), else certified CU net, else YTD cedolini, else annualized partial cedolini
    const netAnnualEur =
      hasAllMonthlyPayslips && count > 0 && estimatedNetAnnual > 0
        ? estimatedNetAnnual
        : cuHasExactNet && explicit?.netAnnualEur
          ? explicit.netAnnualEur
          : hasFullYearPayslips && count > 0 && estimatedNetAnnual > 0
            ? estimatedNetAnnual
            : count > 0 && estimatedNetAnnual > 0
              ? estimatedNetAnnual
              : explicit?.netAnnualEur && explicit.netAnnualEur > 0
                ? explicit.netAnnualEur
                : explicit
                  ? estimateItalianNetAnnualFromRal(explicit.ralEur)
                  : 0;

    const netSource: WorkAnnualSeriesPoint['netSource'] =
      hasAllMonthlyPayslips && count > 0 && estimatedNetAnnual > 0
        ? 'cedolini'
        : cuHasExactNet
          ? 'cu_cud'
          : hasFullYearPayslips && count > 0 && estimatedNetAnnual > 0
            ? 'cedolini'
            : count > 0 && estimatedNetAnnual > 0
              ? 'cedolini'
              : explicit?.netAnnualEur && explicit.netAnnualEur > 0
                ? 'legacy_manual'
                : 'stima_ral';

    // Automatic RAL calculation priority:
    // 1) Certificazione Unica (CU) PDF
    // 2) Estratto Conto INPS PDF (for historical/completed records)
    // 3) December / full-year Cedolini YTD cumulative gross (ytdGrossEur or sum of >= mensilitaCount payslips)
    // 4) Cedolino fixed contractual salary elements (Paga Base + Superminimo + Scatti + ...) × mensilitaCount
    // 5) Annualized ordinary monthly gross / net from uploaded cedolini
    // 6) Legacy manual entry fallback (if no PDF data exists)

    // 4) Contractual fixed-elements candidate from latest ordinary cedolino of the year
    let contractRalCandidate = 0;
    const latestWithFixed = [...ordinaryRawRows]
      .reverse()
      .find((p) => p.fixedElements && p.fixedElements.length > 0);
    if (latestWithFixed?.fixedElements?.length) {
      const fixedSum = latestWithFixed.fixedElements.reduce((s, el) => s + el.amountEur, 0);
      const refOrdGross =
        ordinaryRows.length > 0
          ? ordinaryRows.reduce((s, r) => s + r.grossPayEur, 0) / ordinaryRows.length
          : 0;
      const mensForCalc = latestWithFixed.mensilitaDetected || profile.mensilitaCount;
      if (
        fixedSum >= 300 &&
        (refOrdGross <= 0 || (fixedSum >= refOrdGross * 0.72 && fixedSum <= refOrdGross * 1.15))
      ) {
        contractRalCandidate = Math.round(fixedSum * mensForCalc);
      }
    }

    // 5) Estimated annualized gross from uploaded payslips
    const estimatedRalFromPayslips =
      ordinaryRows.length > 0
        ? Math.round(
            (ordinaryRows.reduce((s, r) => s + r.grossPayEur, 0) / ordinaryRows.length) *
              profile.mensilitaCount
          )
        : sumGross > 0 && count > 0
          ? Math.round(sumGross * annualizeFactor)
          : avgMonthNet > 0
            ? estimateRalFromMonthlyNet(avgMonthNet, profile.mensilitaCount)
            : 0;

    let ralEur = 0;
    let ralSource: WorkAnnualRalSource = 'cedolino_stimato';
    if (isExplicitCu && explicit) {
      ralEur = explicit.ralEur;
      ralSource = 'cu_cud';
    } else if (isExplicitInps && explicit && yr < currentYear) {
      ralEur = explicit.ralEur;
      ralSource = 'inps_estratto';
    } else if (ytdRalCandidate > 0) {
      ralEur = ytdRalCandidate;
      ralSource = 'cedolino_ytd';
    } else if (isExplicitInps && explicit) {
      ralEur = explicit.ralEur;
      ralSource = 'inps_estratto';
    } else if (contractRalCandidate > 0) {
      ralEur = contractRalCandidate;
      ralSource = 'cedolino_contratto';
    } else if (estimatedRalFromPayslips > 0) {
      ralEur = estimatedRalFromPayslips;
      ralSource = 'cedolino_stimato';
    } else if (explicit && explicit.ralEur > 0) {
      ralEur = explicit.ralEur;
      ralSource = 'legacy_manual';
    }

    const totalInpsEmployerEur = Math.round(ralEur * 0.2381);
    const totalTfrAccruedEur =
      sumTfr > 0 && hasFullYearPayslips
        ? Math.round(sumTfr)
        : Math.round(ralEur * 0.0691);

    const cuIrpefTotal =
      isExplicitCu && explicit && typeof explicit.irpefPaidEur === 'number'
        ? Math.round(
            ((explicit.irpefPaidEur || 0) +
              (explicit.regionalSurtaxEur || 0) +
              (explicit.municipalSurtaxEur || 0)) *
              100
          ) / 100
        : undefined;
    const cuInpsWorker =
      isExplicitCu && explicit && typeof explicit.inpsWorkerEur === 'number'
        ? explicit.inpsWorkerEur
        : undefined;

    return {
      year: yr,
      ralEur,
      ralSource,
      netAnnualEur,
      netSource,
      avgMonthlyNetEur:
        hasAllMonthlyPayslips && avgMonthNet > 0
          ? avgMonthNet
          : cuHasExactNet && netAnnualEur > 0
            ? Math.round((netAnnualEur / profile.mensilitaCount) * 100) / 100
            : avgMonthNet > 0
              ? avgMonthNet
              : netAnnualEur > 0
                ? Math.round((netAnnualEur / profile.mensilitaCount) * 100) / 100
                : 0,
      totalIrpefEur:
        hasAllMonthlyPayslips && sumIrpef > 0
          ? Math.round(sumIrpef)
          : cuIrpefTotal !== undefined
            ? Math.round(cuIrpefTotal)
            : hasFullYearPayslips && sumIrpef > 0
              ? Math.round(sumIrpef)
              : count > 0
                ? Math.round(sumIrpef * annualizeFactor)
                : Math.max(0, Math.round(ralEur - netAnnualEur - ralEur * 0.0919)),
      totalInpsWorkerEur:
        hasAllMonthlyPayslips && sumInps > 0
          ? Math.round(sumInps)
          : cuInpsWorker !== undefined
            ? Math.round(cuInpsWorker)
            : hasFullYearPayslips && sumInps > 0
              ? Math.round(sumInps)
              : count > 0
                ? Math.round(sumInps * annualizeFactor)
                : Math.round(ralEur * 0.0919),
      totalInpsEmployerEur,
      totalTfrAccruedEur,
      totalAccessoriScuolaEur: sumAccessoriScuola,
      totalMealVouchersEur: sumTicketsEur,
      totalMealVouchersCount: sumTicketsCount,
      payslipCount: count,
      isEstimated: ralSource === 'cedolino_stimato' && count < profile.mensilitaCount,
      hasExplicitRal: ralSource === 'legacy_manual',
      company: explicit?.company || rows[rows.length - 1]?.company || profile.companyName,
      level: explicit?.level || profile.currentLevel,
      ...(explicit?.taxableIrpefEur !== undefined ? { taxableIrpefEur: explicit.taxableIrpefEur } : {}),
      ...(explicit?.irpefGrossEur !== undefined ? { irpefGrossEur: explicit.irpefGrossEur } : {}),
      ...(explicit?.irpefDeductionsEur !== undefined
        ? { irpefDeductionsEur: explicit.irpefDeductionsEur }
        : {}),
      ...(explicit?.regionalSurtaxEur !== undefined
        ? { regionalSurtaxEur: explicit.regionalSurtaxEur }
        : {}),
      ...(explicit?.municipalSurtaxEur !== undefined
        ? { municipalSurtaxEur: explicit.municipalSurtaxEur }
        : {}),
      ...(explicit?.welfareBenefitEur !== undefined
        ? { welfareBenefitEur: explicit.welfareBenefitEur }
        : {}),
      ...(explicit?.healthFundEur !== undefined ? { healthFundEur: explicit.healthFundEur } : {}),
      ...(explicit?.workedDays !== undefined ? { workedDays: explicit.workedDays } : {}),
      ...(explicit?.tfrAccruedAziendaEur !== undefined
        ? { tfrAccruedAziendaEur: explicit.tfrAccruedAziendaEur }
        : {}),
      ...(explicit?.tfrAccruedFondoEur !== undefined
        ? { tfrAccruedFondoEur: explicit.tfrAccruedFondoEur }
        : {}),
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
  const ordinaryMonthlySeries = monthlySeries.filter((m) => m.month <= 12 && !m.specialTag);
  const recent12 = (ordinaryMonthlySeries.length > 0 ? ordinaryMonthlySeries : monthlySeries).slice(
    -12
  );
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
  const totalMealVouchersEur =
    Math.round(monthlySeries.reduce((s, m) => s + m.mealVouchersTotalEur, 0) * 100) / 100;
  const totalMealVouchersCount = monthlySeries.reduce((s, m) => s + m.mealVouchersCount, 0);
  const ticketMonths = monthlySeries.filter((m) => m.mealVouchersTotalEur > 0);
  const latestTicketPoint = ticketMonths.length > 0 ? ticketMonths[ticketMonths.length - 1] : null;
  const latestMealVouchersEur = latestTicketPoint ? latestTicketPoint.mealVouchersTotalEur : null;
  const latestMealVouchersCount =
    latestTicketPoint && latestTicketPoint.mealVouchersCount > 0
      ? latestTicketPoint.mealVouchersCount
      : null;
  const latestMealVoucherUnitEur = latestTicketPoint?.mealVoucherUnitEur ?? null;
  const avgMonthlyMealVouchersEur =
    ticketMonths.length > 0
      ? Math.round(
          (ticketMonths.reduce((s, m) => s + m.mealVouchersTotalEur, 0) / ticketMonths.length) * 100
        ) / 100
      : null;
  const currentYearTicketMonths = monthlySeries.filter(
    (m) => m.year === currentYear && m.mealVouchersTotalEur > 0
  );
  const latestAvailableTicketYear =
    currentYearTicketMonths.length > 0
      ? currentYear
      : ticketMonths.length > 0
        ? ticketMonths[ticketMonths.length - 1].year
        : currentYear;
  const targetYearTicketMonths = monthlySeries.filter(
    (m) => m.year === latestAvailableTicketYear && m.mealVouchersTotalEur > 0
  );
  const currentYearMealVouchersEur =
    Math.round(targetYearTicketMonths.reduce((s, m) => s + m.mealVouchersTotalEur, 0) * 100) / 100;
  const currentYearMealVouchersCount = targetYearTicketMonths.reduce(
    (s, m) => s + m.mealVouchersCount,
    0
  );

  const effectiveTaxAndInpsPct =
    totalPayslipGrossSumEur > 0
      ? Math.round(
          ((totalPayslipIrpefSumEur + totalPayslipInpsSumEur) / totalPayslipGrossSumEur) * 1000
        ) / 10
      : currentRalEur > 0 && latestAnnual
        ? latestAnnual.netSource === 'cu_cud' && latestAnnual.totalInpsWorkerEur > 0
          ? Math.round(
              ((latestAnnual.totalIrpefEur + latestAnnual.totalInpsWorkerEur) / currentRalEur) *
                1000
            ) / 10
          : Math.round(
              ((currentRalEur - latestAnnual.netAnnualEur) / currentRalEur) * 1000
            ) / 10
        : 0;

  // Estimate starting INPS Montante if no official Estratto Conto INPS / value is present
  const baseRalForMontante = currentRalEur > 0 ? currentRalEur : 28_000;
  let inpsMontanteSource: 'documento_inps' | 'manuale_inps' | 'stimato_carriera' =
    'stimato_carriera';
  let currentEstimatedInpsMontanteEur = 0;
  if (profile.priorInpsMontanteEur > 0) {
    inpsMontanteSource = profile.inpsSourceDocId ? 'documento_inps' : 'manuale_inps';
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

  let latestPayslipTfrFundTotalEur: number | null = null;
  let latestPayslipTfrYear = 0;
  let latestLeaveBalances: WorkPayslipLeaveBalance | null = null;
  let latestPartTimePct: number | null = null;
  for (let i = holderPayslips.length - 1; i >= 0; i--) {
    const hp = holderPayslips[i];
    if (
      latestPayslipTfrFundTotalEur === null &&
      typeof hp.tfrFundTotalEur === 'number' &&
      hp.tfrFundTotalEur > 0
    ) {
      latestPayslipTfrFundTotalEur = hp.tfrFundTotalEur;
      latestPayslipTfrYear = hp.year;
    }
    if (latestLeaveBalances === null && hp.leaveBalances) {
      latestLeaveBalances = hp.leaveBalances;
    }
    if (latestPartTimePct === null && typeof hp.partTimePct === 'number') {
      latestPartTimePct = hp.partTimePct;
    }
    if (latestPayslipTfrFundTotalEur !== null && latestLeaveBalances !== null && latestPartTimePct !== null) {
      break;
    }
  }

  let latestTfrFundTotalEur: number | null = latestPayslipTfrFundTotalEur;
  let tfrFundSource: WorkCareerAnalytics['tfrFundSource'] =
    latestPayslipTfrFundTotalEur !== null ? 'cedolino' : null;
  if (
    typeof profile.cuTfrAziendaEur === 'number' &&
    profile.cuTfrAziendaEur > 0 &&
    (latestTfrFundTotalEur === null || (profile.cuTfrRefYear || 0) >= latestPayslipTfrYear)
  ) {
    latestTfrFundTotalEur = profile.cuTfrAziendaEur;
    tfrFundSource = 'cu_azienda';
  }
  if (profile.fondoPensioneBalanceEur > 0) {
    if (profile.fondoSourceDocId || profile.tfrDestination === 'fondo_pensione' || latestTfrFundTotalEur === null) {
      tfrFundSource = 'fondo_pensione';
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

  const rpdMonths = monthlySeries.filter((m) => m.rpdFixedEur > 0);
  const latestRpdFixedEur =
    rpdMonths.length > 0 ? rpdMonths[rpdMonths.length - 1].rpdFixedEur : null;
  const totalAccessoriScuolaEur =
    Math.round(monthlySeries.reduce((s, m) => s + m.accessoriScuolaEur, 0) * 100) / 100;
  const accessoriMonths = monthlySeries.filter((m) => m.accessoriScuolaEur > 0);
  const latestAccessoriScuolaEur =
    accessoriMonths.length > 0
      ? accessoriMonths[accessoriMonths.length - 1].accessoriScuolaEur
      : null;
  const targetAccessoriYear =
    monthlySeries.some((m) => m.year === currentYear && m.accessoriScuolaEur > 0)
      ? currentYear
      : accessoriMonths.length > 0
        ? accessoriMonths[accessoriMonths.length - 1].year
        : currentYear;
  const currentYearAccessoriScuolaEur =
    Math.round(
      monthlySeries
        .filter((m) => m.year === targetAccessoriYear)
        .reduce((s, m) => s + m.accessoriScuolaEur, 0) * 100
    ) / 100;

  return {
    isTeacherPa,
    cartaDocenteAnnualEur,
    latestRpdFixedEur,
    totalAccessoriScuolaEur,
    latestAccessoriScuolaEur,
    currentYearAccessoriScuolaEur,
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
    inpsContributiveSource,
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
    totalMealVouchersEur,
    totalMealVouchersCount,
    latestMealVouchersEur,
    latestMealVouchersCount,
    latestMealVoucherUnitEur,
    avgMonthlyMealVouchersEur,
    currentYearMealVouchersEur,
    currentYearMealVouchersCount,
    effectiveTaxAndInpsPct,
    estimatedAnnualTfrEur: Math.round(baseRalForMontante * 0.0691),
    estimatedAnnualInpsTotalEur: Math.round(baseRalForMontante * inpsRate),
    latestTfrFundTotalEur,
    tfrFundSource,
    latestLeaveBalances,
    latestPartTimePct,
    targetProjection,
    monthlySeries,
    annualSeries,
    projectionSeries,
    scenarios,
  };
}

// ---------------------------------------------------------------------------
// 0-AI Local Parsers for Official INPS, CU / CUD & Fondo Pensione PDFs
// ---------------------------------------------------------------------------

export interface ParsedOfficialCareerRalItem {
  year: number;
  ralEur: number;
  netAnnualEur?: number;
  taxableIrpefEur?: number;
  inpsWorkerEur?: number;
  irpefPaidEur?: number;
  regionalSurtaxEur?: number;
  municipalSurtaxEur?: number;
  irpefGrossEur?: number;
  irpefDeductionsEur?: number;
  trattamentoIntegrativoEur?: number;
  tfrAccruedAziendaEur?: number;
  tfrAccruedFondoEur?: number;
  welfareBenefitEur?: number;
  healthFundEur?: number;
  workedDays?: number;
  company?: string;
  notes?: string;
}

export interface ParsedOfficialCareerDocument {
  kind: OfficialCareerDocKind | null;
  holder: WorkHolderId | null;
  birthYear?: number;
  gender?: 'M' | 'F';
  // INPS Estratto Conto / La mia pensione futura
  montanteEur?: number;
  totalContributiveYears?: number;
  totalContributiveWeeks?: number;
  earliestWorkYear?: number;
  refDate?: string;
  // CU / CUD & INPS historical wages
  annualRals: ParsedOfficialCareerRalItem[];
  tfrAccruedEur?: number;
  tfrAccruedAziendaEur?: number;
  tfrAccruedFondoEur?: number;
  cuRefYear?: number;
  companyName?: string;
  contractType?: WorkCareerProfile['contractType'];
  hireDate?: string;
  hireYear?: number;
  // Fondo Pensione Prospetto Annuale
  fondoName?: string;
  fondoBalanceEur?: number;
  fondoExtraPct?: number;
  summaryHighlights: string[];
}

function extractBirthGenderFromCodiceFiscale(
  text: string,
  expectedHolder?: WorkHolderId | null
): { birthYear?: number; gender?: 'M' | 'F' } {
  const matches =
    text.match(/\b([A-Z]{6})(\d{2})([A-EHLMPRST])(\d{2})([A-Z]\d{3}[A-Z])\b/gi) || [];
  if (matches.length === 0) return {};

  const currentYY = new Date().getFullYear() % 100;
  for (const cfRaw of matches) {
    const cf = cfRaw.toUpperCase();
    if (expectedHolder === 'maurizio' && !cf.startsWith('MNRMRZ')) continue;
    if (expectedHolder === 'roberta' && !cf.startsWith('DLLRRT')) continue;
    const yy = Number(cf.slice(6, 8));
    const dayRaw = Number(cf.slice(9, 11));
    if (!Number.isFinite(yy) || !Number.isFinite(dayRaw)) continue;
    const day = dayRaw > 40 ? dayRaw - 40 : dayRaw;
    if (day < 1 || day > 31) continue;
    const gender: 'M' | 'F' = dayRaw > 40 ? 'F' : 'M';
    const birthYear = yy <= Math.max(8, currentYY - 12) ? 2000 + yy : 1900 + yy;
    if (birthYear >= 1945 && birthYear <= 2012) {
      return { birthYear, gender };
    }
  }
  return {};
}

export function parseOfficialCareerDocumentText(
  rawText: string,
  fileName = '',
  opts?: {
    denseText?: string;
    title?: string;
    provider?: string;
    notes?: string;
    referenceCode?: string;
    preferredHolder?: WorkHolderId | null;
  }
): ParsedOfficialCareerDocument {
  const combined = [rawText || '', opts?.denseText || ''].filter(Boolean).join('\n');
  const lines = combined
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const normAll = [
    opts?.title || '',
    opts?.provider || '',
    opts?.notes || '',
    fileName,
    combined,
  ]
    .filter(Boolean)
    .join('\n')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  let kind = getOfficialCareerDocKind({
    referenceCode: opts?.referenceCode,
    title: opts?.title,
    fileName,
    provider: opts?.provider,
    notes: opts?.notes,
  });

  if (!kind) {
    if (looksLikeCertificazioneUnicaText(normAll)) {
      kind = 'cu_cud';
    } else if (
      /estratto\s*conto\s*(?:contributivo|certificativo|unificato)|fascicolo\s*previdenziale|posizione\s*assicurativa(?!\s*territoriale)|la\s*mia\s*pensione\s*futura|montante\s*contributivo|settimane\s*utili.*pensione/.test(
        normAll
      )
    ) {
      kind = 'inps_estratto';
    } else if (
      /fondo\s*pensione|previdenza\s*complementare|posizione\s*individuale\s*maturata|prospetto\s*(?:delle\s*)?prestazioni\s*pensionistiche|\bcometa\b|\bespero\b|\bperseo\s*sirio\b|\bfon\.?\s*te\b|\bsecondapensione\b/.test(
        normAll
      )
    ) {
      kind = 'fondo_pensione';
    }
  }

  const detectedHolder =
    detectPayslipHolderFromText(combined, [fileName, opts?.title || ''].join(' ')) ||
    opts?.preferredHolder ||
    null;

  const cfMeta = extractBirthGenderFromCodiceFiscale(combined, detectedHolder);
  const summaryHighlights: string[] = [];

  if (!kind) {
    return {
      kind: null,
      holder: detectedHolder,
      ...cfMeta,
      annualRals: [],
      summaryHighlights,
    };
  }

  const currentYear = new Date().getFullYear();
  const annualRalsMap = new Map<
    number,
    { year: number; ralEur: number; company?: string; notes?: string }
  >();

  // 1) Estratto Conto Contributivo INPS / La mia pensione futura
  if (kind === 'inps_estratto') {
    const montanteEur =
      pickLabeledValueAdjacent(
        lines,
        [
          /\bmontante\s*(?:contributivo|complessivo|individuale|maturato)?(?:\s*al\s*\d{2}[\/\-.]\d{2}[\/\-.]\d{4})?\b/,
          /\btotale\s*montante\b/,
          /\bvalore\s*(?:del\s*)?montante\b/,
          /\bcontributi\s*accumulati\b/,
        ],
        { minEur: 400, maxEur: 3_000_000 }
      ) ??
      pickBestMonthlyValue(
        lines,
        [
          /\bmontante\s*(?:contributivo|complessivo|individuale|maturato)\b/,
          /\btotale\s*montante\b/,
        ],
        [/stimato\s*alla\s*pensione/, /proiezione/],
        { minEur: 400, maxEur: 3_000_000, preferLarger: true }
      );

    // Reference date near header/montante
    let refDate: string | undefined;
    const refMatch = combined.match(
      /(?:aggiornato\s*al|situazione\s*al|montante\s*(?:contributivo\s*)?al|estratto\s*conto\s*al|data\s*elaborazione)\s*[:\-]?\s*(\d{2}[\/\-.]\d{2}[\/\-.](?:20\d{2}))/i
    );
    if (refMatch) {
      refDate = refMatch[1].replace(/[.\-]/g, '/');
    } else {
      const anyDate = combined.slice(0, 1200).match(/\b(\d{2}\/\d{2}\/(20[1-3]\d))\b/);
      if (anyDate) refDate = anyDate[1];
    }

    // Total weeks OR years + months
    let totalContributiveWeeks: number | undefined;
    const weeksMatch =
      normAll.match(
        /totale\s*settimane(?:\s*utili)?(?:\s*(?:ai\s*fini|per)\s*(?:il\s*)?(?:diritto|calcolo|pensione))?\s*[:\-]?\s*(\d{1,4})\b/
      ) ||
      normAll.match(/\bsettimane\s*(?:complessive|totali|utili)\s*[:\-]?\s*(\d{1,4})\b/) ||
      normAll.match(/\b(\d{2,4})\s*settimane\s*(?:utili|contributive|complessive)\b/);
    if (weeksMatch) {
      const w = Number(weeksMatch[1]);
      if (Number.isFinite(w) && w >= 1 && w <= 2600) {
        totalContributiveWeeks = w;
      }
    }

    let totalContributiveYears: number | undefined;
    const ymMatch = normAll.match(
      /(?:anzianita\s*contributiva|contributi\s*(?:versati|maturati)|totale\s*contributi)\s*[:\-]?\s*(\d{1,2})\s*anni(?:\s*(?:e\s*)?(\d{1,2})\s*mesi)?/
    );
    if (ymMatch) {
      const yrs = Number(ymMatch[1]);
      const mos = ymMatch[2] ? Number(ymMatch[2]) : 0;
      if (Number.isFinite(yrs) && yrs >= 0 && yrs <= 50) {
        totalContributiveYears = Math.round((yrs + Math.min(11, mos) / 12) * 10) / 10;
      }
    } else if (totalContributiveWeeks !== undefined) {
      totalContributiveYears = Math.round((totalContributiveWeeks / 52) * 10) / 10;
    }

    // Earliest work year & annual retributions from INPS rows
    let earliestWorkYear: number | undefined;
    const minValidYear = cfMeta.birthYear ? Math.max(1970, cfMeta.birthYear + 14) : 1975;
    for (const line of lines) {
      const ascii = stripDiacriticsPreserveLen(line).toLowerCase();
      if (/nascita|data\s*di\s*nascita|stampato\s*il|elaborat/i.test(ascii)) continue;

      const periodMatches = [
        ...line.matchAll(/\b\d{2}[\/\-.]\d{2}[\/\-.](19[7-9]\d|20[0-3]\d)\b/g),
      ];
      const yearsOnLine: number[] = [];
      for (const pm of periodMatches) {
        const y = Number(pm[1]);
        if (y >= minValidYear && y <= currentYear) {
          yearsOnLine.push(y);
        }
      }
      if (
        yearsOnLine.length > 0 &&
        /dal|al\b|dipendent|lavoro|imponibile|retribuz|settiman|sett\.|contrib|aziend/.test(ascii)
      ) {
        for (const y of yearsOnLine) {
          if (earliestWorkYear === undefined || y < earliestWorkYear) {
            earliestWorkYear = y;
          }
        }
      }

      // Row representing annual taxable wage (e.g. "01/01/2023 31/12/2023 Lavoro Dipendente 52 sett. 38.420,00")
      const fullYearPeriod = line.match(
        /\b\d{2}[\/\-.]\d{2}[\/\-.](19[89]\d|20[0-3]\d)\b[^\n]{0,65}\b\d{2}[\/\-.]\d{2}[\/\-.](19[89]\d|20[0-3]\d)\b/
      );
      if (fullYearPeriod && fullYearPeriod[1] === fullYearPeriod[2]) {
        const yr = Number(fullYearPeriod[1]);
        if (yr >= 1985 && yr <= currentYear) {
          const moneyVals = extractMoneyCandidatesFromLine(line).filter(
            (v) => v >= 2_500 && v <= 400_000
          );
          if (moneyVals.length > 0 && (!montanteEur || moneyVals[0] !== montanteEur)) {
            const wage = moneyVals[moneyVals.length - 1];
            const prev = annualRalsMap.get(yr);
            if (!prev) {
              annualRalsMap.set(yr, {
                year: yr,
                ralEur: wage,
                notes: 'Da Estratto Conto INPS',
              });
            } else if (wage > prev.ralEur && prev.ralEur + wage < 400_000) {
              annualRalsMap.set(yr, {
                year: yr,
                ralEur: Math.round((prev.ralEur + wage) * 100) / 100,
                notes: 'Da Estratto Conto INPS',
              });
            }
          }
        }
      }
    }

    if (typeof montanteEur === 'number' && montanteEur > 0) {
      summaryHighlights.push(
        `Montante INPS: ${new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(montanteEur)}`
      );
    }
    if (typeof totalContributiveYears === 'number' && totalContributiveYears > 0) {
      summaryHighlights.push(
        `Contributi: ${totalContributiveYears.toFixed(1).replace('.', ',')} anni${totalContributiveWeeks ? ` (${totalContributiveWeeks} sett.)` : ''}`
      );
    }
    if (earliestWorkYear) {
      summaryHighlights.push(`Inizio carriera: ${earliestWorkYear}`);
    }
    if (annualRalsMap.size > 0) {
      summaryHighlights.push(`${annualRalsMap.size} anni di retribuzioni rilevati`);
    }

    return {
      kind,
      holder: detectedHolder,
      ...cfMeta,
      montanteEur,
      totalContributiveYears,
      totalContributiveWeeks,
      earliestWorkYear,
      refDate,
      annualRals: Array.from(annualRalsMap.values()).sort((a, b) => a.year - b.year),
      summaryHighlights,
    };
  }

  // 2) Certificazione Unica (CU / ex CUD)
  if (kind === 'cu_cud') {
    const primarySource = rawText?.trim() ? rawText : opts?.denseText || '';
    const cuLines = primarySource
      .split(/\r?\n/)
      .map((l) => l.replace(/\s+/g, ' ').trim())
      .filter(Boolean);

    const cuMeta = extractCertificazioneUnicaMetadata(primarySource, fileName, {
      denseText: opts?.denseText,
      preferredHolder: detectedHolder,
      existingProvider: opts?.provider,
    });
    const incomeYear = cuMeta.incomeYear;
    const company =
      cuMeta.provider && !/datore\s*di\s*lavoro/i.test(cuMeta.provider)
        ? cuMeta.provider
        : undefined;
    const refDate = cuMeta.issueDate || undefined;

    let taxableIrpefEur: number | undefined;
    let contractType: WorkCareerProfile['contractType'] | undefined;
    let workedDays: number | undefined;
    let hireDate: string | undefined;
    let hireYear: number | undefined;
    let irpefPaidEur: number | undefined;
    let regionalSurtaxEur: number | undefined;
    let municipalSurtaxEur: number | undefined;
    let irpefGrossEur: number | undefined;
    let irpefDeductionsEur: number | undefined;
    let trattamentoIntegrativoEur: number | undefined;
    let healthFundEur: number | undefined;
    let welfareBenefitEur: number | undefined;
    let inpsImponibileEur: number | undefined;
    let inpsWorkerEur: number | undefined;
    let tfrAccruedAziendaEur: number | undefined;
    let tfrAccruedFondoEur: number | undefined;

    let section: 'fiscal' | 'inps_s1' | 'inps_s2' | 'inail' | 'annotazioni' = 'fiscal';

    for (let i = 0; i < cuLines.length; i++) {
      const line = cuLines[i];
      const ascii = stripDiacriticsPreserveLen(line).toLowerCase();

      if (
        /\bannotazioni\b/.test(ascii) &&
        (ascii.length < 40 || /cod\.?\s*[a-z]{2}/i.test(ascii) || /^(?:descrizione\s+)?annotazioni/i.test(ascii))
      ) {
        section = 'annotazioni';
      } else if (/dati\s*previdenziali|sezione\s*1\b.*inps|inps\s*lavoratori\s*subordinati(?!\s+gestione\s+pubblica)/i.test(ascii)) {
        section = 'inps_s1';
      } else if (/sezione\s*2\b.*dipendenti\s*pubblici|inps\s*lavoratori.*gestione\s*pubblica/i.test(ascii)) {
        section = 'inps_s2';
      } else if (/dati\s*assicurativi\s*inail/i.test(ascii)) {
        section = 'inail';
      } else if (
        /trattamento\s*di\s*fine\s*rapporto,\s*altre\s*indennita/i.test(ascii) ||
        /\bt\.?f\.?r\.?\b.*accantonat/i.test(ascii)
      ) {
        section = 'fiscal';
      }

      if (section === 'annotazioni') {
        if (taxableIrpefEur === undefined && /cod\.?\s*ai/i.test(ascii)) {
          const near = cuLines.slice(i, i + 4).join(' ');
          const m = near.match(/importo\s*euro\s*[:\-]?\s*(\d{1,3}(?:\.\d{3})*,\d{2}|\d+,\d{2})/i);
          if (m) {
            const v = parseItalianEuroNumber(m[1]);
            if (v && v >= 1_000 && v <= 500_000) taxableIrpefEur = v;
          }
        }
        continue;
      }

      if (section === 'inail') continue;

      const getCuValueRow = (idx: number): string | null => {
        for (let offset = 1; offset <= 2; offset++) {
          const cand = cuLines[idx + offset];
          if (!cand) break;
          if (extractMoneyCandidatesFromLine(cand).length > 0) return cand;
          if (/\d{1,3}\s+\d{1,3}\s+\d{1,3}/.test(cand)) break;
        }
        return cuLines[idx + 1] || null;
      };

      if (section === 'inps_s1' || section === 'inps_s2') {
        const inlineImponibileS1 =
          section === 'inps_s1'
            ? line.match(/(?:^|\s)4\s+(\d{1,3}(?:\.\d{3})*,\d{2}|\d+,\d{2})(?=\s|$)/)
            : line.match(/(?:^|\s)18\s+(\d{1,3}(?:\.\d{3})*,\d{2}|\d+,\d{2})(?=\s|$)/);
        if (inlineImponibileS1) {
          const val = parseItalianEuroNumber(inlineImponibileS1[1]);
          if (val && val >= 1_000 && val <= 500_000) {
            inpsImponibileEur = val;
            if (section === 'inps_s2') contractType = contractType || 'pa';
          }
        }
        const inlineInpsS1 =
          section === 'inps_s1'
            ? line.match(/(?:^|\s)(?:5|6)\s+(\d{1,3}(?:\.\d{3})*,\d{2}|\d+,\d{2})(?=\s|$)/)
            : line.match(/(?:^|\s)20\s+(\d{1,3}(?:\.\d{3})*,\d{2}|\d+,\d{2})(?=\s|$)/);
        if (inlineInpsS1) {
          const val = parseItalianEuroNumber(inlineInpsS1[1]);
          if (val && val >= 50 && val <= 100_000) {
            inpsWorkerEur = val;
            if (section === 'inps_s2') contractType = contractType || 'pa';
          }
        }
        // Stacked INPS header -> values row fallback (e.g. "4 5 6" or "4 Imponibile ... 5 Contributi ...")
        if (
          section === 'inps_s1' &&
          (/(?:^|\b)4\s+5\b/.test(ascii) ||
            (/\b4\s+imponibile\b/i.test(ascii) &&
              /\b5\s+contributi\b/i.test(ascii) &&
              extractMoneyCandidatesFromLine(line).length === 0)) &&
          i + 1 < cuLines.length
        ) {
          const vRow = getCuValueRow(i);
          if (vRow) {
            const vals = extractMoneyCandidatesFromLine(vRow);
            if (vals.length >= 1 && inpsImponibileEur === undefined && vals[0] >= 1_000) {
              inpsImponibileEur = vals[0];
            }
            if (vals.length >= 2 && inpsWorkerEur === undefined && vals[1] >= 50 && vals[1] <= 100_000) {
              inpsWorkerEur = vals[1];
            }
          }
        }
        if (
          section === 'inps_s2' &&
          /(?:^|\b)18\s+19\s+20\b/.test(ascii) &&
          i + 1 < cuLines.length
        ) {
          const vRow = getCuValueRow(i);
          if (vRow) {
            const vals = extractMoneyCandidatesFromLine(vRow);
            if (vals.length >= 1 && inpsImponibileEur === undefined && vals[0] >= 1_000) {
              inpsImponibileEur = vals[0];
              contractType = contractType || 'pa';
            }
            if (vals.length >= 2 && inpsWorkerEur === undefined) {
              const workerCand = vals.find((v, idx) => idx > 0 && v >= 50 && v <= 100_000);
              if (workerCand !== undefined) inpsWorkerEur = workerCand;
            }
          }
        }
        continue;
      }

      // 1..4 Redditi di lavoro dipendente (Punto 1 indeterminato / Punto 2 determinato; e.g. "COMPILAZIONE 1 2 3 4")
      if (/(?:^|\b)1\s+2\s+3\s+4(?:\b|$)/.test(ascii) && i + 1 < cuLines.length) {
        const vRow = getCuValueRow(i);
        const vals = vRow
          ? extractMoneyCandidatesFromLine(vRow).filter((v) => v >= 500 && v <= 500_000)
          : [];
        if (vals.length > 0 && taxableIrpefEur === undefined) {
          taxableIrpefEur = vals[0];
        }
      }

      // Fallback box 449 inline ("449 28108,73 451 ...")
      if (taxableIrpefEur === undefined && /\b449\b/.test(ascii)) {
        const m449 = line.match(/\b449\s+(\d{1,3}(?:\.\d{3})*,\d{2}|\d+,\d{2})\b/);
        if (m449) {
          const v = parseItalianEuroNumber(m449[1]);
          if (v && v >= 500 && v <= 500_000) taxableIrpefEur = v;
        }
      }

      // 5..11 Numero giorni, Data inizio (8), Data cessazione (9), In forza (10)
      if (/(?:^|\b)5\s+6\b.*\b8\b.*\b10\b/.test(ascii) && i + 1 < cuLines.length) {
        const nextLine = cuLines[i + 1];
        const mDaysDate = nextLine.match(
          /^\s*(\d{1,3})\s+(0?[1-9]|[12]\d|3[01])\s+(0?[1-9]|1[0-2])\s+(19[7-9]\d|20[0-3]\d)\b/
        );
        if (mDaysDate) {
          const dVal = Number(mDaysDate[1]);
          if (dVal >= 1 && dVal <= 366) workedDays = dVal;
          hireDate = formatSlashDateParts(
            Number(mDaysDate[2]),
            Number(mDaysDate[3]),
            Number(mDaysDate[4])
          );
          hireYear = Number(mDaysDate[4]);
        } else {
          const dMatch = nextLine.match(/\b(\d{1,3})\b/);
          if (dMatch) {
            const dVal = Number(dMatch[1]);
            if (dVal >= 1 && dVal <= 366) workedDays = dVal;
          }
        }
      }

      // 21 22 26 27 29 (IRPEF netta, Add. Regionale, Acconto Com. anno, Saldo Com. anno, Acconto Com. successivo)
      if (
        (/(?:^|\b)21\s+22\b/.test(ascii) ||
          (/\b21\s+ritenute\s+irpef\b/i.test(ascii) &&
            /\b22\b/i.test(ascii) &&
            extractMoneyCandidatesFromLine(line).length === 0)) &&
        i + 1 < cuLines.length
      ) {
        const vRow = getCuValueRow(i);
        const vals = vRow ? extractMoneyCandidatesFromLine(vRow) : [];
        if (vals.length >= 1 && irpefPaidEur === undefined) irpefPaidEur = vals[0];
        if (vals.length >= 2 && regionalSurtaxEur === undefined) regionalSurtaxEur = vals[1];
        const headerBoxes = (ascii.match(/\b\d{1,3}\b/g)?.map(Number) || []).filter((n) =>
          [21, 22, 26, 27, 29].includes(n)
        );
        if (headerBoxes.length === 5 && vals.length === 5) {
          // Exact 5-column alignment: [21, 22, 26, 27, 29] -> add 26 + 27 for current fiscal year municipal surtax
          municipalSurtaxEur = Math.round((vals[2] + vals[3]) * 100) / 100;
        } else if (headerBoxes.includes(27) && vals.length >= 3) {
          // Partial values: include everything between 22 and final acconto 29
          const stopIdx = headerBoxes.includes(29) && vals.length >= 4 ? vals.length - 1 : vals.length;
          const mSum = vals.slice(2, stopIdx).reduce((s, x) => s + x, 0);
          municipalSurtaxEur = Math.round(mSum * 100) / 100;
        }
      }

      // Inline Dettaglio Detrazioni: "361 6478,06 362 367 1965,45 368 1000,00"
      if (/\b361\b/.test(ascii)) {
        const m361 = line.match(/\b361\s+(\d{1,3}(?:\.\d{3})*,\d{2}|\d+,\d{2})\b/);
        if (m361) {
          const v = parseItalianEuroNumber(m361[1]);
          if (v !== null) irpefGrossEur = v;
        }
      }

      // 373 374 375 376 (Totale detrazioni, Imposta netta)
      if (/(?:^|\b)373\s+374\s+375\b/.test(ascii) && i + 1 < cuLines.length) {
        const vRow = getCuValueRow(i);
        const vals = vRow ? extractMoneyCandidatesFromLine(vRow) : [];
        if (vals.length === 2) {
          irpefDeductionsEur = vals[0];
          if (irpefPaidEur === undefined) irpefPaidEur = vals[1];
        } else if (vals.length === 1 && irpefGrossEur !== undefined) {
          if (irpefPaidEur !== undefined && Math.abs(vals[0] - irpefPaidEur) <= 1) {
            // Only 375 printed
          } else {
            irpefDeductionsEur = vals[0];
          }
        }
      }

      // 390 391 392 (Trattamento integrativo: 390=2 non erogato, else 391 erogato)
      if (/(?:^|\b)390\s+391\b/.test(ascii) && i + 1 < cuLines.length) {
        const vRow = getCuValueRow(i);
        const mVals = vRow ? extractMoneyCandidatesFromLine(vRow) : [];
        if (vRow && mVals.length >= 1 && !/^\s*2\b/.test(vRow)) {
          trattamentoIntegrativoEur = mVals[0];
        }
      }

      // 440 441 442 ... (Contributi assistenza sanitaria, box 441)
      if (/\b441\b.*\b442\b/.test(ascii) && i + 1 < cuLines.length) {
        const vRow = getCuValueRow(i);
        const vals = vRow ? extractMoneyCandidatesFromLine(vRow) : [];
        if (vals.length > 0 && healthFundEur === undefined) {
          healthFundEur = vals[0];
        }
      }

      // 473 474 475 ... (Benefit / Welfare esente, box 474/475)
      if (/\b474\b.*\b475\b/.test(ascii) && i + 1 < cuLines.length) {
        const vRow = getCuValueRow(i);
        const vals = vRow ? extractMoneyCandidatesFromLine(vRow) : [];
        if (vals.length > 0 && welfareBenefitEur === undefined) {
          welfareBenefitEur = vals[0];
        }
      }

      // 806 807 808 809 810 (TFR accantonato in azienda / fondo Tesoreria)
      if (/(?:^|\b)806\s+807\s+808\s+809\s+810\b/.test(ascii) && i + 1 < cuLines.length) {
        const vRow = getCuValueRow(i);
        const vals = vRow ? extractMoneyCandidatesFromLine(vRow) : [];
        if (vals.length > 0) {
          tfrAccruedAziendaEur = Math.round(vals.reduce((s, x) => s + x, 0) * 100) / 100;
        }
      }

      // 811 812 813 920 (TFR versato al fondo vs 920 Imposta sostitutiva rivalutazione TFR)
      if (/(?:^|\b)811\s+812\s+813\b/.test(ascii) && i + 1 < cuLines.length) {
        const vRow = getCuValueRow(i);
        const vals = vRow ? extractMoneyCandidatesFromLine(vRow) : [];
        if (vals.length > 0) {
          const has920 = /\b920\b/.test(ascii);
          if (has920 && vals.length === 1 && vals[0] <= 250 && (tfrAccruedAziendaEur || 0) > 0) {
            // Single small figure on row containing 920 is TFR revaluation tax (e.g. 25,08 €), not fondo balance
          } else if (has920 && vals.length >= 2) {
            tfrAccruedFondoEur = Math.round(vals.slice(0, -1).reduce((s, x) => s + x, 0) * 100) / 100;
          } else {
            tfrAccruedFondoEur = Math.round(vals.reduce((s, x) => s + x, 0) * 100) / 100;
          }
        }
      }
    }

    // Fallbacks if table labels differed from standard Agenzia Entrate row grid
    if (taxableIrpefEur === undefined) {
      taxableIrpefEur =
        pickLabeledValueAdjacent(
          cuLines,
          [
            /\bredditi\s*(?:di\s*)?lavoro\s*dipendente(?:\s*e\s*assimilati)?(?:\s*a\s*tempo\s*(?:in)?determinato)?\b/,
            /\b1\s+redditi\s*di\s*lavoro\s*dipendente\b/,
            /\bimponibile\s*fiscale\b/,
          ],
          { minEur: 1_000, maxEur: 500_000 }
        ) ??
        pickBestMonthlyValue(
          cuLines,
          [/\bredditi\s*(?:di\s*)?lavoro\s*dipendente(?:\s*e\s*assimilati)?\b/],
          [/ritenut/, /detrazion/, /addizional/],
          { minEur: 1_000, maxEur: 500_000, preferLarger: true }
        );
    }
    if (inpsImponibileEur === undefined) {
      inpsImponibileEur = pickLabeledValueAdjacent(
        cuLines,
        [/\bimponibile\s*(?:previdenziale|inps|pensionistico)\b/],
        { minEur: 1_000, maxEur: 500_000 }
      );
    }

    if (!contractType) {
      if (
        (company && /\bnoipa\b|\bministero\s+(?:dell['’]?\s*)?istruzione|comparto\s+scuola/i.test(company)) ||
        /\bministero\s+(?:dell['’]?\s*)?istruzione|pubblic[oi]\s+impieg|comparto\s+scuola|\bnoipa\b(?!\s*dichiarante)/i.test(
          normAll
        )
      ) {
        contractType = 'pa';
      } else if (taxableIrpefEur !== undefined) {
        contractType = /tempo\s*determinato/i.test(normAll) && !/tempo\s*indeterminato/i.test(normAll)
          ? 'determinato'
          : 'indeterminato';
      }
    }

    // Best RAL = INPS Imponibile Previdenziale (gross before worker INPS), falling back to IRPEF taxable
    const ralEur =
      typeof inpsImponibileEur === 'number' &&
      inpsImponibileEur > 0 &&
      (!taxableIrpefEur ||
        (inpsImponibileEur >= taxableIrpefEur * 0.9 && inpsImponibileEur <= taxableIrpefEur * 1.65))
        ? inpsImponibileEur
        : taxableIrpefEur;

    const totalTaxPaidEur =
      (irpefPaidEur ?? 0) + (regionalSurtaxEur ?? 0) + (municipalSurtaxEur ?? 0);
    const netAnnualEur =
      typeof taxableIrpefEur === 'number' &&
      taxableIrpefEur > 0 &&
      typeof irpefPaidEur === 'number'
        ? Math.max(
            0,
            Math.round(
              (taxableIrpefEur - totalTaxPaidEur + (trattamentoIntegrativoEur ?? 0)) * 100
            ) / 100
          )
        : undefined;

    const totalCuTfrEur =
      tfrAccruedAziendaEur !== undefined || tfrAccruedFondoEur !== undefined
        ? Math.round(((tfrAccruedAziendaEur ?? 0) + (tfrAccruedFondoEur ?? 0)) * 100) / 100
        : undefined;

    if (incomeYear && typeof ralEur === 'number' && ralEur > 0) {
      annualRalsMap.set(incomeYear, {
        year: incomeYear,
        ralEur,
        ...(netAnnualEur !== undefined ? { netAnnualEur } : {}),
        ...(taxableIrpefEur !== undefined ? { taxableIrpefEur } : {}),
        ...(inpsWorkerEur !== undefined ? { inpsWorkerEur } : {}),
        ...(irpefPaidEur !== undefined ? { irpefPaidEur } : {}),
        ...(regionalSurtaxEur !== undefined ? { regionalSurtaxEur } : {}),
        ...(municipalSurtaxEur !== undefined ? { municipalSurtaxEur } : {}),
        ...(irpefGrossEur !== undefined ? { irpefGrossEur } : {}),
        ...(irpefDeductionsEur !== undefined ? { irpefDeductionsEur } : {}),
        ...(trattamentoIntegrativoEur !== undefined ? { trattamentoIntegrativoEur } : {}),
        ...(tfrAccruedAziendaEur !== undefined ? { tfrAccruedAziendaEur } : {}),
        ...(tfrAccruedFondoEur !== undefined ? { tfrAccruedFondoEur } : {}),
        ...(welfareBenefitEur !== undefined ? { welfareBenefitEur } : {}),
        ...(healthFundEur !== undefined ? { healthFundEur } : {}),
        ...(workedDays !== undefined ? { workedDays } : {}),
        company,
        notes: 'Da Certificazione Unica (CU)',
      });
      summaryHighlights.push(
        `RAL ${incomeYear} (CU): ${new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(ralEur)}`
      );
      if (netAnnualEur !== undefined) {
        summaryHighlights.push(
          `Netto CU: ${new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(netAnnualEur)}`
        );
      }
    }
    if (typeof tfrAccruedAziendaEur === 'number' && tfrAccruedAziendaEur > 0) {
      summaryHighlights.push(
        `TFR in azienda: ${new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(tfrAccruedAziendaEur)}`
      );
    } else if (typeof tfrAccruedFondoEur === 'number' && tfrAccruedFondoEur > 0) {
      summaryHighlights.push(
        `TFR al fondo: ${new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(tfrAccruedFondoEur)}`
      );
    }

    return {
      kind,
      holder: detectedHolder,
      ...cfMeta,
      refDate,
      cuRefYear: incomeYear ?? undefined,
      companyName: company,
      contractType,
      hireDate,
      hireYear,
      tfrAccruedEur: totalCuTfrEur,
      tfrAccruedAziendaEur,
      tfrAccruedFondoEur,
      annualRals: Array.from(annualRalsMap.values()),
      summaryHighlights,
    };
  }

  // 3) Prospetto / Rendiconto Annuale Fondo Pensione
  let fondoName =
    opts?.provider && !/fondo\s*pensione|archivio|casa/i.test(opts.provider)
      ? opts.provider
      : undefined;
  if (!fondoName) {
    const knownFunds: [RegExp, string][] = [
      [/\bespero\b/i, 'Fondo Espero'],
      [/\bperseo\s*sirio\b/i, 'Fondo Perseo Sirio'],
      [/\bcometa\b/i, 'Fondo Cometa'],
      [/\bfon\.?\s*te\b/i, 'Fondo Fon.Te.'],
      [/\bsecondapensione\b/i, 'Amundi SecondaPensione'],
      [/\ballianz\s*insieme\b/i, 'Allianz Insieme'],
      [/\bmefop\b|\bmetafondo\b/i, 'Metafondo'],
      [/\bprevindai\b/i, 'Previndai'],
      [/\bfopen\b/i, 'Fopen'],
      [/\bprevaer\b/i, 'Prevaer'],
      [/\bpriamo\b/i, 'Fondo Priamo'],
      [/\balifond\b/i, 'Alifond'],
      [/\bprevimoda\b/i, 'Previmoda'],
      [/\blaborfonds\b/i, 'Laborfonds'],
      [/\bsolidarieta\s*veneto\b/i, 'Solidarietà Veneto'],
      [/\barca\s*previdenza\b/i, 'Arca Previdenza'],
      [/\bgenerali\b/i, 'Generali Fondo Pensione'],
    ];
    for (const [rx, name] of knownFunds) {
      if (rx.test(combined)) {
        fondoName = name;
        break;
      }
    }
    if (!fondoName) {
      const fnMatch = combined.match(/fondo\s*pensione\s+([A-Za-zÀ-ü0-9'\-\s]{3,32})/i);
      if (fnMatch) fondoName = `Fondo ${fnMatch[1].trim()}`.slice(0, 60);
    }
  }

  const fondoBalanceEur = pickLabeledValueAdjacent(
    lines,
    [
      /\bposizione\s*individuale(?:\s*maturata)?(?:\s*al\s*\d{2}[\/\-.]\d{2}[\/\-.]\d{4})?\b/,
      /\bcontrovalore\s*(?:della\s*)?posizione\b/,
      /\bsaldo\s*(?:finale|complessivo|al\s*31[\/\-.]12(?:\.\d{4})?|maturato)\b/,
      /\bcapitale\s*maturato\b/,
      /\bvalore\s*(?:complessivo\s*)?(?:maturato|della\s*posizione)\b/,
    ],
    { minEur: 50, maxEur: 2_000_000 }
  );

  let fondoExtraPct: number | undefined;
  const pctMatch = combined.match(
    /(?:contributo\s*(?:a\s*carico\s*)?(?:aderente|lavoratore|volontario)|aliquota\s*aderente)\s*[:\-]?\s*(\d{1,2}(?:[.,]\d{1,2})?)\s*%/i
  );
  if (pctMatch) {
    const pNum = Number(pctMatch[1].replace(',', '.'));
    if (Number.isFinite(pNum) && pNum >= 0 && pNum <= 20) {
      fondoExtraPct = Math.round(pNum * 100) / 100;
    }
  }

  if (fondoName) summaryHighlights.push(`Fondo: ${fondoName}`);
  if (typeof fondoBalanceEur === 'number' && fondoBalanceEur > 0) {
    summaryHighlights.push(
      `Saldo maturato: ${new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(fondoBalanceEur)}`
    );
  }
  if (typeof fondoExtraPct === 'number' && fondoExtraPct > 0) {
    summaryHighlights.push(`Contributo extra: ${fondoExtraPct.toFixed(1).replace('.', ',')}%`);
  }

  return {
    kind,
    holder: detectedHolder,
    ...cfMeta,
    fondoName,
    fondoBalanceEur,
    fondoExtraPct,
    annualRals: [],
    summaryHighlights,
  };
}

export function applyParsedOfficialCareerDocToProfile(
  profile: WorkCareerProfile,
  parsed: ParsedOfficialCareerDocument,
  docMeta: { docId: string; docLabel: string }
): { nextProfile: WorkCareerProfile; changed: boolean } {
  const alreadySynced = Boolean(profile.syncedCareerDocIds?.includes(docMeta.docId));
  let changed = false;
  let next: WorkCareerProfile = { ...profile };

  if (parsed.birthYear && parsed.birthYear !== next.birthYear) {
    next.birthYear = parsed.birthYear;
    changed = true;
  }
  if (parsed.gender && parsed.gender !== next.gender) {
    next.gender = parsed.gender;
    changed = true;
  }

  if (parsed.kind === 'inps_estratto') {
    if (
      typeof parsed.montanteEur === 'number' &&
      parsed.montanteEur > 0 &&
      parsed.montanteEur !== next.priorInpsMontanteEur
    ) {
      next.priorInpsMontanteEur = parsed.montanteEur;
      changed = true;
    }
    if (
      typeof parsed.totalContributiveYears === 'number' &&
      parsed.totalContributiveYears > 0 &&
      parsed.totalContributiveYears !== next.inpsTotalContributiveYears
    ) {
      next.inpsTotalContributiveYears = parsed.totalContributiveYears;
      changed = true;
    }
    if (parsed.refDate && parsed.refDate !== next.inpsMontanteRefDate) {
      next.inpsMontanteRefDate = parsed.refDate;
      changed = true;
    }
    if (
      typeof parsed.earliestWorkYear === 'number' &&
      parsed.earliestWorkYear >= 1965 &&
      parsed.earliestWorkYear < next.workStartYear
    ) {
      next.workStartYear = parsed.earliestWorkYear;
      changed = true;
    }
    if (next.inpsSourceDocId !== docMeta.docId) {
      next.inpsSourceDocId = docMeta.docId;
      next.inpsSourceDocLabel = docMeta.docLabel.slice(0, 80);
      changed = true;
    }
  }

  if (parsed.kind === 'fondo_pensione') {
    if (next.tfrDestination !== 'fondo_pensione') {
      next.tfrDestination = 'fondo_pensione';
      changed = true;
    }
    if (parsed.fondoName && parsed.fondoName !== next.fondoPensioneName) {
      next.fondoPensioneName = parsed.fondoName;
      changed = true;
    }
    if (
      typeof parsed.fondoBalanceEur === 'number' &&
      parsed.fondoBalanceEur > 0 &&
      parsed.fondoBalanceEur !== next.fondoPensioneBalanceEur
    ) {
      next.fondoPensioneBalanceEur = parsed.fondoBalanceEur;
      changed = true;
    }
    if (
      typeof parsed.fondoExtraPct === 'number' &&
      parsed.fondoExtraPct > 0 &&
      parsed.fondoExtraPct !== next.fondoPensioneExtraPct
    ) {
      next.fondoPensioneExtraPct = parsed.fondoExtraPct;
      changed = true;
    }
    if (next.fondoSourceDocId !== docMeta.docId) {
      next.fondoSourceDocId = docMeta.docId;
      next.fondoSourceDocLabel = docMeta.docLabel.slice(0, 80);
      changed = true;
    }
  }

  if (parsed.kind === 'cu_cud') {
    const latestKnownRalYear = next.ralHistory.reduce((mx, r) => (r.year > mx ? r.year : mx), 0);
    const cuYear = parsed.cuRefYear || parsed.annualRals[0]?.year || 0;
    const isLatestCu = cuYear >= latestKnownRalYear;

    if (
      parsed.companyName &&
      (isLatestCu || !next.companyName || /^(?:datore\s*di\s*lavoro|azienda|casa)/i.test(next.companyName)) &&
      parsed.companyName !== next.companyName
    ) {
      next.companyName = parsed.companyName;
      changed = true;
    }

    if (parsed.contractType && isLatestCu && parsed.contractType !== next.contractType) {
      next.contractType = parsed.contractType;
      changed = true;
    }

    if (
      typeof parsed.hireYear === 'number' &&
      parsed.hireYear >= 1970 &&
      !next.inpsSourceDocId &&
      parsed.hireYear < next.workStartYear
    ) {
      next.workStartYear = parsed.hireYear;
      changed = true;
    }

    if (
      typeof parsed.tfrAccruedAziendaEur === 'number' &&
      parsed.tfrAccruedAziendaEur > 0 &&
      (cuYear >= (next.cuTfrRefYear || 0) || next.cuTfrAziendaEur === undefined)
    ) {
      if (next.cuTfrAziendaEur !== parsed.tfrAccruedAziendaEur) {
        next.cuTfrAziendaEur = parsed.tfrAccruedAziendaEur;
        changed = true;
      }
      if (cuYear > 0 && next.cuTfrRefYear !== cuYear) {
        next.cuTfrRefYear = cuYear;
        changed = true;
      }
      if (next.cuTfrSourceDocId !== docMeta.docId) {
        next.cuTfrSourceDocId = docMeta.docId;
        next.cuTfrSourceDocLabel = docMeta.docLabel.slice(0, 80);
        changed = true;
      }
      // Remove legacy pollution where a previous version wrote CU azienda TFR into fondoPensioneBalanceEur
      if (
        !next.fondoSourceDocId &&
        next.tfrDestination !== 'fondo_pensione' &&
        Math.abs(next.fondoPensioneBalanceEur - parsed.tfrAccruedAziendaEur) <= 1
      ) {
        next.fondoPensioneBalanceEur = 0;
        changed = true;
      }
    }

    if (
      typeof parsed.tfrAccruedFondoEur === 'number' &&
      parsed.tfrAccruedFondoEur > 0 &&
      !next.fondoSourceDocId &&
      next.fondoPensioneBalanceEur <= 0
    ) {
      next.fondoPensioneBalanceEur = parsed.tfrAccruedFondoEur;
      changed = true;
    }
  }

  if (parsed.annualRals.length > 0) {
    const mergedMap = new Map<number, WorkRalHistoryItem>(
      next.ralHistory.map((item) => [item.year, { ...item }])
    );
    let ralModified = false;
    for (const r of parsed.annualRals) {
      const existing = mergedMap.get(r.year);
      if (!existing || parsed.kind === 'cu_cud' || existing.ralEur <= 0) {
        const nextItem: WorkRalHistoryItem = {
          year: r.year,
          ralEur: r.ralEur,
          ...(r.netAnnualEur !== undefined
            ? { netAnnualEur: r.netAnnualEur }
            : existing?.netAnnualEur !== undefined
              ? { netAnnualEur: existing.netAnnualEur }
              : {}),
          ...(r.taxableIrpefEur !== undefined ? { taxableIrpefEur: r.taxableIrpefEur } : {}),
          ...(r.inpsWorkerEur !== undefined ? { inpsWorkerEur: r.inpsWorkerEur } : {}),
          ...(r.irpefPaidEur !== undefined ? { irpefPaidEur: r.irpefPaidEur } : {}),
          ...(r.regionalSurtaxEur !== undefined ? { regionalSurtaxEur: r.regionalSurtaxEur } : {}),
          ...(r.municipalSurtaxEur !== undefined ? { municipalSurtaxEur: r.municipalSurtaxEur } : {}),
          ...(r.irpefGrossEur !== undefined ? { irpefGrossEur: r.irpefGrossEur } : {}),
          ...(r.irpefDeductionsEur !== undefined ? { irpefDeductionsEur: r.irpefDeductionsEur } : {}),
          ...(r.trattamentoIntegrativoEur !== undefined
            ? { trattamentoIntegrativoEur: r.trattamentoIntegrativoEur }
            : {}),
          ...(r.tfrAccruedAziendaEur !== undefined ? { tfrAccruedAziendaEur: r.tfrAccruedAziendaEur } : {}),
          ...(r.tfrAccruedFondoEur !== undefined ? { tfrAccruedFondoEur: r.tfrAccruedFondoEur } : {}),
          ...(r.welfareBenefitEur !== undefined ? { welfareBenefitEur: r.welfareBenefitEur } : {}),
          ...(r.healthFundEur !== undefined ? { healthFundEur: r.healthFundEur } : {}),
          ...(r.workedDays !== undefined ? { workedDays: r.workedDays } : {}),
          sourceDocId: docMeta.docId,
          company: r.company || existing?.company || next.companyName || undefined,
          level: existing?.level,
          notes: r.notes || existing?.notes,
        };
        if (!existing || JSON.stringify(existing) !== JSON.stringify(nextItem)) {
          mergedMap.set(r.year, nextItem);
          ralModified = true;
        }
      }
    }
    if (ralModified) {
      next = {
        ...next,
        ralHistory: Array.from(mergedMap.values()).sort((a, b) => a.year - b.year),
      };
      changed = true;
    }
  }

  if (next.officialCareerSyncVersion !== CURRENT_OFFICIAL_CAREER_SYNC_VERSION) {
    next.officialCareerSyncVersion = CURRENT_OFFICIAL_CAREER_SYNC_VERSION;
    changed = true;
  }

  if (!alreadySynced) {
    const nextIds = Array.from(
      new Set([...(next.syncedCareerDocIds || []), docMeta.docId])
    ).slice(-30);
    next.syncedCareerDocIds = nextIds;
    changed = true;
  }

  return { nextProfile: next, changed };
}

export interface ResolvedMealVoucherInfo {
  unitEur: number;
  sourceLabel: string | null;
  fromPayslip: boolean;
}

export function resolveLatestMealVoucherUnitEur(
  payslips: WorkPayslipEntry[],
  profiles?: Partial<Record<WorkHolderId, WorkCareerProfile>>,
  defaultUnitEur = 7
): ResolvedMealVoucherInfo {
  if (!Array.isArray(payslips) || payslips.length === 0) {
    return { unitEur: defaultUnitEur, sourceLabel: null, fromPayslip: false };
  }

  const teacherHolders = new Set<WorkHolderId>();
  const holdersInPayslips = Array.from(new Set(payslips.map((p) => p.holder)));
  for (const h of holdersInPayslips) {
    const prof = profiles?.[h];
    if (prof && isTeacherPaProfile(prof, payslips.filter((p) => p.holder === h))) {
      teacherHolders.add(h);
    }
  }

  const sortedNewestFirst = [...payslips]
    .filter((p) => !teacherHolders.has(p.holder))
    .sort((a, b) => {
      if (b.year !== a.year) return b.year - a.year;
      if (b.month !== a.month) return b.month - a.month;
      const tagWeight = (t?: 'Tredicesima' | 'Quattordicesima' | null) =>
        t === 'Quattordicesima' ? 1 : t === 'Tredicesima' ? 2 : 0;
      if (tagWeight(b.specialTag) !== tagWeight(a.specialTag)) {
        return tagWeight(b.specialTag) - tagWeight(a.specialTag);
      }
      return (b.updatedAtMs || 0) - (a.updatedAtMs || 0);
    });

  for (const p of sortedNewestFirst) {
    const ticketFallbackLine = p.lineItems?.find(
      (li) => li.kind === 'ticket' || /\bticket\s*pasto|\bbuon[oi]\s*past/i.test(li.description)
    );
    const ticketLineEur =
      typeof ticketFallbackLine?.informativeEur === 'number' && ticketFallbackLine.informativeEur > 0
        ? Math.round(ticketFallbackLine.informativeEur * 100) / 100
        : typeof ticketFallbackLine?.competenzeEur === 'number' && ticketFallbackLine.competenzeEur > 0
          ? Math.round(ticketFallbackLine.competenzeEur * 100) / 100
          : 0;
    const isPreV4Doubled =
      Boolean(p.parsedFromPdf) &&
      (p.deepVersion || 0) < 4 &&
      typeof p.mealVouchersTotalEur === 'number' &&
      ticketLineEur > 0 &&
      Math.abs(p.mealVouchersTotalEur - ticketLineEur * 2) <= 0.1;

    const vouchersTotal = isPreV4Doubled
      ? ticketLineEur
      : typeof p.mealVouchersTotalEur === 'number' && p.mealVouchersTotalEur > 0
        ? Math.round(p.mealVouchersTotalEur * 100) / 100
        : ticketLineEur;

    const rateMatch = ticketFallbackLine?.quantityOrBase?.match(
      /^(\d{1,3})\s*[×x]\s*(\d{1,3}(?:[.,]\d{1,2})?)/i
    );
    const buoniOnlyMatch = ticketFallbackLine?.quantityOrBase?.match(/^(\d{1,3})\s*buon/i);
    const parsedUnit = rateMatch ? Number(rateMatch[2].replace(',', '.')) : undefined;
    const parsedCount = rateMatch
      ? Number(rateMatch[1])
      : buoniOnlyMatch
        ? Number(buoniOnlyMatch[1])
        : undefined;

    let vouchersUnit =
      typeof p.mealVoucherUnitEur === 'number' && p.mealVoucherUnitEur > 0
        ? Math.round(p.mealVoucherUnitEur * 100) / 100
        : parsedUnit && Number.isFinite(parsedUnit) && parsedUnit > 0
          ? Math.round(parsedUnit * 100) / 100
          : null;

    const vouchersCount = isPreV4Doubled
      ? parsedCount && Number.isFinite(parsedCount) && parsedCount > 0
        ? Math.round(parsedCount)
        : typeof p.mealVouchersCount === 'number' && p.mealVouchersCount > 0
          ? Math.round(p.mealVouchersCount / 2)
          : vouchersTotal > 0 && vouchersUnit
            ? Math.round(vouchersTotal / vouchersUnit)
            : 0
      : typeof p.mealVouchersCount === 'number' && p.mealVouchersCount > 0
        ? Math.round(p.mealVouchersCount)
        : parsedCount && Number.isFinite(parsedCount) && parsedCount > 0
          ? Math.round(parsedCount)
          : vouchersTotal > 0 && vouchersUnit
            ? Math.round(vouchersTotal / vouchersUnit)
            : 0;

    if (!vouchersUnit && vouchersCount >= 2 && vouchersTotal > 0 && vouchersTotal <= 15) {
      vouchersUnit = vouchersTotal;
    } else if (!vouchersUnit && vouchersCount >= 1 && vouchersTotal > 0) {
      const implied = Math.round((vouchersTotal / vouchersCount) * 100) / 100;
      if (implied >= 2 && implied <= 25) {
        vouchersUnit = implied;
      }
    }

    if (vouchersUnit !== null && vouchersUnit >= 2 && vouchersUnit <= 25) {
      const mShort =
        p.month >= 1 && p.month <= 12
          ? ITALIAN_MONTHS_SHORT[p.month - 1]
          : p.month === 13
            ? '13ª'
            : '14ª';
      return {
        unitEur: vouchersUnit,
        sourceLabel: `Da cedolino ${mShort} ${p.year}`,
        fromPayslip: true,
      };
    }
  }

  return { unitEur: defaultUnitEur, sourceLabel: null, fromPayslip: false };
}


