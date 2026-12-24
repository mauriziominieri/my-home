import {
  ArticleAttachmentType,
  CarDocumentSlotType,
  CarEntryType,
  CarInsurancePolicy,
  CarLogEntry,
  CarProfile,
  ButcherOrderItem,
  FishStoreItem,
  FreezerDivisionBag,
  FreezerDivisionItem,
  GroceryMeatFishState,
  GroceryProduct,
  GroceryProductFormat,
  GroceryProductVariant,
  GroceryVariantFormatPrice,
  HomeArticleRecord,
  HomeDocumentRecord,
  MeatOrderGroup,
  SupermarketId,
} from '../types/home';
import { resolveDocumentDisplayFileName } from './vaultCrypto';

export const SYSTEM_ROOM_CAR = '__macchina__';
export const SYSTEM_ROOM_GROCERY = '__spesa__';
export const SYSTEM_ROOM_GROCERY_META = '__spesa_meta__';
export const SYSTEM_ROOM_GROCERY_PUSH = '__spesa_push__';
export const GROCERY_SHOPPING_LIST_DOC_ID = 'grocery_shopping_list_state';
export const GROCERY_MEAT_FISH_DOC_ID = 'spesa_meat_fish_state';
export const SPESA_PUSH_SUBSCRIPTIONS_DOC_ID = 'spesa_push_subscriptions_state';
export const SPESA_USER_PREFS_DOC_PREFIX = 'spesa_user_prefs_';
export const CAR_PROFILE_ID = 'car_profile_ea218es';
export const CAR_POLICY_ID = 'car_policy_ea218es';

export function isSpesaSystemDocId(docId: string | null | undefined): boolean {
  if (!docId) return false;
  return (
    docId === GROCERY_SHOPPING_LIST_DOC_ID ||
    docId === GROCERY_MEAT_FISH_DOC_ID ||
    docId === SPESA_PUSH_SUBSCRIPTIONS_DOC_ID ||
    docId === 'grocery_seed_v1_done' ||
    docId.startsWith(SPESA_USER_PREFS_DOC_PREFIX)
  );
}

export const DEFAULT_PANDA_PROFILE: CarProfile = {
  id: CAR_PROFILE_ID,
  brand: 'Fiat',
  model: 'Panda 2ª serie - Panda 1.2 Dynamic Mamy',
  plate: 'EA218ES',
  year: '2010',
  fuelType: 'Ibrido (Benzina / GPL)',
  engine: '1.2',
  currentKm: 150000,
  lpgTankLiters: 31.84,
  oilIntervalKm: 15000,
  oilIntervalMonths: 12,
  batteryIntervalMonths: 54,
  insuranceCompany: 'ConTe.it',
  insuranceExpiry: '20/11/2027',
};

export const DEFAULT_CONTE_POLICY_PUBLIC: CarInsurancePolicy = {
  company: 'ConTe.it',
  startDate: '20/11/2026',
  endDate: '20/11/2027',
  totalPremiumEur: 511.32,
  paymentFrequency: 'Annuale',
  insuranceSituation: 'Veicolo gia assicurato in forma Bonus Malus',
  classCu: '11',
  classInternal: '11',
  licenseSuspensions5y: 0,
  duiFines: 0,
  atFaultClaims5y: 0,
  noFaultClaims5y: 0,
  vehicleFullName: 'Fiat Panda 2ª serie - Panda 1.2 Dynamic Mamy',
  registrationDate: '15/02/2010',
  vehicleValueEur: 1904,
  overnightParking: 'Box',
  annualKm: 5000,
  vehicleUsage: 'Tempo libero',
  vehicleModified: 'Sì',
  antiTheft: 'Altri tipi di antifurto',
  coverages: [
    {
      id: 'rca',
      name: 'RCA (Responsabilità Civile Auto)',
      premiumEur: 367.08,
      active: true,
      note: 'Obbligatoria per legge: copre i danni causati a terzi (persone, altri veicoli e cose).',
    },
    {
      id: 'infortuni_conducente',
      name: 'Infortuni al conducente',
      premiumEur: 25.71,
      active: true,
      note: 'Protegge chi guida in caso di incidente con colpa (l’RCA normale non copre il guidatore responsabile).',
    },
    {
      id: 'tutela_legale',
      name: 'Tutela Legale',
      premiumEur: 22.9,
      active: true,
      note: 'Copre spese legali, periti e avvocati in caso di controversie stradali o contestazioni.',
    },
    {
      id: 'assistenza_stradale',
      name: 'Assistenza stradale',
      premiumEur: 35.17,
      active: true,
      note: 'Carro attrezzi e soccorso h24 se l’auto resta ferma per guasto, foratura o incidente.',
    },
    {
      id: 'protezione_satellitare',
      name: 'Protezione Satellitare',
      premiumEur: 60.46,
      active: true,
      note: 'Dispositivo GPS/satellitare per localizzazione, assistenza in emergenza e sconto antifurto.',
    },
  ],
};

export const DEFAULT_CONTE_POLICY_OWNER: CarInsurancePolicy = {
  ...DEFAULT_CONTE_POLICY_PUBLIC,
  subject: {
    role: 'Proprietario Principale, Conducente Principale e Contraente',
    fullName: "Roberta Dell' Angelo",
    gender: 'Femminile',
    birthDate: '28 Dicembre 1993',
    birthPlace: 'NAPOLI',
    taxCode: 'DLLRRT93T68F839V',
    birthCountry: 'ITALIA',
    residence: 'PIAZZALE SANTA CROCE 16, 35123 PADOVA (PD)',
    profession: 'Insegnante del coro',
    maritalStatus: 'Celibe/Nubile',
    childrenCount: 0,
    education: 'Laurea',
  },
};

export function articleToCarInsurance(
  article: HomeArticleRecord | undefined,
  includePrivateFallback: boolean
): CarInsurancePolicy {
  const fallback = includePrivateFallback
    ? DEFAULT_CONTE_POLICY_OWNER
    : DEFAULT_CONTE_POLICY_PUBLIC;
  if (!article?.manualExtractText) return fallback;
  try {
    const parsed = JSON.parse(article.manualExtractText) as Partial<CarInsurancePolicy>;
    return {
      ...fallback,
      ...parsed,
      coverages:
        Array.isArray(parsed.coverages) && parsed.coverages.length > 0
          ? parsed.coverages
          : fallback.coverages,
      subject: includePrivateFallback
        ? parsed.subject
          ? { ...fallback.subject!, ...parsed.subject }
          : fallback.subject
        : undefined,
    };
  } catch {
    return fallback;
  }
}

export function carInsuranceToArticlePayload(
  policy: CarInsurancePolicy
): Omit<HomeArticleRecord, 'id'> {
  const sanitized = JSON.stringify(policy).slice(0, 12_000);
  return {
    name: `Polizza ${policy.company || 'ConTe.it'} · EA218ES`.slice(0, 80),
    brand: (policy.company || 'ConTe.it').slice(0, 60),
    model: (policy.vehicleFullName || 'Fiat Panda 1.2 Dynamic Mamy').slice(0, 80),
    category: 'altro',
    room: SYSTEM_ROOM_CAR,
    familyWarranty: false,
    serialNumber: `CU ${policy.classCu || '11'} / Int ${policy.classInternal || '11'}`.slice(0, 80),
    purchaseDate: (policy.startDate || '').slice(0, 20) || undefined,
    warrantyEnd: (policy.endDate || '').slice(0, 20) || undefined,
    specs: `PREMIO:${policy.totalPremiumEur.toFixed(2)}|FRAZ:${sanitizeToken(policy.paymentFrequency).slice(0, 20)}|VAL:${Math.round(policy.vehicleValueEur)}|KM:${Math.round(policy.annualKm)}`.slice(
      0,
      240
    ),
    notes: `${policy.insuranceSituation || 'Bonus Malus'} · Box ${policy.overnightParking}`.slice(
      0,
      240
    ),
    manualExtractText: sanitized,
  };
}

export function buildCarDocumentRef(slotType: CarDocumentSlotType, plate = 'EA218ES'): string {
  return `AUTO:${plate.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12)}:${slotType}`.slice(
    0,
    80
  );
}

export function parseCarDocumentRef(
  referenceCode?: string
): { plate: string; slotType: CarDocumentSlotType } | null {
  if (!referenceCode) return null;
  const match = referenceCode.match(/^AUTO:([A-Z0-9]+):([a-z0-9_]+)$/i);
  if (!match) return null;
  return {
    plate: match[1].toUpperCase(),
    slotType: match[2] as CarDocumentSlotType,
  };
}

export function buildArticleDocumentRef(
  articleId: string,
  docType: ArticleAttachmentType = 'altro'
): string {
  const cleanId = articleId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
  return `ART:${cleanId}:${docType}`.slice(0, 80);
}

export function parseArticleDocumentRef(
  referenceCode?: string
): { articleId: string; docType: ArticleAttachmentType } | null {
  if (!referenceCode) return null;
  const match = referenceCode.match(/^ART:([a-zA-Z0-9_-]+):([a-z0-9_]+)$/);
  if (!match) return null;
  return {
    articleId: match[1],
    docType: match[2] as ArticleAttachmentType,
  };
}

export function isCarLinkedDocument(
  doc: Pick<
    HomeDocumentRecord,
    'title' | 'category' | 'provider' | 'referenceCode' | 'notes' | 'fileName'
  >,
  plate?: string
): boolean {
  if (parseCarDocumentRef(doc.referenceCode)) return true;
  if (doc.category === 'Auto & Veicoli') return true;
  const hay = [doc.title, doc.provider, doc.fileName, doc.notes, doc.referenceCode]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  const cleanPlate = (plate || 'EA218ES').replace(/[^a-z0-9]/gi, '').toLowerCase();
  if (cleanPlate.length >= 5 && hay.replace(/[^a-z0-9]/g, '').includes(cleanPlate)) {
    return true;
  }
  const hasNonCarHomeIns =
    /\b(?:casa|abitazione|immobile|mutuo|incendio\s*(?:e|&)\s*scoppio|extra\s*family|capofamiglia|vita|cane|animale|infortuni\s*casa)\b/.test(
      hay
    ) && !/\b(?:auto|veicolo|panda|rca|rc\s*auto|conte\.it|admiral|targa)\b/.test(hay);
  if (hasNonCarHomeIns) return false;
  if (doc.category === 'Assicurazioni') {
    return /\b(?:auto|veicolo|panda|rca|rc\s*auto|conte(?:\.it)?|admiral|prima\s+assicuraz|attestato\s+di\s+rischio|certificato\s+(?:di\s+)?assicuraz|carta\s+verde|quietanza|autoveicolo|targa)\b/.test(
      hay
    );
  }
  return /\b(?:libretto\s+(?:di\s+)?circolazione|bollo\s+auto|revisione\s+(?:auto|ministeriale)|bombola\s+gpl|serbatoio\s+gpl|collaudo\s+gpl|tagliando\s+auto|fiat\s+panda|patente\s+(?:di\s+)?guida)\b/.test(
    hay
  );
}

export function getDocumentsForArticle(
  documents: HomeDocumentRecord[],
  articleId: string
): HomeDocumentRecord[] {
  return documents.filter((d) => parseArticleDocumentRef(d.referenceCode)?.articleId === articleId);
}

export function buildResearchDocumentRef(
  researchId: string,
  docType: ArticleAttachmentType = 'altro'
): string {
  const cleanId = researchId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
  return `RES:${cleanId}:${docType}`.slice(0, 80);
}

export function parseResearchDocumentRef(
  referenceCode?: string
): { researchId: string; docType: ArticleAttachmentType } | null {
  if (!referenceCode) return null;
  const match = referenceCode.match(/^RES:([a-zA-Z0-9_-]+):([a-z0-9_]+)$/);
  if (!match) return null;
  return {
    researchId: match[1],
    docType: match[2] as ArticleAttachmentType,
  };
}

export function resolveProductAttachmentSortTitle(
  doc: HomeDocumentRecord,
  productTitle?: string
): string {
  const rawTitle = (doc.title || '').trim();
  const prodLow = (productTitle || '').trim().toLowerCase();
  if (rawTitle && prodLow) {
    const sepIdx = rawTitle.lastIndexOf(' · ');
    if (sepIdx > 0) {
      const left = rawTitle.slice(0, sepIdx).trim();
      const right = rawTitle.slice(sepIdx + 3).trim();
      if (right && prodLow.startsWith(right.toLowerCase())) {
        return left;
      }
      if (left && prodLow.startsWith(left.toLowerCase())) {
        return resolveDocumentDisplayFileName(doc.fileName, right || rawTitle, rawTitle);
      }
    }
  }
  return resolveDocumentDisplayFileName(rawTitle, doc.fileName, 'Allegato');
}

export function getDocumentsForResearch(
  documents: HomeDocumentRecord[],
  researchId: string,
  productTitle?: string
): HomeDocumentRecord[] {
  return documents
    .filter((d) => parseResearchDocumentRef(d.referenceCode)?.researchId === researchId)
    .sort((a, b) => {
      const pinDiff = Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
      if (pinDiff !== 0) return pinDiff;
      const titleA = resolveProductAttachmentSortTitle(a, productTitle);
      const titleB = resolveProductAttachmentSortTitle(b, productTitle);
      const titleCmp = titleA.localeCompare(titleB, 'it', {
        sensitivity: 'base',
        numeric: true,
      });
      if (titleCmp !== 0) return titleCmp;
      return (a.fileName || a.id).localeCompare(b.fileName || b.id, 'it', {
        sensitivity: 'base',
        numeric: true,
      });
    });
}

function sanitizeToken(val: string | undefined): string {
  return (val || '').replace(/[|\r\n]/g, ' ').trim();
}

function parseKvString(raw?: string): Record<string, string> {
  const map: Record<string, string> = {};
  if (!raw) return map;
  for (const part of raw.split('|')) {
    const idx = part.indexOf(':');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) map[key] = val;
  }
  return map;
}

interface CarProfileExtraJson {
  v?: number;
  lpgTankLiters?: number;
  petrolTankLiters?: number;
  lpgSystemBrand?: string;
  lpgTankExpiry?: string;
  euroClass?: string;
  oilSpec?: string;
  oilCapacityLiters?: number;
  lastOilChangeDate?: string;
  lastOilChangeKm?: number;
  oilIntervalKm?: number;
  oilIntervalMonths?: number;
  batterySpec?: string;
  batteryInstalledDate?: string;
  batteryIntervalMonths?: number;
  batteryCapacityPct?: number;
  batteryCapacityDate?: string;
  timingBeltDate?: string;
  timingBeltKm?: number;
  sparkPlugsDate?: string;
  sparkPlugsKm?: number;
  brakeFluidDate?: string;
  coolantDate?: string;
  tirePressure?: string;
  paintCode?: string;
  radioCode?: string;
  spareKeyNote?: string;
}

function parseCarExtraJson(raw?: string): CarProfileExtraJson | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as CarProfileExtraJson) : null;
  } catch {
    return null;
  }
}

function optNum(val: unknown): number | undefined {
  if (typeof val !== 'number' || !Number.isFinite(val) || val < 0) return undefined;
  return Math.round(val * 100) / 100;
}

function optStr(val: unknown): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  return trimmed ? trimmed : undefined;
}

export function articleToCarProfile(article?: HomeArticleRecord): CarProfile {
  if (!article) return DEFAULT_PANDA_PROFILE;
  const kv = parseKvString(article.specs);
  const kmNum = kv.KM ? Number(kv.KM) : undefined;
  const extra = parseCarExtraJson(article.manualExtractText);
  const isV2 = extra?.v === 2;

  const rawFuel = kv.FUEL || undefined;
  const resolvedFuel = isV2
    ? rawFuel || DEFAULT_PANDA_PROFILE.fuelType
    : !rawFuel || rawFuel.toLowerCase() === 'benzina'
      ? DEFAULT_PANDA_PROFILE.fuelType
      : rawFuel;

  const resolvedKm =
    kmNum !== undefined && Number.isFinite(kmNum) && (isV2 || kmNum > 0)
      ? kmNum
      : DEFAULT_PANDA_PROFILE.currentKm;

  return {
    id: article.id,
    brand: article.brand || 'Fiat',
    model: article.model || 'Panda',
    plate: (kv.PLT || article.serialNumber || 'EA218ES').toUpperCase(),
    year: kv.YR || undefined,
    fuelType: resolvedFuel,
    engine: kv.ENG || undefined,
    vin: kv.VIN || undefined,
    tireSize: kv.TIRE || undefined,
    currentKm: resolvedKm,
    insuranceCompany: kv.ASS || undefined,
    insuranceExpiry: article.purchaseDate || undefined,
    bolloExpiry: kv.BOL || undefined,
    revisioneExpiry: article.warrantyEnd || undefined,
    notes: article.notes || undefined,
    lpgTankLiters: optNum(extra?.lpgTankLiters) ?? (isV2 ? undefined : DEFAULT_PANDA_PROFILE.lpgTankLiters),
    petrolTankLiters: optNum(extra?.petrolTankLiters),
    lpgSystemBrand: optStr(extra?.lpgSystemBrand),
    lpgTankExpiry: optStr(extra?.lpgTankExpiry),
    euroClass: optStr(extra?.euroClass),
    oilSpec: optStr(extra?.oilSpec),
    oilCapacityLiters: optNum(extra?.oilCapacityLiters),
    lastOilChangeDate: optStr(extra?.lastOilChangeDate),
    lastOilChangeKm: optNum(extra?.lastOilChangeKm),
    oilIntervalKm: optNum(extra?.oilIntervalKm) ?? DEFAULT_PANDA_PROFILE.oilIntervalKm,
    oilIntervalMonths: optNum(extra?.oilIntervalMonths) ?? DEFAULT_PANDA_PROFILE.oilIntervalMonths,
    batterySpec: optStr(extra?.batterySpec),
    batteryInstalledDate: optStr(extra?.batteryInstalledDate),
    batteryIntervalMonths:
      optNum(extra?.batteryIntervalMonths) ?? DEFAULT_PANDA_PROFILE.batteryIntervalMonths,
    batteryCapacityPct:
      optNum(extra?.batteryCapacityPct) !== undefined
        ? Math.min(100, optNum(extra?.batteryCapacityPct)!)
        : undefined,
    batteryCapacityDate: optStr(extra?.batteryCapacityDate),
    timingBeltDate: optStr(extra?.timingBeltDate),
    timingBeltKm: optNum(extra?.timingBeltKm),
    sparkPlugsDate: optStr(extra?.sparkPlugsDate),
    sparkPlugsKm: optNum(extra?.sparkPlugsKm),
    brakeFluidDate: optStr(extra?.brakeFluidDate),
    coolantDate: optStr(extra?.coolantDate),
    tirePressure: optStr(extra?.tirePressure),
    paintCode: optStr(extra?.paintCode),
    radioCode: optStr(extra?.radioCode),
    spareKeyNote: optStr(extra?.spareKeyNote),
  };
}

export function carProfileToArticlePayload(
  profile: Omit<CarProfile, 'id'>
): Omit<HomeArticleRecord, 'id'> {
  const parts: string[] = [];
  const plate = sanitizeToken(profile.plate).toUpperCase() || 'EA218ES';
  parts.push(`PLT:${plate.slice(0, 16)}`);
  if (profile.year) parts.push(`YR:${sanitizeToken(profile.year).slice(0, 12)}`);
  if (profile.fuelType) parts.push(`FUEL:${sanitizeToken(profile.fuelType).slice(0, 28)}`);
  if (profile.engine) parts.push(`ENG:${sanitizeToken(profile.engine).slice(0, 28)}`);
  if (profile.tireSize) parts.push(`TIRE:${sanitizeToken(profile.tireSize).slice(0, 24)}`);
  if (typeof profile.currentKm === 'number' && Number.isFinite(profile.currentKm)) {
    parts.push(`KM:${Math.round(profile.currentKm)}`);
  }
  if (profile.bolloExpiry) parts.push(`BOL:${sanitizeToken(profile.bolloExpiry).slice(0, 16)}`);
  if (profile.insuranceCompany) {
    parts.push(`ASS:${sanitizeToken(profile.insuranceCompany).slice(0, 32)}`);
  }
  if (profile.vin) parts.push(`VIN:${sanitizeToken(profile.vin).slice(0, 24)}`);

  const extra: CarProfileExtraJson = {
    v: 2,
    ...(optNum(profile.lpgTankLiters) !== undefined
      ? { lpgTankLiters: optNum(profile.lpgTankLiters) }
      : {}),
    ...(optNum(profile.petrolTankLiters) !== undefined
      ? { petrolTankLiters: optNum(profile.petrolTankLiters) }
      : {}),
    ...(optStr(profile.lpgSystemBrand) ? { lpgSystemBrand: optStr(profile.lpgSystemBrand) } : {}),
    ...(optStr(profile.lpgTankExpiry) ? { lpgTankExpiry: optStr(profile.lpgTankExpiry) } : {}),
    ...(optStr(profile.euroClass) ? { euroClass: optStr(profile.euroClass) } : {}),
    ...(optStr(profile.oilSpec) ? { oilSpec: optStr(profile.oilSpec) } : {}),
    ...(optNum(profile.oilCapacityLiters) !== undefined
      ? { oilCapacityLiters: optNum(profile.oilCapacityLiters) }
      : {}),
    ...(optStr(profile.lastOilChangeDate)
      ? { lastOilChangeDate: optStr(profile.lastOilChangeDate) }
      : {}),
    ...(optNum(profile.lastOilChangeKm) !== undefined
      ? { lastOilChangeKm: optNum(profile.lastOilChangeKm) }
      : {}),
    ...(optNum(profile.oilIntervalKm) !== undefined
      ? { oilIntervalKm: optNum(profile.oilIntervalKm) }
      : {}),
    ...(optNum(profile.oilIntervalMonths) !== undefined
      ? { oilIntervalMonths: optNum(profile.oilIntervalMonths) }
      : {}),
    ...(optStr(profile.batterySpec) ? { batterySpec: optStr(profile.batterySpec) } : {}),
    ...(optStr(profile.batteryInstalledDate)
      ? { batteryInstalledDate: optStr(profile.batteryInstalledDate) }
      : {}),
    ...(optNum(profile.batteryIntervalMonths) !== undefined
      ? { batteryIntervalMonths: optNum(profile.batteryIntervalMonths) }
      : {}),
    ...(optNum(profile.batteryCapacityPct) !== undefined
      ? { batteryCapacityPct: Math.min(100, optNum(profile.batteryCapacityPct)!) }
      : {}),
    ...(optStr(profile.batteryCapacityDate)
      ? { batteryCapacityDate: optStr(profile.batteryCapacityDate) }
      : {}),
    ...(optStr(profile.timingBeltDate) ? { timingBeltDate: optStr(profile.timingBeltDate) } : {}),
    ...(optNum(profile.timingBeltKm) !== undefined
      ? { timingBeltKm: optNum(profile.timingBeltKm) }
      : {}),
    ...(optStr(profile.sparkPlugsDate) ? { sparkPlugsDate: optStr(profile.sparkPlugsDate) } : {}),
    ...(optNum(profile.sparkPlugsKm) !== undefined
      ? { sparkPlugsKm: optNum(profile.sparkPlugsKm) }
      : {}),
    ...(optStr(profile.brakeFluidDate) ? { brakeFluidDate: optStr(profile.brakeFluidDate) } : {}),
    ...(optStr(profile.coolantDate) ? { coolantDate: optStr(profile.coolantDate) } : {}),
    ...(optStr(profile.tirePressure) ? { tirePressure: optStr(profile.tirePressure) } : {}),
    ...(optStr(profile.paintCode) ? { paintCode: optStr(profile.paintCode) } : {}),
    ...(optStr(profile.radioCode) ? { radioCode: optStr(profile.radioCode) } : {}),
    ...(optStr(profile.spareKeyNote) ? { spareKeyNote: optStr(profile.spareKeyNote) } : {}),
  };

  return {
    name: `${profile.brand || 'Fiat'} ${profile.model || 'Panda'}`.slice(0, 80),
    brand: (profile.brand || 'Fiat').slice(0, 60),
    model: (profile.model || 'Panda').slice(0, 80),
    category: 'altro',
    room: SYSTEM_ROOM_CAR,
    familyWarranty: false,
    serialNumber: plate.slice(0, 80),
    purchaseDate: profile.insuranceExpiry ? profile.insuranceExpiry.slice(0, 20) : undefined,
    warrantyEnd: profile.revisioneExpiry ? profile.revisioneExpiry.slice(0, 20) : undefined,
    specs: parts.join('|').slice(0, 240),
    notes: profile.notes ? profile.notes.slice(0, 240) : undefined,
    manualExtractText: JSON.stringify(extra).slice(0, 12_000),
  };
}

export function articleToCarLog(article: HomeArticleRecord): CarLogEntry {
  const kv = parseKvString(article.specs);
  const kmNum = kv.KM ? Number(kv.KM) : undefined;
  const costNum = kv.COST ? Number(kv.COST) : undefined;
  return {
    id: article.id,
    entryType: (article.brand as CarEntryType) || 'manutenzione',
    title: article.name,
    date: article.purchaseDate || '',
    dueDate: article.warrantyEnd || undefined,
    km: kmNum !== undefined && Number.isFinite(kmNum) ? kmNum : undefined,
    costEur: costNum !== undefined && Number.isFinite(costNum) ? costNum : undefined,
    workshop: article.serialNumber || undefined,
    notes: article.notes || undefined,
  };
}

export function carLogToArticlePayload(
  entry: Omit<CarLogEntry, 'id'>
): Omit<HomeArticleRecord, 'id'> {
  const parts: string[] = [];
  if (typeof entry.km === 'number' && Number.isFinite(entry.km)) {
    parts.push(`KM:${Math.round(entry.km)}`);
  }
  if (typeof entry.costEur === 'number' && Number.isFinite(entry.costEur)) {
    parts.push(`COST:${Math.round(entry.costEur * 100) / 100}`);
  }
  return {
    name: entry.title.trim().slice(0, 80),
    brand: entry.entryType.slice(0, 60),
    model: 'EA218ES',
    category: 'altro',
    room: SYSTEM_ROOM_CAR,
    familyWarranty: false,
    purchaseDate: entry.date ? entry.date.trim().slice(0, 20) : undefined,
    warrantyEnd: entry.dueDate ? entry.dueDate.trim().slice(0, 20) : undefined,
    serialNumber: entry.workshop ? entry.workshop.trim().slice(0, 80) : undefined,
    specs: parts.length > 0 ? parts.join('|').slice(0, 240) : undefined,
    notes: entry.notes ? entry.notes.trim().slice(0, 240) : undefined,
  };
}

function parsePriceVal(raw: string | undefined): number | null {
  if (!raw || raw === '-' || raw === 'null') return null;
  const n = Number(raw.replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
}

function sanitizeGroceryPhotoDataUrl(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('data:image/')) return undefined;
  return trimmed.slice(0, 12_000);
}

export const GROCERY_CATEGORIES = [
  'Frutta & Verdura',
  'Frutta secca',
  'Frigo',
  'Colazione',
  'Dispensa',
  'Dolci',
  'Surgelati',
  'Casa & Altro',
] as const;

const LEGACY_DRIED_FRUIT_EXCLUDED_RE =
  /\b(?:noce\s+moscata|pesc\w*\s+noc\w*|latte|crem[ae]|burro|cioccolat\w*|biscott\w*|gelat\w*|pesto|olio|sals[ae]|torta|torte|farina\s+di|mortadell\w*)\b/;

const LEGACY_DRIED_FRUIT_HINT_RE =
  /\b(?:frutta\s+secca|mandorl[ae]|noc[ei]|nocciol[ae]|pistacch\w*|anacard[io]|pinol[io]|arachid[ie]|nocciolin[ae]|pecan|macadamia|uvetta|uva\s+passa|prugne\s+secche|albicocche\s+secche|fichi\s+secchi|datter[io]|bacche\s+di\s+goji|goji|semi\s+di\s+(?:zucca|girasole|chia|lino|sesamo))\b/;

const LEGACY_FROZEN_HINT_RE =
  /\b(?:surgelat\w*|congelat\w*|freezer|spinac\w*|fagiolin\w*|edamame|ghiacciol\w*|bastoncini|sofficin\w*|minestrone|patatine\s+surgelate|pizza\s+surgelata|gelat[oi]|sorbett\w*|ghiaccio|platessa|merluzzo|misto\s+scoglio)\b/;

const LEGACY_BAKING_SWEETS_HINT_RE =
  /\b(?:lievit\w*|zucchero\s+a\s+velo|cacao\w*|amido\w*|maizena|fecola|frumina|vanigli\w*|vanillina|gocce\s+di\s+cioccolato|farina\s+di\s+cocco|pan\s+di\s+spagna|colla\s+di\s+pesce|agar|cioccolat\w*|torta|torte|dolc[ei]|muffin|cupcake|krapfen|bombolon\w*|panettone|pandoro|colomba|torron\w*|panfort\w*|cannol\w*|sfogliatell\w*|bigne|profiterol\w*|tiramisu|panna\s+cotta|budin\w*|mousse|caramell\w*|gomme\s+da\s+masticare|chewing\s*gum|pavesin\w*|savoiard\w*)\b/;

const LEGACY_BREAKFAST_DRINK_HINT_RE =
  /\b(?:latte|succo|succhi|spremut\w*|the|te|caffe|orzo|camomilla|tisana|matcha)\b/;

const LEGACY_MILK_NOT_CHEESE_RE =
  /\b(?:fiordilatte|fior\s+di\s+latte|cioccolato\s+al\s+latte|fiocchi\s+di\s+latte|fetta\s+al\s+latte|latte\s+detergente)\b/;

export function getGroceryCategoryRank(category?: string | null): number {
  const norm = normalizeGroceryCategory(category);
  const idx = (GROCERY_CATEGORIES as ReadonlyArray<string>).indexOf(norm);
  return idx >= 0 ? idx : GROCERY_CATEGORIES.length - 1;
}

export function compareGroceryCategories(
  a?: string | null,
  b?: string | null,
  dir: 'asc' | 'desc' = 'asc'
): number {
  const catA = normalizeGroceryCategory(a);
  const catB = normalizeGroceryCategory(b);
  const rankA = getGroceryCategoryRank(catA);
  const rankB = getGroceryCategoryRank(catB);
  if (rankA !== rankB) {
    return dir === 'desc' ? rankB - rankA : rankA - rankB;
  }
  const cmp = catA.localeCompare(catB, 'it', { sensitivity: 'base' });
  return dir === 'desc' ? -cmp : cmp;
}

export function normalizeGroceryCategory(
  raw?: string | null,
  itemName?: string | null
): string {
  const cleaned = (raw || '').trim();
  const foldedName = foldItalianForUnit(itemName);
  const foldedRaw = foldItalianForUnit(cleaned);
  const combined = [foldedRaw, foldedName].filter(Boolean).join(' ');

  if (!cleaned) {
    if (foldedName) {
      if (LEGACY_FROZEN_HINT_RE.test(foldedName)) return 'Surgelati';
      if (LEGACY_BAKING_SWEETS_HINT_RE.test(foldedName)) return 'Dolci';
      if (
        LEGACY_DRIED_FRUIT_HINT_RE.test(foldedName) &&
        !LEGACY_DRIED_FRUIT_EXCLUDED_RE.test(foldedName)
      ) {
        return 'Frutta secca';
      }
    }
    return 'Dispensa';
  }
  const low = cleaned.toLowerCase();

  if (
    low === 'frutta secca' ||
    low === 'frutta secca & semi' ||
    low === 'frutta secca e semi' ||
    low === 'noci' ||
    low === 'mandorle' ||
    low === 'nocciole' ||
    low === 'pistacchi'
  ) {
    return 'Frutta secca';
  }

  if (low === 'frutta & verdura' || low === 'frutta e verdura' || low === 'frutta' || low === 'verdura' || low === 'ortaggi' || low === 'erbe' || low === 'erbe aromatiche' || low === 'insalata' || low === 'funghi') {
    if (
      foldedName &&
      LEGACY_DRIED_FRUIT_HINT_RE.test(foldedName) &&
      !LEGACY_DRIED_FRUIT_EXCLUDED_RE.test(foldedName)
    ) {
      return 'Frutta secca';
    }
    if (
      foldedName &&
      /\b(?:spinac\w*|fagiolin\w*)\b/.test(foldedName) &&
      !/\bfresch\w*\b/.test(foldedName)
    ) {
      return 'Surgelati';
    }
    return 'Frutta & Verdura';
  }

  if (
    low === 'frigo' ||
    low === 'carne & pesce' ||
    low === 'carne' ||
    low === 'pesce' ||
    low === 'salumi' ||
    low === 'affettati' ||
    low === 'formaggi' ||
    low === 'gastronomia' ||
    low === 'yogurt' ||
    low === 'yougurt'
  ) {
    return 'Frigo';
  }

  if (
    low === 'colazione' ||
    low === 'biscotti' ||
    low === 'bisotti' ||
    low === 'fette biscottate' ||
    low === 'marmellate' ||
    low === 'marmellata' ||
    low === 'cereali' ||
    low === 'merendine' ||
    low === 'caffe' ||
    low === 'caffè' ||
    low === 'te' ||
    low === 'tè'
  ) {
    return 'Colazione';
  }

  if (low === 'pomodoro' || low === 'pomodori') {
    if (
      foldedName &&
      /\b(?:fresch\w*|ciliegin\w*|datterin\w*|ramat\w*|san\s+marzano|pachino|insalatar\w*|cuore\s+di\s+bue|grappol\w*)\b/.test(
        foldedName
      ) &&
      !/\b(?:passat\w*|polp\w*|pelat\w*|concentrat\w*|sals\w*|sug[oi]|barattol\w*|bottigli\w*|lattin\w*|tubett\w*|secc\w*)\b/.test(
        foldedName
      )
    ) {
      return 'Frutta & Verdura';
    }
    return 'Dispensa';
  }

  if (
    low === 'dispensa' ||
    low === 'condimenti & dispensa' ||
    low === 'condimenti' ||
    low === 'pasta, riso & pane' ||
    low === 'pasta' ||
    low === 'riso' ||
    low === 'legumi' ||
    low === 'pane' ||
    low === 'panetteria' ||
    low === 'sughi' ||
    low === 'conserve' ||
    low === 'scatolame' ||
    low === 'uova' ||
    low === 'olio' ||
    low === 'spezie' ||
    low === 'snack' ||
    low === 'snack salati'
  ) {
    if (
      foldedName &&
      /\b(?:amido\s+di\s+mais|maizena|fecola|frumina|lievit\w*|zucchero\s+a\s+velo|cacao\w*|vanillin\w*)\b/.test(
        foldedName
      )
    ) {
      return 'Dolci';
    }
    if (
      foldedName &&
      LEGACY_DRIED_FRUIT_HINT_RE.test(foldedName) &&
      !LEGACY_DRIED_FRUIT_EXCLUDED_RE.test(foldedName)
    ) {
      return 'Frutta secca';
    }
    return 'Dispensa';
  }

  if (low === 'dolci' || low === 'pasticceria' || low === 'cioccolato' || low === 'caramelle') {
    return 'Dolci';
  }

  if (low === 'surgelati' || low === 'gelati') {
    return 'Surgelati';
  }

  if (
    low === 'casa & altro' ||
    low === 'casa' ||
    low === 'altro' ||
    low === 'pulizia' ||
    low === 'igiene' ||
    low === 'cura casa' ||
    low === 'cura persona' ||
    low === 'animali' ||
    low === 'non food' ||
    low === 'non alimentare' ||
    low === 'ferramenta' ||
    low === 'cancelleria'
  ) {
    return 'Casa & Altro';
  }

  // Legacy combined categories migrated cleanly into the 7 canonical categories
  if (low === 'frigo & surgelati' || low === 'latticini & uova' || low === 'latticini') {
    if (foldedName) {
      if (/\buov[oa]\b|\btuorl[oi]\b/.test(foldedName)) return 'Dispensa';
      if (/\blatte\b/.test(foldedName) && !LEGACY_MILK_NOT_CHEESE_RE.test(foldedName)) {
        return 'Colazione';
      }
      if (LEGACY_FROZEN_HINT_RE.test(foldedName)) return 'Surgelati';
    }
    return 'Frigo';
  }

  if (low === 'colazione & dolci') {
    if (
      foldedName &&
      LEGACY_BAKING_SWEETS_HINT_RE.test(foldedName) &&
      !/\b(?:biscott\w*|gocciole|abbracci|oro\s+saiwa|tarallucc|macine|pan\s+di\s+stelle|fette\s+biscottate|marmellat\w*|confettur\w*)\b/.test(
        foldedName
      )
    ) {
      return 'Dolci';
    }
    return 'Colazione';
  }

  if (low === 'bevande' || low === 'bevande & acqua') {
    if (
      foldedName &&
      LEGACY_BREAKFAST_DRINK_HINT_RE.test(foldedName) &&
      !/\b(?:birr\w*|vin[oi]|aperitiv\w*|liquor\w*|spritz|acqua)\b/.test(foldedName)
    ) {
      return 'Colazione';
    }
    return 'Dispensa';
  }

  // Fallback for any other unknown legacy category string: map strictly to one of the 7 canonical categories
  if (LEGACY_FROZEN_HINT_RE.test(combined)) return 'Surgelati';
  if (LEGACY_BAKING_SWEETS_HINT_RE.test(combined)) return 'Dolci';
  if (/\b(?:biscott\w*|bisott\w*|fette\s+biscottat\w*|marmellat\w*|cereal\w*|latte|caffe|the|succo|cornett\w*|brioch\w*|merendin\w*)\b/.test(combined)) {
    return 'Colazione';
  }
  if (/\b(?:salum\w*|you?gurt|formagg\w*|latticin\w*|affettat\w*|carne|pesce|pollo|prosciutt\w*|mozzarell\w*|ricott\w*|burro|panna)\b/.test(combined)) {
    return 'Frigo';
  }
  if (
    LEGACY_DRIED_FRUIT_HINT_RE.test(combined) &&
    !LEGACY_DRIED_FRUIT_EXCLUDED_RE.test(combined)
  ) {
    return 'Frutta secca';
  }
  if (/\b(?:frutt\w*|verdur\w*|ortagg\w*|erbe|basilic\w*|rosmarin\w*|mele|pere|banan\w*|insalat\w*|carot\w*|cipoll\w*|patat\w*|zucchin\w*|limon\w*|aranc\w*)\b/.test(combined)) {
    return 'Frutta & Verdura';
  }
  if (/\b(?:casa|detersiv\w*|sapon\w*|shampo\w*|igien\w*|puliz\w*|carta|spugn\w*|sacchett\w*|pila|pile|lampadin\w*|animal\w*)\b/.test(combined)) {
    return 'Casa & Altro';
  }

  return 'Dispensa';
}

export function isNonFoodGroceryItem(
  item:
    | Pick<GroceryProduct, 'nonFood' | 'category'>
    | Pick<QuickGroceryItem, 'nonFood' | 'category'>
): boolean {
  if (item.nonFood) return true;
  return normalizeGroceryCategory(item.category) === 'Casa & Altro';
}

export const MEAL_VOUCHER_VALUE_EUR = 7;
export const MEAL_VOUCHER_MAX_COUNT = 8;

export function isDefaultKgUnit(unit?: string | null): boolean {
  if (!unit) return true;
  const normalized = unit.trim().toLowerCase().replace(/\s+/g, ' ');
  return (
    !normalized ||
    normalized === '1 kg' ||
    normalized === '1kg' ||
    normalized === 'kg' ||
    normalized === 'al kg' ||
    normalized === '/kg' ||
    normalized === '1,0 kg' ||
    normalized === '1.0 kg'
  );
}

export function isLiquidUnit(unit?: string | null): boolean {
  if (!unit) return false;
  const normalized = unit.trim().toLowerCase().replace(/\s+/g, ' ');
  return (
    normalized === '1 l' ||
    normalized === '1l' ||
    normalized === 'l' ||
    normalized === 'al l' ||
    normalized === 'al litro' ||
    normalized === '/l' ||
    normalized === '1,0 l' ||
    normalized === '1.0 l' ||
    normalized === '1 lt' ||
    normalized === 'lt' ||
    normalized === 'al lt' ||
    normalized === '/lt' ||
    normalized === '1,0 lt' ||
    normalized === '1.0 lt' ||
    normalized === '1 litro' ||
    normalized === 'litro'
  );
}

export function isDefaultMeasureUnit(unit?: string | null): boolean {
  return isDefaultKgUnit(unit) || isLiquidUnit(unit);
}

export function isPieceUnit(unit?: string | null): boolean {
  if (!unit) return false;
  const normalized = unit.trim().toLowerCase().replace(/\s+/g, ' ');
  return (
    normalized === 'al pezzo' ||
    normalized === '1 pz' ||
    normalized === '1pz' ||
    normalized === 'pz' ||
    normalized === 'al pz' ||
    normalized === '/pz' ||
    normalized === 'pezzo' ||
    normalized === '1 pezzo' ||
    normalized === 'pezzi'
  );
}

function foldItalianForUnit(raw?: string | null): string {
  if (!raw) return '';
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const SOLID_DAIRY_OR_SWEET_WITH_LATTE_RE =
  /\b(?:fiocchi|fior|fiordilatte|fett[ae]|pane|panin[oi]|panbauletto|brioche\w*|biscott[oi]\w*|cioccolat[oi]\w*|tavolett[ae]|crem[ae]|gelat[oi]|merendin[ae]|caramell[ae]|budin[oi]|torta|tortine)\s+(?:di|al)\s+latte\b|fiordilatte|\blatte\s+(?:condensat\w*|in\s+polvere)\b/;

const PRESERVED_IN_OIL_RE =
  /\b(?:sott\s*olio|sottolio|all\s*olio|al\s*olio|tonno|sgombro|salmone|acciughe|sardine|olive|patatine|carciofin\w*|pomodori\s+secchi|funghetti)\b/;

const LIQUID_DRINK_RE =
  /\b(?:latte(?:\s+(?:intero|scremat\w*|parz\w*|fresco|uht|alta\s+digeribil\w*|senza\s+lattosio|di\s+soia|d\s*avena|di\s+avena|di\s+mandorla|di\s+riso|di\s+cocco|vegetale|fermentato))?|bevanda(?:\s+vegetale)?|succo|succhi|spremut\w*|frullat\w*|centrifugat\w*|estratt[io]\s+(?:di|frutta|verdura)|nettare|acqua(?:\s+(?:naturale|frizzante|tonica|micellare|distillata|demineralizzata|ossigenata))?|the\s+freddo|te\s+freddo|estathe|birr\w*|vin[oi]|prosecco|spumante|franciacorta|lambrusco|barolo|chianti|champagne|cola|coca(?:\s*cola)?|pepsi|aranciata|fanta|sprite|gassosa|tonica|limonata|chinotto|cedrata|ginger|bibit\w*|aperitiv\w*|spritz|analcolico|crodino|sanbitter|energy\s*drink|gatorade|powerade|kombucha|sidro|sake|limoncello|grappa|amaro|liquor\w*|cognac|brandy|vermouth|gin|rum|vodka|whisky|kefir|actimel|yakult|aceto(?:\s+balsamico)?)\b/;

export function isLiquidGroceryProduct(
  name?: string | null,
  category?: string | null
): boolean {
  const rawCat = (category || '').trim().toLowerCase();
  if (rawCat === 'bevande' || rawCat === 'bevande & acqua') {
    return true;
  }
  const t = foldItalianForUnit(name);
  if (!t) return false;
  if (SOLID_DAIRY_OR_SWEET_WITH_LATTE_RE.test(t)) {
    return false;
  }
  if (LIQUID_DRINK_RE.test(t)) {
    return true;
  }
  if (/\bolio\b/.test(t) && !PRESERVED_IN_OIL_RE.test(t)) {
    return true;
  }
  return false;
}

export function isItemLiquid(
  item: Pick<GroceryProduct, 'name' | 'category' | 'unit'>
): boolean {
  if (isPieceUnit(item.unit)) return false;
  if (isLiquidUnit(item.unit)) return true;
  if (isDefaultKgUnit(item.unit)) {
    return isLiquidGroceryProduct(item.name, item.category);
  }
  return false;
}

export function formatCustomUnit(unit?: string | null): string | null {
  if (isDefaultKgUnit(unit)) return null;
  if (isLiquidUnit(unit)) return 'al L';
  if (isPieceUnit(unit)) return 'al pezzo';
  return unit ? unit.trim() : null;
}

export function sanitizePackKg(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const num =
    typeof raw === 'number'
      ? raw
      : typeof raw === 'string'
        ? Number.parseFloat(raw.trim().replace(',', '.'))
        : Number.NaN;
  if (!Number.isFinite(num) || num <= 0 || num > 99) return null;
  const rounded = Math.round(num * 1000) / 1000;
  return rounded > 0 ? rounded : null;
}

export function sanitizePackSize(raw?: string | null): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const cleaned = raw
    .replace(/[|;:]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 32);
  return cleaned || undefined;
}

export function parseSmartMeasureToBaseUnit(raw: string): number | null {
  const normalized = raw.trim().toLowerCase().replace(',', '.');
  if (!normalized) return null;

  const match = normalized.match(
    /^([0-9]+(?:\.[0-9]*)?|\.[0-9]+)\s*(kg|chil[io]|lt|litr[io]?|l|ml|millilitr[io]?|cl|gr|gramm[io]?|g)?$/i
  );
  if (!match) return null;

  const val = Number.parseFloat(match[1]);
  if (!Number.isFinite(val) || val <= 0) return null;

  const unitSuffix = (match[2] || '').toLowerCase();
  let base = val;
  if (
    unitSuffix === 'ml' ||
    unitSuffix.startsWith('millilitr') ||
    unitSuffix === 'g' ||
    unitSuffix === 'gr' ||
    unitSuffix.startsWith('gramm')
  ) {
    base = val / 1000;
  } else if (unitSuffix === 'cl') {
    base = val / 100;
  } else if (!unitSuffix && val >= 20) {
    base = val / 1000;
  }

  return sanitizePackKg(base);
}

export function isPureVariantFormatLabel(rawLabel: string): boolean {
  const clean = rawLabel
    .trim()
    .toLowerCase()
    .replace(
      /^(?:da|formato|conf\.?|confezione|vaschetta|bottiglia|lattina|pacchetto|pacco)\s+/i,
      ''
    )
    .trim();
  if (!clean || !/[a-z]/.test(clean)) return false;
  return parseSmartMeasureToBaseUnit(clean) !== null;
}

export function parseVariantFormatPackKg(rawLabel: string): number | null {
  const clean = rawLabel.trim().toLowerCase();
  if (!clean) return null;
  const trailingMatch = clean.match(
    /(?:^|[\s·\-/(]+)(?:da\s+|formato\s+|conf\.?\s+|confezione\s+)?([0-9]+(?:[.,][0-9]+)?\s*(?:kg|chil[io]|lt|litr[io]?|l|ml|millilitr[io]?|cl|gr|gramm[io]?|g))\)?\s*$/i
  );
  if (!trailingMatch) return null;
  return parseSmartMeasureToBaseUnit(trailingMatch[1]);
}

export interface ResolvedVariantFormat {
  formattedLabel: string;
  packKg: number | null;
  isPureFormat: boolean;
}

export function resolveVariantFormatFromLabel(
  rawLabel: string,
  opts: {
    allowFormatInference: boolean;
    isLiquid: boolean;
    allowBareSmallKg: boolean;
  }
): ResolvedVariantFormat {
  const clean = rawLabel.replace(/\s+/g, ' ').trim().slice(0, 40);
  if (clean === '?') {
    return {
      formattedLabel: '?',
      packKg: null,
      isPureFormat: false,
    };
  }
  const capitalize = (text: string) =>
    text ? text.charAt(0).toUpperCase() + text.slice(1) : '';
  if (!clean || !opts.allowFormatInference) {
    return {
      formattedLabel: capitalize(clean),
      packKg: null,
      isPureFormat: false,
    };
  }

  const compactUnits = (text: string) =>
    text
      .replace(/(\d)\s+(kg|chil[io]|ml|millilitr[io]?|cl|gr|gramm[io]?|g)\b/gi, (_, d, u) => {
        const low = u.toLowerCase();
        if (low === 'gr' || low.startsWith('gramm') || low === 'g') return `${d}g`;
        if (low === 'kg' || low.startsWith('chil')) return `${d}kg`;
        if (low === 'ml' || low.startsWith('millilitr')) return `${d}ml`;
        return `${d}${low}`;
      })
      .replace(/(\d)\s*(lt|litr[io]?|l)\b/gi, '$1L');

  const explicitPackKg = parseVariantFormatPackKg(clean);
  if (explicitPackKg !== null) {
    return {
      formattedLabel: capitalize(compactUnits(clean)),
      packKg: explicitPackKg,
      isPureFormat: isPureVariantFormatLabel(clean),
    };
  }

  const bareMatch = clean.match(
    /^((?:.*\s+)?(?:da\s+|formato\s+|conf\.?\s+|confezione\s+)?)([0-9]+(?:[.,][0-9]+)?)$/i
  );
  if (bareMatch) {
    const prefix = bareMatch[1] || '';
    const numRaw = bareMatch[2];
    const val = Number.parseFloat(numRaw.replace(',', '.'));
    if (Number.isFinite(val) && val > 0) {
      const barePackKg =
        val >= 20
          ? sanitizePackKg(val / 1000)
          : opts.allowBareSmallKg
            ? sanitizePackKg(val)
            : null;
      if (barePackKg !== null) {
        const unitLabel = formatPackWeightLabel(barePackKg, opts.isLiquid);
        if (unitLabel) {
          const nextLabel = `${prefix}${unitLabel}`.replace(/\s+/g, ' ').trim().slice(0, 40);
          const purePrefix = prefix
            .trim()
            .toLowerCase()
            .replace(/^(?:da|formato|conf\.?|confezione)$/i, '')
            .trim();
          return {
            formattedLabel: capitalize(nextLabel),
            packKg: barePackKg,
            isPureFormat: purePrefix.length === 0,
          };
        }
      }
    }
  }

  return {
    formattedLabel: capitalize(clean),
    packKg: null,
    isPureFormat: false,
  };
}

export function formatPackWeightLabel(packKg?: number | null, isLiquid = false): string | null {
  const clean = sanitizePackKg(packKg);
  if (clean === null) return null;
  if (clean < 1) {
    const subUnits = Math.round(clean * 1000);
    return `${subUnits}${isLiquid ? 'ml' : 'g'}`;
  }
  const formatted = Number.isInteger(clean)
    ? String(clean)
    : clean.toFixed(clean * 10 === Math.round(clean * 10) ? 1 : 2);
  return `${formatted}${isLiquid ? 'L' : 'kg'}`;
}

export function sanitizePackKgByStore(
  raw?: Partial<Record<SupermarketId, number | null | undefined>> | null
): Partial<Record<SupermarketId, number>> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const out: Partial<Record<SupermarketId, number>> = {};
  for (const sid of ['ins', 'md', 'conad'] as SupermarketId[]) {
    const clean = sanitizePackKg(raw[sid]);
    if (clean !== null) out[sid] = clean;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function getStorePackKg(
  item: Pick<GroceryProduct, 'unit' | 'packKg' | 'packKgByStore' | 'nonFood'>,
  store?: SupermarketId | null
): number | null {
  if (item.nonFood || !isDefaultMeasureUnit(item.unit)) return null;
  if (item.packKgByStore) {
    if (store) {
      return sanitizePackKg(item.packKgByStore[store]);
    }
    const vals = (['ins', 'md', 'conad'] as SupermarketId[])
      .map((sid) => sanitizePackKg(item.packKgByStore![sid]))
      .filter((v): v is number => v !== null);
    if (vals.length === 3 && new Set(vals).size === 1) {
      return vals[0];
    }
    return null;
  }
  return sanitizePackKg(item.packKg);
}

export function getEffectiveCheckoutUnitPrice(
  unitPrice: number | null,
  item: Pick<GroceryProduct, 'unit' | 'packKg' | 'packKgByStore' | 'nonFood'>,
  store?: SupermarketId | null
): number | null {
  if (unitPrice === null || !Number.isFinite(unitPrice) || unitPrice < 0) return null;
  const packKg = getStorePackKg(item, store);
  const multiplier = !item.nonFood && isDefaultMeasureUnit(item.unit) && packKg ? packKg : 1;
  return Math.round(unitPrice * multiplier * 100) / 100;
}

export function findBestPackKgForPrice(
  targetPackPriceEur: number,
  pricePerKgEur: number
): number | null {
  if (
    !Number.isFinite(targetPackPriceEur) ||
    targetPackPriceEur <= 0 ||
    !Number.isFinite(pricePerKgEur) ||
    pricePerKgEur <= 0
  ) {
    return null;
  }
  const raw = targetPackPriceEur / pricePerKgEur;
  const base3 = sanitizePackKg(raw);
  if (base3 === null) return null;

  const targetCents = Math.round(targetPackPriceEur * 100);
  const candidates = [base3, base3 - 0.001, base3 + 0.001, base3 - 0.002, base3 + 0.002]
    .map((c) => sanitizePackKg(c))
    .filter((c): c is number => c !== null);

  let bestCandidate = base3;
  let bestCentsDiff = Number.POSITIVE_INFINITY;
  let bestRawDiff = Number.POSITIVE_INFINITY;

  for (const cand of candidates) {
    const resultingCents = Math.round(pricePerKgEur * cand * 100);
    const centsDiff = Math.abs(resultingCents - targetCents);
    const rawDiff = Math.abs(cand - raw);
    if (
      centsDiff < bestCentsDiff ||
      (centsDiff === bestCentsDiff && rawDiff < bestRawDiff)
    ) {
      bestCentsDiff = centsDiff;
      bestRawDiff = rawDiff;
      bestCandidate = cand;
    }
  }

  return bestCandidate;
}

export function hasExplicitCheckoutPackPrice(
  item: Pick<GroceryProduct, 'name' | 'category' | 'unit' | 'packKg' | 'packKgByStore' | 'nonFood'>,
  store?: SupermarketId | null
): boolean {
  if (item.nonFood) return true;
  if (!isDefaultMeasureUnit(item.unit)) return true;
  return getStorePackKg(item, store) !== null;
}

export type MissingStorePriceKind = 'missing_all' | 'missing_piece' | 'missing_weight';

export interface StorePriceCompleteness {
  store: SupermarketId;
  incomplete: boolean;
  kind: MissingStorePriceKind | null;
}

export function getGroceryStorePriceCompleteness(
  item: Pick<
    GroceryProduct,
    | 'name'
    | 'category'
    | 'unit'
    | 'packKg'
    | 'packKgByStore'
    | 'priceIns'
    | 'priceMd'
    | 'priceConad'
    | 'nonFood'
    | 'loose'
  >,
  store: SupermarketId
): StorePriceCompleteness {
  if (item.nonFood) {
    return { store, incomplete: false, kind: null };
  }
  const price =
    store === 'ins' ? item.priceIns : store === 'md' ? item.priceMd : item.priceConad;
  if (price === null) {
    return { store, incomplete: true, kind: 'missing_all' };
  }
  const normCat = normalizeGroceryCategory(item.category, item.name);
  const isLiquid = isLiquidGroceryProduct(item.name, normCat) || isLiquidUnit(item.unit);
  const isLoose = !isLiquid && isWeighableLooseItem(item);
  if (isLoose) {
    return { store, incomplete: false, kind: null };
  }
  if (isDefaultMeasureUnit(item.unit)) {
    const packKg = getStorePackKg(item, store);
    if (packKg === null) {
      return { store, incomplete: true, kind: 'missing_piece' };
    }
    return { store, incomplete: false, kind: null };
  }
  return { store, incomplete: true, kind: 'missing_weight' };
}

type PriceCompletenessItem = Pick<
  GroceryProduct,
  | 'name'
  | 'category'
  | 'unit'
  | 'packKg'
  | 'packKgByStore'
  | 'priceIns'
  | 'priceMd'
  | 'priceConad'
  | 'nonFood'
  | 'loose'
  | 'variants'
  | 'formats'
  | 'activeVariantId'
>;

function isStoreCompleteInAnyFormatForOption(
  item: PriceCompletenessItem,
  store: SupermarketId,
  variant: GroceryProductVariant | undefined,
  requirePiecePack: boolean
): boolean {
  let target: PriceCompletenessItem = item;
  if (variant) {
    const varHasOwnPrice =
      variant.priceIns !== null ||
      variant.priceMd !== null ||
      variant.priceConad !== null ||
      Boolean(variant.buyPlace?.trim()) ||
      (variant.placePrices?.length ?? 0) > 0;
    const legacyFormats = getVariantFormats(item, variant);
    target =
      !varHasOwnPrice && legacyFormats.length > 0
        ? resolveGroceryProductBestFormatsView(item as GroceryProduct, variant.id)
        : resolveGroceryProductVariantView(item as GroceryProduct, variant.id);
  }
  const status = getGroceryStorePriceCompleteness(target, store);
  if (requirePiecePack) return !status.incomplete;
  return status.kind !== 'missing_all' && status.kind !== 'missing_weight';
}

export function getGroceryIncompleteStores(
  item: PriceCompletenessItem,
  bestStoreFilter: 'all' | SupermarketId = 'all',
  requirePiecePack = true
): SupermarketId[] {
  if (item.nonFood) return [];
  const candidateStores: SupermarketId[] =
    bestStoreFilter !== 'all' ? [bestStoreFilter] : ['ins', 'conad', 'md'];
  const variants = item.variants ?? [];
  if (variants.length > 0) {
    return candidateStores.filter((store) =>
      variants.some(
        (variant) => !isStoreCompleteInAnyFormatForOption(item, store, variant, requirePiecePack)
      )
    );
  }
  return candidateStores.filter(
    (store) => !isStoreCompleteInAnyFormatForOption(item, store, undefined, requirePiecePack)
  );
}

export function isGroceryProductPriceIncomplete(
  item: PriceCompletenessItem,
  bestStoreFilter: 'all' | SupermarketId = 'all'
): boolean {
  return getGroceryIncompleteStores(item, bestStoreFilter, true).length > 0;
}

export function isGroceryProductKgPriceIncomplete(
  item: PriceCompletenessItem,
  bestStoreFilter: 'all' | SupermarketId = 'all'
): boolean {
  return getGroceryIncompleteStores(item, bestStoreFilter, false).length > 0;
}

export function isCartLineCheckoutPriceUnknown(
  cartItem: { quantity?: number; weighedPrice?: number; tempUnitPrice?: number; pieceCount?: number },
  product: {
    name: string;
    category?: string;
    unit?: string | null;
    packKg?: number | null;
    packKgByStore?: Partial<Record<SupermarketId, number>> | null;
    nonFood?: boolean;
    loose?: boolean;
  },
  store?: SupermarketId | null,
  looseWeighable?: boolean
): boolean {
  if (cartItem.weighedPrice !== undefined || cartItem.tempUnitPrice !== undefined) return false;
  if (product.nonFood) {
    return false;
  }
  const prodForPack = {
    name: product.name,
    category: product.category ?? '',
    unit: product.unit ?? '',
    packKg: product.packKg,
    packKgByStore: product.packKgByStore ?? undefined,
    nonFood: product.nonFood,
  };
  const isLoose = looseWeighable ?? isWeighableLooseItem(product, store);
  const hasExplicitPack = hasExplicitCheckoutPackPrice(prodForPack, store);
  if (!isLoose) {
    return !hasExplicitPack;
  }
  if (cartItem.pieceCount && cartItem.pieceCount > 0) return true;
  return Math.abs((cartItem.quantity ?? 1) - 1) < 0.0005;
}

const DEFAULT_LOOSE_PRODUCE_RE = /\b(?:melanzan[ae]|zucchin[aeio]|peperon[ei])\b/;

const DEFAULT_LOOSE_MEAT_RE =
  /\b(?:carne\s+macinat[aeo]|macinat[oa](?:\s+(?:di|misto|mista|fresco|fresca|scelt[oa]))?(?:\s+(?:di\s+)?(?:manzo|pollo|tacchino|suino|maiale|vitello|bovino|carne|misto))?)\b/;

export function canCategoryUseLooseSwitch(category?: string | null): boolean {
  const norm = normalizeGroceryCategory(category);
  return norm === 'Frutta & Verdura' || norm === 'Frigo';
}

const PACKAGED_PRODUCE_RE =
  /\b(?:vaschett[ae]|bust[ae]|in\s+busta|ret[ei]|reticell[ae]|confezion\w*|scatol[ae]|barattol\w*|vasett\w*|tris|surgelat\w*|in\s+padella|grigliat\w*|sott\s*olio|sott\s*aceto|passata|polpa|pelati|concentrato|succo|spremut\w*|nettare|chips|patatine|pure|crema|vellutata|marmellat\w*|confettur\w*|composta|sciroppat\w*|essiccat\w*|secc(?:o|a|hi|he)|torta|crostata|gelat\w*|sorbett\w*|yogurt|yougurt|yoghurt|yogurth|skyr|kefir|budin\w*|dessert|mousse|ricotta|stracchino|mozzarella|formagg\w*|panna|cioccolat\w*|biscott\w*|merendin\w*|plumcake|muffin|cornett\w*|brioche|wafer|cereali|muesli|caramell\w*|gomme|barrett\w*|pasta|pizza|risotto|sugo|pesto|dado|olio|aceto|tisana|infuso)\b/;

const FLAVOR_PRODUCE_RE =
  /\b(?:alla|all\s+|al|alle|ai|gusto|aroma|sapore|estratto)\s+(?:frutta|fragol\w*|pesc\w*|limon\w*|aranci\w*|mel[ae]|per[ae]|banan\w*|ciliegi\w*|albicocc\w*|mirtill\w*|lampon\w*|frutti\s+di\s+bosco|ananas|mango|cocco|kiwi|mandarin\w*|pompelm\w*|castagn\w*|zucc\w*|fungh\w*|carciof\w*|asparag\w*|spinac\w*|pomodor\w*|peperon\w*|melanzan\w*|zucchin\w*)\b/;

function isSubKgFixedPack(raw: unknown): boolean {
  const clean = sanitizePackKg(raw);
  return clean !== null && Math.abs(clean - 1) >= 0.001;
}

export function isWeighableLooseItem(
  item: {
    name: string;
    category?: string;
    unit?: string | null;
    nonFood?: boolean;
    loose?: boolean;
    packKg?: number | null;
    packKgByStore?: Partial<Record<SupermarketId, number>> | null;
  },
  activeStore?: SupermarketId | null
): boolean {
  if (isNonFoodGroceryItem({ nonFood: item.nonFood, category: item.category ?? '' })) {
    return false;
  }
  if (isLiquidUnit(item.unit) || isLiquidGroceryProduct(item.name, item.category)) {
    return false;
  }

  if (typeof item.loose === 'boolean') {
    return item.loose;
  }

  const foldedName = foldItalianForUnit(item.name);
  const normCat = normalizeGroceryCategory(item.category);

  if (isPieceUnit(item.unit) || !isDefaultKgUnit(item.unit)) return false;

  const storePack = activeStore
    ? getStorePackKg(
        {
          unit: item.unit ?? '',
          packKg: item.packKg,
          packKgByStore: item.packKgByStore ?? undefined,
          nonFood: item.nonFood,
        },
        activeStore
      )
    : null;
  if (item.packKgByStore) {
    if (activeStore) {
      if (isSubKgFixedPack(storePack)) return false;
    } else if (Object.values(item.packKgByStore).some((v) => isSubKgFixedPack(v))) {
      return false;
    }
  } else if (isSubKgFixedPack(item.packKg) || isSubKgFixedPack(storePack)) {
    return false;
  }

  const isDefaultLooseName =
    DEFAULT_LOOSE_PRODUCE_RE.test(foldedName) ||
    (DEFAULT_LOOSE_MEAT_RE.test(foldedName) && !/\bcaffe\b/.test(foldedName));

  return (
    isDefaultLooseName &&
    !PACKAGED_PRODUCE_RE.test(foldedName) &&
    !FLAVOR_PRODUCE_RE.test(foldedName) &&
    normCat !== 'Colazione' &&
    normCat !== 'Dolci' &&
    normCat !== 'Surgelati'
  );
}

const PACKAGED_CONTAINER_RE =
  /\b(?:barattol\w*|vasett\w*|scatol\w*|lattin\w*|bottigli\w*|bust(?:a|e|in[ae])|pacch\w*|pacco|confezion\w*|vaschett\w*|brick|brik|carton\w*|tubett\w*|flacon\w*|spray|ciald\w*|capsul\w*|tris|multipack|ret(?:e|i|icell\w*)|rotol\w*)\b/;

const EXPLICIT_LOOSE_RE =
  /\b(?:sfus[oaie]|al\s+taglio|a\s+peso|al\s+banco)\b/;

const SINGLE_SERVE_OR_BOTTLED_DRINK_RE =
  /\b(?:birr\w*|succ(?:o|hi)|spremut\w*|nettare|bibit\w*|cola|coca(?:\s*cola)?|pepsi|aranciata|fanta|sprite|gassosa|tonica|limonata|chinotto|cedrata|ginger|bibit\w*|aperitiv\w*|spritz|analcolico|crodino|sanbitter|energy\s*drink|gatorade|powerade|kombucha|kefir|actimel|yakult|the\s+freddo|te\s+freddo|estathe|acqua)\b/;

const WEIGHT_BY_NATURE_RE =
  /\b(?:farina(?:\s+(?:di|d|0|00|manitoba|integrale|tipo\s*\d+)\w*)*|semola|semolino|polenta|pangrattato|pan\s+grattato|amido|fecola|maizena|zucchero(?:\s+(?:a\s+velo|di\s+canna|semolato|integrale))?|sale(?:\s+(?:fino|grosso|marino|iodato))?|cacao(?:\s+(?:amaro|dolce|in\s+polvere))?|caffe\s+(?:macinato|in\s+grani)|noci|mandorle|nocciole|pistacchi|anacardi|pinoli|arachidi|uvetta|frutta\s+secca|parmigiano|grana(?:\s+padano)?|pecorino|gorgonzola|emmental|fontina|asiago|provolone|caciocavallo|caciotta|taleggio|toma|montasio|formaggio)\b/;

export function shouldDefaultCatalogQuantoToPieceCount(
  item: {
    name: string;
    category?: string;
    unit?: string | null;
    nonFood?: boolean;
    loose?: boolean;
    packKg?: number | null;
    packKgByStore?: Partial<Record<SupermarketId, number>> | null;
  },
  activeStore?: SupermarketId | null
): boolean {
  if (isNonFoodGroceryItem({ nonFood: item.nonFood, category: item.category ?? '' })) {
    return true;
  }
  if (isPieceUnit(item.unit)) {
    return true;
  }

  const foldedName = foldItalianForUnit(item.name);
  if (!foldedName) return false;

  if (PACKAGED_CONTAINER_RE.test(foldedName)) {
    return true;
  }
  if (EXPLICIT_LOOSE_RE.test(foldedName)) {
    return false;
  }
  if (isWeighableLooseItem(item, activeStore)) {
    return false;
  }

  if (isItemLiquid({ name: item.name, category: item.category ?? '', unit: item.unit ?? '' })) {
    return SINGLE_SERVE_OR_BOTTLED_DRINK_RE.test(foldedName);
  }

  if (PACKAGED_PRODUCE_RE.test(foldedName)) {
    return true;
  }

  if (WEIGHT_BY_NATURE_RE.test(foldedName)) {
    return false;
  }

  return true;
}

export type MealVoucherEfficiency =
  | 'empty'
  | 'optimal'
  | 'okay'
  | 'suboptimal'
  | 'over_limit';

export interface MealVoucherBreakdown {
  voucherValue: number;
  maxVouchers: number;
  maxCoveredEur: number;
  foodTotalEur: number;
  nonFoodTotalEur: number;
  grandTotalEur: number;
  vouchersUsed: number;
  vouchersCoveredEur: number;
  foodCashRemainderEur: number;
  totalCashRemainderEur: number;
  amountToNextVoucherEur: number | null;
  efficiency: MealVoucherEfficiency;
  atMaxVoucherLimit: boolean;
  exceedsMaxVoucherLimit: boolean;
  missedVouchersOverLimit: number;
  pricedFoodCount: number;
  unpricedFoodCount: number;
  estimated1KgCount: number;
  nonFoodCount: number;
}

export function calculateMealVoucherBreakdown(
  foodTotalEur: number,
  nonFoodTotalEur = 0,
  counts?: {
    pricedFoodCount?: number;
    unpricedFoodCount?: number;
    estimated1KgCount?: number;
    nonFoodCount?: number;
  },
  voucherValueEur = MEAL_VOUCHER_VALUE_EUR,
  maxVouchers = MEAL_VOUCHER_MAX_COUNT
): MealVoucherBreakdown {
  const voucherCents = Math.max(100, Math.round(voucherValueEur * 100));
  const foodCents = Math.max(0, Math.round(foodTotalEur * 100));
  const nonFoodCents = Math.max(0, Math.round(nonFoodTotalEur * 100));
  const maxCoveredCents = maxVouchers * voucherCents;

  const rawVouchers = Math.floor(foodCents / voucherCents);
  const vouchersUsed = Math.min(maxVouchers, rawVouchers);
  const vouchersCoveredCents = vouchersUsed * voucherCents;
  const foodCashRemainderCents = Math.max(0, foodCents - vouchersCoveredCents);
  const totalCashRemainderCents = foodCashRemainderCents + nonFoodCents;

  const remainderTowardNext = foodCents % voucherCents;
  const amountToNextVoucherCents =
    foodCents > 0 && vouchersUsed < maxVouchers
      ? remainderTowardNext === 0
        ? 0
        : voucherCents - remainderTowardNext
      : null;

  let efficiency: MealVoucherEfficiency = 'empty';
  if (foodCents > 0) {
    if (foodCents > maxCoveredCents) {
      efficiency =
        rawVouchers === maxVouchers && foodCashRemainderCents <= 200
          ? 'optimal'
          : 'over_limit';
    } else if (
      amountToNextVoucherCents !== null &&
      amountToNextVoucherCents > 0 &&
      amountToNextVoucherCents <= 200
    ) {
      efficiency = 'suboptimal';
    } else if (vouchersUsed >= 1 && foodCashRemainderCents <= 200) {
      efficiency = 'optimal';
    } else {
      efficiency = 'okay';
    }
  }

  return {
    voucherValue: voucherValueEur,
    maxVouchers,
    maxCoveredEur: Math.round(maxCoveredCents) / 100,
    foodTotalEur: foodCents / 100,
    nonFoodTotalEur: nonFoodCents / 100,
    grandTotalEur: (foodCents + nonFoodCents) / 100,
    vouchersUsed,
    vouchersCoveredEur: vouchersCoveredCents / 100,
    foodCashRemainderEur: foodCashRemainderCents / 100,
    totalCashRemainderEur: totalCashRemainderCents / 100,
    amountToNextVoucherEur:
      amountToNextVoucherCents !== null ? amountToNextVoucherCents / 100 : null,
    efficiency,
    atMaxVoucherLimit: vouchersUsed >= maxVouchers,
    exceedsMaxVoucherLimit: foodCents > maxCoveredCents,
    missedVouchersOverLimit: Math.max(0, rawVouchers - maxVouchers),
    pricedFoodCount: counts?.pricedFoodCount ?? 0,
    unpricedFoodCount: counts?.unpricedFoodCount ?? 0,
    estimated1KgCount: counts?.estimated1KgCount ?? 0,
    nonFoodCount: counts?.nonFoodCount ?? 0,
  };
}

function sanitizeBuyPlaceToken(raw?: string): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw.replace(/[|:;=]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
  if (!cleaned) return undefined;
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

export function sanitizeGroceryPlacePrices(
  raw?: Array<{ place?: string; price?: number | null }> | null,
  fallbackPlace?: string,
  fallbackPrice?: number | null
): Array<{ place: string; price: number }> {
  const byKey = new Map<string, { place: string; price: number }>();
  if (Array.isArray(raw)) {
    for (const entry of raw) {
      if (!entry || typeof entry !== 'object') continue;
      const cleanPlace = sanitizeBuyPlaceToken(entry.place);
      const p =
        typeof entry.price === 'number' && Number.isFinite(entry.price) && entry.price >= 0
          ? Math.round(entry.price * 100) / 100
          : null;
      if (!cleanPlace || p === null) continue;
      byKey.set(cleanPlace.toLowerCase(), { place: cleanPlace, price: p });
    }
  }
  if (byKey.size === 0) {
    const cleanFallbackPlace = sanitizeBuyPlaceToken(fallbackPlace);
    const p =
      typeof fallbackPrice === 'number' && Number.isFinite(fallbackPrice) && fallbackPrice >= 0
        ? Math.round(fallbackPrice * 100) / 100
        : null;
    if (cleanFallbackPlace && p !== null) {
      byKey.set(cleanFallbackPlace.toLowerCase(), { place: cleanFallbackPlace, price: p });
    }
  }
  return Array.from(byKey.values()).sort((a, b) =>
    a.price !== b.price
      ? a.price - b.price
      : a.place.localeCompare(b.place, 'it', { sensitivity: 'base' })
  );
}

export function getGroceryPlacePrices(
  item: Pick<GroceryProduct, 'nonFood' | 'buyPlace' | 'pricePlace' | 'placePrices'>
): Array<{ place: string; price: number }> {
  if (
    !item.nonFood &&
    (!item.placePrices || item.placePrices.length === 0) &&
    !(item.buyPlace && item.pricePlace !== null && item.pricePlace !== undefined)
  ) {
    return [];
  }
  return sanitizeGroceryPlacePrices(item.placePrices, item.buyPlace, item.pricePlace);
}

function parsePlacesSpecToken(raw?: string): Array<{ place: string; price: number }> {
  if (!raw) return [];
  const parsed: Array<{ place: string; price: number }> = [];
  for (const chunk of raw.split(';')) {
    const eqIdx = chunk.lastIndexOf('=');
    if (eqIdx <= 0) continue;
    const place = chunk.slice(0, eqIdx);
    const price = parsePriceVal(chunk.slice(eqIdx + 1));
    if (place && price !== null) {
      parsed.push({ place, price });
    }
  }
  return parsed;
}

const FORMAT_ONLY_TOKEN_PREFIX = '@fmt:';

export function buildOptionSelectionToken(
  variantId?: string | null,
  formatId?: string | null
): string | undefined {
  const cleanVid = variantId?.trim() || '';
  const cleanFid = formatId?.trim() || '';
  if (cleanVid && cleanFid) return `${cleanVid}@${cleanFid}`;
  if (cleanVid) return cleanVid;
  if (cleanFid) return `${FORMAT_ONLY_TOKEN_PREFIX}${cleanFid}`;
  return undefined;
}

export function parseOptionSelectionToken(token?: string | null): {
  variantId?: string;
  formatId?: string;
} {
  const clean = (token || '').trim();
  if (!clean) return {};
  if (clean.startsWith(FORMAT_ONLY_TOKEN_PREFIX)) {
    const formatId = clean.slice(FORMAT_ONLY_TOKEN_PREFIX.length).trim();
    return formatId ? { formatId } : {};
  }
  const atIdx = clean.indexOf('@');
  if (atIdx >= 0) {
    const variantId = clean.slice(0, atIdx).trim();
    const formatId = clean.slice(atIdx + 1).trim();
    return {
      ...(variantId ? { variantId } : {}),
      ...(formatId ? { formatId } : {}),
    };
  }
  return { variantId: clean };
}

export function isVariantPilotProduct(
  itemOrName: string | Pick<GroceryProduct, 'name' | 'variants' | 'formats'>
): boolean {
  if (typeof itemOrName !== 'string') {
    if (Array.isArray(itemOrName.variants) && itemOrName.variants.length > 0) {
      return true;
    }
    if (Array.isArray(itemOrName.formats) && itemOrName.formats.length > 0) {
      return true;
    }
    return Boolean((itemOrName.name || '').trim());
  }
  return Boolean((itemOrName || '').trim());
}

export function buildVariantSelectionKey(productId: string, variantId: string): string {
  return `${productId}::${variantId}`;
}

export function formatProductVariantDisplayName(
  productName: string,
  variantLabel?: string | null,
  formatLabel?: string | null
): string {
  const suffix = [variantLabel?.trim(), formatLabel?.trim()].filter(Boolean).join(' · ');
  return suffix ? `${productName} · ${suffix}` : productName;
}

export function createGroceryVariantId(
  label: string,
  existingIds: Iterable<string> = []
): string {
  const used = new Set(existingIds);
  const slug = label
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24);
  const base = slug || 'variante';
  if (!used.has(base)) return base;
  for (let i = 2; i < 99; i++) {
    const candidate = `${base}_${i}`;
    if (!used.has(candidate)) return candidate;
  }
  return `${base}_${Date.now().toString(36).slice(-4)}`;
}

export const UNKNOWN_GROCERY_FORMAT_LABEL = '?';

export function isUnknownGroceryFormatLabel(label?: string | null): boolean {
  return (label ?? '').trim() === UNKNOWN_GROCERY_FORMAT_LABEL;
}

export function createGroceryFormatId(
  label: string,
  existingIds: Iterable<string> = []
): string {
  const used = new Set(existingIds);
  const cleanRaw = label.trim();
  const slug = label
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24);
  const base = cleanRaw === UNKNOWN_GROCERY_FORMAT_LABEL ? 'unknown' : slug || 'formato';
  if (!used.has(base)) return base;
  for (let i = 2; i < 99; i++) {
    const candidate = `${base}_${i}`;
    if (!used.has(candidate)) return candidate;
  }
  return `${base}_${Date.now().toString(36).slice(-4)}`;
}

function sanitizeVariantPriceNum(raw: unknown): number | null {
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0) return null;
  return Math.round(raw * 100) / 100;
}

function sanitizeVariantFormatPriceEntry(
  raw: unknown,
  nonFood?: boolean,
  loose?: boolean,
  fallbackUnit = '1 kg'
): GroceryVariantFormatPrice | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Partial<GroceryVariantFormatPrice>;
  const unitStr =
    typeof obj.unit === 'string' && obj.unit.trim()
      ? obj.unit.trim().slice(0, 40)
      : undefined;
  const effectiveUnit = unitStr || fallbackUnit;
  const allowPack = !nonFood && loose !== true && isDefaultMeasureUnit(effectiveUnit);
  const cleanByStore = allowPack ? sanitizePackKgByStore(obj.packKgByStore) : undefined;
  const storeVals = cleanByStore ? Object.values(cleanByStore) : [];
  const allThreeSame = storeVals.length === 3 && new Set(storeVals).size === 1;
  const cleanPackKg = allowPack
    ? sanitizePackKg(obj.packKg) ?? (allThreeSame ? storeVals[0] : null)
    : null;

  const fallbackPlaceToken = sanitizeBuyPlaceToken(
    typeof obj.buyPlace === 'string' ? obj.buyPlace : undefined
  );
  const cleanPlacePrices = sanitizeGroceryPlacePrices(
    obj.placePrices,
    fallbackPlaceToken,
    typeof obj.pricePlace === 'number' ? obj.pricePlace : null
  );
  const buyPlace = cleanPlacePrices[0]?.place || fallbackPlaceToken;
  const pricePlace =
    cleanPlacePrices[0]?.price ?? sanitizeVariantPriceNum(obj.pricePlace) ?? undefined;

  return {
    ...(unitStr ? { unit: unitStr } : {}),
    ...(cleanPackKg !== null && (!cleanByStore || allThreeSame)
      ? { packKg: cleanPackKg }
      : {}),
    ...(cleanByStore && !allThreeSame ? { packKgByStore: cleanByStore } : {}),
    priceIns: sanitizeVariantPriceNum(obj.priceIns),
    priceMd: sanitizeVariantPriceNum(obj.priceMd),
    priceConad: sanitizeVariantPriceNum(obj.priceConad),
    ...(buyPlace ? { buyPlace } : {}),
    ...(pricePlace !== undefined && pricePlace !== null ? { pricePlace } : {}),
    ...(cleanPlacePrices.length > 0 ? { placePrices: cleanPlacePrices } : {}),
  };
}

function resolveFormatSortWeightKg(fmt: GroceryProductFormat): number | null {
  if (isUnknownGroceryFormatLabel(fmt.label)) return null;
  const direct = sanitizePackKg(fmt.packKg);
  if (direct !== null && direct > 0) return direct;
  const parsed = parseVariantFormatPackKg(fmt.label);
  if (parsed !== null && parsed > 0) return parsed;
  if (fmt.packKgByStore) {
    const vals = Object.values(fmt.packKgByStore)
      .map((v) => sanitizePackKg(v))
      .filter((v): v is number => v !== null && v > 0);
    if (vals.length > 0) {
      return Math.min(...vals);
    }
  }
  return null;
}

export function compareGroceryFormats(
  a: GroceryProductFormat,
  b: GroceryProductFormat
): number {
  const aUnknown = isUnknownGroceryFormatLabel(a.label);
  const bUnknown = isUnknownGroceryFormatLabel(b.label);
  if (aUnknown !== bUnknown) return aUnknown ? 1 : -1;

  const aWeight = resolveFormatSortWeightKg(a);
  const bWeight = resolveFormatSortWeightKg(b);
  if (aWeight !== null && bWeight !== null) {
    if (Math.abs(aWeight - bWeight) >= 0.0001) {
      return aWeight - bWeight;
    }
  } else if (aWeight !== null || bWeight !== null) {
    return aWeight !== null ? -1 : 1;
  }

  return a.label.localeCompare(b.label, 'it', {
    numeric: true,
    sensitivity: 'base',
  });
}

export function sortGroceryProductFormats<T extends GroceryProductFormat>(
  formats: readonly T[]
): T[] {
  if (formats.length <= 1) return [...formats];
  return [...formats].sort(compareGroceryFormats);
}

export function sanitizeGroceryProductFormats(
  raw: unknown,
  nonFood?: boolean,
  loose?: boolean,
  fallbackUnit = '1 kg'
): GroceryProductFormat[] {
  if (!Array.isArray(raw)) return [];
  const usedIds = new Set<string>();
  const seenLabels = new Set<string>();
  const out: GroceryProductFormat[] = [];

  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const obj = entry as Partial<GroceryProductFormat>;
    const rawLabel =
      typeof obj.label === 'string' ? obj.label.replace(/\s+/g, ' ').trim().slice(0, 40) : '';
    if (!rawLabel) continue;
    const cleanLabel = rawLabel.charAt(0).toUpperCase() + rawLabel.slice(1);
    const labelKey = cleanLabel.toLowerCase();
    if (seenLabels.has(labelKey)) continue;
    seenLabels.add(labelKey);

    const rawId = typeof obj.id === 'string' ? obj.id.trim().slice(0, 32) : '';
    const cleanId =
      rawId && !usedIds.has(rawId)
        ? rawId
        : createGroceryFormatId(cleanLabel, usedIds);
    usedIds.add(cleanId);

    const isUnknownFmt = isUnknownGroceryFormatLabel(cleanLabel);
    const matrix = sanitizeVariantFormatPriceEntry(obj, nonFood, loose || isUnknownFmt, fallbackUnit);
    if (!matrix) continue;
    const effectiveUnit = matrix.unit || fallbackUnit;
    const allowPack = !nonFood && loose !== true && !isUnknownFmt && isDefaultMeasureUnit(effectiveUnit);
    const inferredPack =
      allowPack && matrix.packKg === undefined && !matrix.packKgByStore
        ? parseVariantFormatPackKg(cleanLabel)
        : null;

    out.push({
      id: cleanId,
      label: cleanLabel,
      ...matrix,
      ...(inferredPack !== null ? { packKg: inferredPack } : {}),
    });

    if (out.length >= 16) break;
  }

  return sortGroceryProductFormats(out);
}

export type ClassicVariantLabel = 'Classico' | 'Classica' | 'Classici' | 'Classiche';

export function isClassicVariantLabel(label?: string | null): boolean {
  const norm = (label || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return (
    norm === 'classico' ||
    norm === 'classica' ||
    norm === 'classici' ||
    norm === 'classiche'
  );
}

export function isDefaultPlainVariantLabel(label?: string | null): boolean {
  if (isClassicVariantLabel(label)) return true;
  const norm = (label || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return (
    norm === 'originale' ||
    norm === 'originali' ||
    norm === 'tradizionale' ||
    norm === 'tradizionali' ||
    norm === 'normale' ||
    norm === 'normali' ||
    norm === 'naturale' ||
    norm === 'naturali' ||
    norm === 'semplice' ||
    norm === 'semplici' ||
    norm === 'base' ||
    norm === 'standard'
  );
}

const CLASSIC_FEMININE_PLURAL_NOUNS = new Set([
  'uova',
  'noci',
  'alici',
  'arachidi',
  'chips',
  'brioches',
  'capsule',
  'cialde',
  'pastiglie',
  'salviette',
  'spugne',
  'patatine',
  'gocciole',
  'macine',
  'campagnole',
  'tenerezze',
  'crostatine',
  'merendine',
  'sottilette',
  'fette',
]);

const CLASSIC_MASCULINE_PLURAL_NOUNS = new Set([
  'biscotti',
  'cereali',
  'cracker',
  'crackers',
  'wafer',
  'wafers',
  'grissini',
  'taralli',
  'savoiardi',
  'pavesini',
  'ritornelli',
  'abbracci',
  'baiocchi',
  'tarallucci',
  'galletti',
  'nascondini',
  'ringo',
  'togo',
  'mikado',
  'oreo',
  'grisbi',
  'filipinos',
  'macarons',
  'cornetti',
  'flauti',
  'panini',
  'salatini',
  'pistacchi',
  'anacardi',
  'pinoli',
  'datteri',
  'ceci',
  'fagioli',
  'piselli',
  'pomodori',
  'peperoni',
  'limoni',
  'mirtilli',
  'lamponi',
  'fichi',
  'spaghetti',
  'rigatoni',
  'fusilli',
  'maccheroni',
  'bucatini',
  'tortellini',
  'tortelloni',
  'ravioli',
  'gnocchi',
  'tovaglioli',
  'fazzoletti',
  'sacchetti',
  'guanti',
  'cerotti',
  'spazzolini',
  'kiwi',
]);

const CLASSIC_FEMININE_SINGULAR_NOUNS = new Set([
  'carne',
  'maionese',
  'senape',
  'noce',
  'polvere',
  'lozione',
  'mousse',
  'pasta',
  'pizza',
  'focaccia',
  'piadina',
  'marmellata',
  'confettura',
  'nutella',
  'passata',
  'polpa',
  'crema',
  'panna',
  'ricotta',
  'mozzarella',
  'burrata',
  'scamorza',
  'provola',
  'feta',
  'acqua',
  'birra',
  'coca',
  'cola',
  'aranciata',
  'limonata',
  'farina',
  'semola',
  'polenta',
  'avena',
  'quinoa',
  'colla',
  'carta',
  'spugna',
  'candeggina',
  'brioche',
]);

const CLASSIC_MASCULINE_SINGULAR_NOUNS = new Set([
  'latte',
  'pane',
  'pepe',
  'sale',
  'miele',
  'pesce',
  'salame',
  'the',
  'te',
  'cafe',
  'caffe',
  'gorgonzola',
  'grana',
  'mascarpone',
  'provolone',
  'parmigiano',
  'stracchino',
  'pecorino',
  'bagnoschiuma',
  'docciaschiuma',
  'bagnodoccia',
  'pigiama',
  'aroma',
  'yogurt',
  'kefir',
  'skyr',
  'burger',
  'hamburger',
  'wurstel',
  'toast',
  'plumcake',
  'muffin',
  'croissant',
  'ketchup',
  'bacon',
  'speck',
  'seitan',
  'tofu',
  'surimi',
  'couscous',
  'brie',
  'camembert',
  'roquefort',
  'cheddar',
  'edamer',
  'emmental',
  'limone',
  'melone',
  'panettone',
  'pandoro',
  'torrone',
  'sgrassatore',
  'profumatore',
  'ammorbidente',
  'detergente',
  'deodorante',
  'sapone',
  'detersivo',
  'shampoo',
  'olio',
  'aceto',
  'vino',
  'succo',
  'brodo',
  'riso',
  'zucchero',
  'burro',
  'formaggio',
  'pollo',
  'tonno',
]);

export function getDefaultClassicVariantLabel(
  productName?: string | null
): ClassicVariantLabel {
  const norm = (productName || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’`\-_./,;:()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!norm) return 'Classico';

  if (norm === 'pan di stelle' || norm === 'oro saiwa' || norm === 'oro ciok') {
    return 'Classici';
  }

  const rawWords = norm.split(' ').filter(Boolean);
  const head =
    rawWords.find(
      (w) =>
        !/^(il|lo|la|i|gli|le|un|uno|una)$/.test(w) && !/^\d+$/.test(w)
    ) ?? rawWords[0];
  if (!head) return 'Classico';

  if (CLASSIC_FEMININE_PLURAL_NOUNS.has(head)) return 'Classiche';
  if (CLASSIC_MASCULINE_PLURAL_NOUNS.has(head)) return 'Classici';
  if (CLASSIC_FEMININE_SINGULAR_NOUNS.has(head)) return 'Classica';
  if (CLASSIC_MASCULINE_SINGULAR_NOUNS.has(head)) return 'Classico';

  if (
    head.length >= 5 &&
    /(?:one|ore|iere|ante|ente|ame|ume|ale|ile)$/.test(head)
  ) {
    return 'Classico';
  }

  if (head.endsWith('o')) return 'Classico';
  if (head.endsWith('a')) return 'Classica';
  if (head.endsWith('e')) return 'Classiche';
  if (head.endsWith('i')) return 'Classici';

  return 'Classico';
}

export function normalizeClassicVariantLabelForProduct(
  productName: string | undefined,
  variantLabel: string
): string {
  const clean = variantLabel.replace(/\s+/g, ' ').trim().slice(0, 40);
  if (!clean) return '';
  if (productName && isClassicVariantLabel(clean)) {
    return getDefaultClassicVariantLabel(productName);
  }
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

export function findClassicVariantForProduct(
  product: Pick<GroceryProduct, 'variants' | 'activeVariantId'>
): GroceryProductVariant | undefined {
  const variants = product.variants ?? [];
  if (variants.length === 0) return undefined;
  return (
    variants.find((v) => isClassicVariantLabel(v.label)) ??
    variants.find((v) => isDefaultPlainVariantLabel(v.label))
  );
}

export function sanitizeGroceryProductVariants(
  raw: unknown,
  nonFood?: boolean,
  loose?: boolean,
  fallbackUnit = '1 kg',
  validFormatIds?: Set<string> | null,
  productName?: string
): GroceryProductVariant[] {
  if (!Array.isArray(raw)) return [];
  const usedIds = new Set<string>();
  const seenLabels = new Set<string>();
  const out: GroceryProductVariant[] = [];

  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const obj = entry as Partial<GroceryProductVariant>;
    const rawLabel = typeof obj.label === 'string' ? obj.label.replace(/\s+/g, ' ').trim().slice(0, 40) : '';
    if (!rawLabel) continue;
    const cleanLabel = normalizeClassicVariantLabelForProduct(productName, rawLabel);
    const labelKey = cleanLabel.toLowerCase();
    if (seenLabels.has(labelKey)) continue;
    seenLabels.add(labelKey);

    const rawId = typeof obj.id === 'string' ? obj.id.trim().slice(0, 32) : '';
    const cleanId =
      rawId && !usedIds.has(rawId)
        ? rawId
        : createGroceryVariantId(cleanLabel, usedIds);
    usedIds.add(cleanId);

    const matrix = sanitizeVariantFormatPriceEntry(obj, nonFood, loose, fallbackUnit);
    if (!matrix) continue;
    const cleanNotes =
      typeof obj.notes === 'string' && obj.notes.trim()
        ? obj.notes.trim().slice(0, 120)
        : undefined;

    const hasOwnFormats = Array.isArray(obj.formats);
    const ownFormats = hasOwnFormats
      ? sanitizeGroceryProductFormats(
          obj.formats,
          nonFood,
          loose,
          matrix.unit || fallbackUnit
        )
      : undefined;
    const effectiveValidFormatIds = hasOwnFormats
      ? new Set(ownFormats!.map((f) => f.id))
      : validFormatIds;

    let cleanFormatPrices: Record<string, GroceryVariantFormatPrice> | undefined;
    if (
      obj.formatPrices &&
      typeof obj.formatPrices === 'object' &&
      !Array.isArray(obj.formatPrices)
    ) {
      const nextMap: Record<string, GroceryVariantFormatPrice> = {};
      const formatById = new Map((ownFormats ?? []).map((f) => [f.id, f]));
      for (const [rawFmtId, rawFmtEntry] of Object.entries(obj.formatPrices)) {
        const cleanFmtId = rawFmtId.trim().slice(0, 32);
        if (!cleanFmtId) continue;
        if (effectiveValidFormatIds && !effectiveValidFormatIds.has(cleanFmtId)) continue;
        const targetFmtMeta = formatById.get(cleanFmtId);
        const isUnknownTarget = Boolean(
          targetFmtMeta && isUnknownGroceryFormatLabel(targetFmtMeta.label)
        );
        const cleanEntry = sanitizeVariantFormatPriceEntry(
          rawFmtEntry,
          nonFood,
          loose || isUnknownTarget,
          matrix.unit || fallbackUnit
        );
        if (cleanEntry) {
          nextMap[cleanFmtId] = cleanEntry;
        }
      }
      if (Object.keys(nextMap).length > 0) {
        cleanFormatPrices = nextMap;
      }
    }

    out.push({
      id: cleanId,
      label: cleanLabel,
      ...matrix,
      ...(hasOwnFormats ? { formats: ownFormats } : {}),
      ...(cleanFormatPrices ? { formatPrices: cleanFormatPrices } : {}),
      ...(cleanNotes ? { notes: cleanNotes } : {}),
    });

    if (out.length >= 16) break;
  }

  return out;
}

export function getProductActiveVariant(
  product: Pick<GroceryProduct, 'variants' | 'activeVariantId'>,
  variantIdOverride?: string | null
): GroceryProductVariant | undefined {
  const variants = product.variants;
  if (!variants || variants.length === 0) return undefined;
  if (variantIdOverride) {
    const matched = variants.find((v) => v.id === variantIdOverride);
    if (matched) return matched;
  }
  if (product.activeVariantId) {
    const matched = variants.find((v) => v.id === product.activeVariantId);
    if (matched) return matched;
  }
  return variants[0];
}

export function getVariantFormats(
  product: Pick<GroceryProduct, 'variants' | 'activeVariantId' | 'formats'>,
  variantOrId?: GroceryProductVariant | string | null
): GroceryProductFormat[] {
  const variants = product.variants;
  if (!variants || variants.length === 0) {
    return product.formats ?? [];
  }
  const targetVar =
    typeof variantOrId === 'object' && variantOrId !== null
      ? variantOrId
      : getProductActiveVariant(product, typeof variantOrId === 'string' ? variantOrId : null);
  if (!targetVar) return product.formats ?? [];
  if (Array.isArray(targetVar.formats)) {
    return targetVar.formats;
  }
  // Legacy fallback for products created before per-variant independent formats
  return product.formats ?? [];
}

export function getProductActiveFormat(
  product: Pick<GroceryProduct, 'variants' | 'activeVariantId' | 'formats' | 'activeFormatId'>,
  formatIdOverride?: string | null,
  variantIdOverride?: string | null
): GroceryProductFormat | undefined {
  const formats = getVariantFormats(product, variantIdOverride);
  if (formats.length === 0) return undefined;
  if (formatIdOverride) {
    const matched = formats.find((f) => f.id === formatIdOverride);
    if (matched) return matched;
  }
  if (product.activeFormatId) {
    const matched = formats.find((f) => f.id === product.activeFormatId);
    if (matched) return matched;
  }
  return formats[0];
}

export function getProductTotalOptionCount(
  product: Pick<GroceryProduct, 'variants' | 'activeVariantId' | 'formats'>
): number {
  return product.variants?.length ?? 0;
}

export function hasMultiProductOptions(
  product: Pick<GroceryProduct, 'variants' | 'activeVariantId' | 'formats'>
): boolean {
  return getProductTotalOptionCount(product) >= 2;
}

export interface ProductOptionSelectionEntry {
  token: string;
  variantId?: string;
  formatId?: string;
  variantLabel?: string;
  formatLabel?: string;
  optionLabel: string;
  fullDisplayName: string;
  buyPlace?: string;
  unit: string;
}

export function resolveGroceryProductVariantView(
  product: GroceryProduct,
  tokenOrVariantId?: string | null,
  explicitFormatId?: string | null
): GroceryProduct {
  const parsedToken = parseOptionSelectionToken(tokenOrVariantId);
  const requestedVariantId =
    explicitFormatId !== undefined ? (parsedToken.variantId ?? tokenOrVariantId) : parsedToken.variantId;
  const requestedFormatId = explicitFormatId ?? parsedToken.formatId;

  const variant = getProductActiveVariant(product, requestedVariantId);
  const format = getProductActiveFormat(product, requestedFormatId, variant?.id);

  if (!variant && !format) return product;

  if (variant && format) {
    const fp = variant.formatPrices?.[format.id];
    const hasOwnPriceOnFmt =
      !fp &&
      Array.isArray(variant.formats) &&
      (format.priceIns !== null ||
        format.priceMd !== null ||
        format.priceConad !== null ||
        (format.pricePlace !== undefined && format.pricePlace !== null) ||
        Boolean(format.buyPlace) ||
        Boolean(format.placePrices && format.placePrices.length > 0));
    const effectiveCarrier = fp ?? (hasOwnPriceOnFmt ? format : undefined);
    const fpHasOwnPack = Boolean(
      effectiveCarrier && (effectiveCarrier.packKg !== undefined || Boolean(effectiveCarrier.packKgByStore))
    );
    const fmtHasOwnPack = format.packKg !== undefined || Boolean(format.packKgByStore);
    return {
      ...product,
      unit: effectiveCarrier?.unit || format.unit || variant.unit || product.unit,
      packKg: fpHasOwnPack
        ? effectiveCarrier!.packKg
        : fmtHasOwnPack
          ? format.packKg
          : undefined,
      packKgByStore: fpHasOwnPack
        ? effectiveCarrier!.packKgByStore
        : fmtHasOwnPack
          ? format.packKgByStore
          : undefined,
      priceIns: effectiveCarrier ? effectiveCarrier.priceIns : null,
      priceMd: effectiveCarrier ? effectiveCarrier.priceMd : null,
      priceConad: effectiveCarrier ? effectiveCarrier.priceConad : null,
      buyPlace: effectiveCarrier?.buyPlace,
      pricePlace: effectiveCarrier?.pricePlace,
      placePrices: effectiveCarrier?.placePrices,
      activeVariantId: variant.id,
      activeFormatId: format.id,
    };
  }

  if (format) {
    const activeFmtList = getVariantFormats(product, variant?.id);
    const anyFormatHasOwnPack = activeFmtList.some(
      (f) => f.packKg !== undefined || Boolean(f.packKgByStore)
    );
    const fmtHasOwnPack = format.packKg !== undefined || Boolean(format.packKgByStore);
    return {
      ...product,
      unit: format.unit || product.unit,
      packKg: fmtHasOwnPack
        ? format.packKg
        : anyFormatHasOwnPack
          ? undefined
          : product.packKg,
      packKgByStore: fmtHasOwnPack
        ? format.packKgByStore
        : anyFormatHasOwnPack
          ? undefined
          : product.packKgByStore,
      priceIns: format.priceIns,
      priceMd: format.priceMd,
      priceConad: format.priceConad,
      buyPlace: format.buyPlace,
      pricePlace: format.pricePlace,
      placePrices: format.placePrices,
      activeFormatId: format.id,
    };
  }

  if (!variant) return product;
  const anyVariantHasOwnPack = (product.variants ?? []).some(
    (v) => v.packKg !== undefined || Boolean(v.packKgByStore)
  );
  const variantHasOwnPack =
    variant.packKg !== undefined || Boolean(variant.packKgByStore);
  return {
    ...product,
    unit: variant.unit || product.unit,
    packKg: variantHasOwnPack
      ? variant.packKg
      : anyVariantHasOwnPack
        ? undefined
        : product.packKg,
    packKgByStore: variantHasOwnPack
      ? variant.packKgByStore
      : anyVariantHasOwnPack
        ? undefined
        : product.packKgByStore,
    priceIns: variant.priceIns,
    priceMd: variant.priceMd,
    priceConad: variant.priceConad,
    buyPlace: variant.buyPlace,
    pricePlace: variant.pricePlace,
    placePrices: variant.placePrices,
    activeVariantId: variant.id,
    activeFormatId: undefined,
  };
}

export interface BestStoreFormatEntry {
  formatId: string;
  formatLabel: string;
  entry: GroceryVariantFormatPrice;
  price: number;
  packKg: number | null;
}

export interface BestCustomStoreFormatEntry {
  place: string;
  formatId: string;
  formatLabel: string;
  entry: GroceryVariantFormatPrice;
  price: number | null;
  packKg: number | null;
}

export interface BestVariantFormatsResolution {
  variant?: GroceryProductVariant;
  superBest: Record<SupermarketId, BestStoreFormatEntry | null>;
  customBest: BestCustomStoreFormatEntry[];
  minPrice: number | null;
  fallbackUnit: string;
}

function buildMergedVariantFormatEntry(
  variant: GroceryProductVariant | undefined,
  format: GroceryProductFormat,
  fallbackUnit: string
): GroceryVariantFormatPrice {
  if (!variant) {
    return {
      ...format,
      unit: format.unit || fallbackUnit,
    };
  }
  const fp = variant.formatPrices?.[format.id];
  const hasOwnPriceOnFmt =
    !fp &&
    Array.isArray(variant.formats) &&
    (format.priceIns !== null ||
      format.priceMd !== null ||
      format.priceConad !== null ||
      (format.pricePlace !== undefined && format.pricePlace !== null) ||
      Boolean(format.buyPlace) ||
      Boolean(format.placePrices && format.placePrices.length > 0));
  const effectiveCarrier = fp ?? (hasOwnPriceOnFmt ? format : undefined);
  const fpHasOwnPack = Boolean(
    effectiveCarrier &&
      (effectiveCarrier.packKg !== undefined || Boolean(effectiveCarrier.packKgByStore))
  );
  const fmtHasOwnPack = format.packKg !== undefined || Boolean(format.packKgByStore);
  return {
    unit: effectiveCarrier?.unit || format.unit || variant.unit || fallbackUnit,
    ...(fpHasOwnPack
      ? effectiveCarrier!.packKg !== undefined
        ? { packKg: effectiveCarrier!.packKg }
        : {}
      : fmtHasOwnPack && format.packKg !== undefined
        ? { packKg: format.packKg }
        : {}),
    ...(fpHasOwnPack
      ? effectiveCarrier!.packKgByStore
        ? { packKgByStore: effectiveCarrier!.packKgByStore }
        : {}
      : fmtHasOwnPack && format.packKgByStore
        ? { packKgByStore: format.packKgByStore }
        : {}),
    priceIns: effectiveCarrier ? effectiveCarrier.priceIns : null,
    priceMd: effectiveCarrier ? effectiveCarrier.priceMd : null,
    priceConad: effectiveCarrier ? effectiveCarrier.priceConad : null,
    ...(effectiveCarrier?.buyPlace ? { buyPlace: effectiveCarrier.buyPlace } : {}),
    ...(effectiveCarrier?.pricePlace !== undefined && effectiveCarrier?.pricePlace !== null
      ? { pricePlace: effectiveCarrier.pricePlace }
      : {}),
    ...(effectiveCarrier?.placePrices && effectiveCarrier.placePrices.length > 0
      ? { placePrices: effectiveCarrier.placePrices }
      : {}),
  };
}

export function resolveBestFormatEntriesForVariant(
  product: Pick<
    GroceryProduct,
    'unit' | 'nonFood' | 'packKg' | 'packKgByStore' | 'variants' | 'activeVariantId' | 'formats'
  >,
  variantId?: string | null
): BestVariantFormatsResolution {
  const variant = getProductActiveVariant(product, variantId);
  const formats = getVariantFormats(product, variant);
  const fallbackUnit = variant?.unit || product.unit || '1 kg';
  const superBest: Record<SupermarketId, BestStoreFormatEntry | null> = {
    ins: null,
    conad: null,
    md: null,
  };
  const customBestMap = new Map<string, BestCustomStoreFormatEntry>();

  if (formats.length === 0) {
    return {
      variant,
      superBest,
      customBest: [],
      minPrice: null,
      fallbackUnit,
    };
  }

  for (const fmt of formats) {
    const entry = buildMergedVariantFormatEntry(variant, fmt, fallbackUnit);
    const entryUnit = entry.unit || fallbackUnit;
    const packHelperProd = {
      unit: entryUnit,
      nonFood: product.nonFood,
      packKg: entry.packKg,
      packKgByStore: entry.packKgByStore,
    };

    for (const sid of ['ins', 'conad', 'md'] as SupermarketId[]) {
      const price =
        sid === 'ins' ? entry.priceIns : sid === 'md' ? entry.priceMd : entry.priceConad;
      if (price === null || !Number.isFinite(price) || price < 0) continue;
      const cur = superBest[sid];
      if (!cur || price < cur.price) {
        superBest[sid] = {
          formatId: fmt.id,
          formatLabel: fmt.label,
          entry,
          price,
          packKg: getStorePackKg(packHelperProd, sid),
        };
      }
    }

    const entryPlaces = getGroceryPlacePrices({
      nonFood: product.nonFood,
      buyPlace: entry.buyPlace,
      pricePlace: entry.pricePlace,
      placePrices: entry.placePrices,
    });
    const seenInFormat = new Set<string>();
    for (const pp of entryPlaces) {
      const key = pp.place.trim().toLowerCase();
      if (!key) continue;
      seenInFormat.add(key);
      const cur = customBestMap.get(key);
      if (!cur || cur.price === null || pp.price < cur.price) {
        customBestMap.set(key, {
          place: pp.place.trim(),
          formatId: fmt.id,
          formatLabel: fmt.label,
          entry,
          price: pp.price,
          packKg: sanitizePackKg(entry.packKg),
        });
      }
    }

    const cleanBuyPlace =
      entry.buyPlace?.trim() && entry.buyPlace.trim().toLowerCase() !== 'dove capita'
        ? entry.buyPlace.trim()
        : '';
    if (cleanBuyPlace) {
      const key = cleanBuyPlace.toLowerCase();
      if (!seenInFormat.has(key) && !customBestMap.has(key)) {
        const fallbackPrice =
          entry.pricePlace !== null &&
          entry.pricePlace !== undefined &&
          Number.isFinite(entry.pricePlace) &&
          entry.pricePlace >= 0
            ? entry.pricePlace
            : null;
        customBestMap.set(key, {
          place: cleanBuyPlace,
          formatId: fmt.id,
          formatLabel: fmt.label,
          entry,
          price: fallbackPrice,
          packKg: sanitizePackKg(entry.packKg),
        });
      }
    }
  }

  const customBest = Array.from(customBestMap.values()).sort((a, b) =>
    a.place.localeCompare(b.place, 'it', { sensitivity: 'base' })
  );

  const allPrices: number[] = [];
  for (const sid of ['ins', 'conad', 'md'] as SupermarketId[]) {
    const val = superBest[sid]?.price;
    if (val !== undefined && val !== null && val > 0) allPrices.push(val);
  }
  for (const cb of customBest) {
    if (cb.price !== null && cb.price > 0) allPrices.push(cb.price);
  }

  return {
    variant,
    superBest,
    customBest,
    minPrice: allPrices.length > 0 ? Math.min(...allPrices) : null,
    fallbackUnit,
  };
}

export function resolveGroceryProductBestFormatsView(
  product: GroceryProduct,
  variantId?: string | null
): GroceryProduct {
  const targetVar = getProductActiveVariant(product, variantId);
  const formats = getVariantFormats(product, targetVar);
  if (formats.length === 0) {
    return resolveGroceryProductVariantView(product, targetVar?.id ?? variantId);
  }
  if (formats.length === 1) {
    return resolveGroceryProductVariantView(product, targetVar?.id ?? variantId, formats[0].id);
  }

  const res = resolveBestFormatEntriesForVariant(product, variantId);
  const { variant, superBest, customBest, fallbackUnit } = res;

  const anySuperWon = Boolean(superBest.ins || superBest.md || superBest.conad);
  const allowPack = !product.nonFood && product.loose !== true && isDefaultMeasureUnit(fallbackUnit);
  let nextPackKg: number | undefined;
  let nextPackKgByStore: Partial<Record<SupermarketId, number>> | undefined;

  if (allowPack) {
    if (anySuperWon) {
      const byStore: Partial<Record<SupermarketId, number>> = {};
      for (const sid of ['ins', 'md', 'conad'] as SupermarketId[]) {
        const pk = superBest[sid]?.packKg;
        if (pk !== undefined && pk !== null) {
          byStore[sid] = pk;
        }
      }
      const cleanByStore = sanitizePackKgByStore(byStore);
      if (cleanByStore) {
        const vals = (['ins', 'md', 'conad'] as SupermarketId[])
          .map((sid) => cleanByStore[sid])
          .filter((v): v is number => v !== undefined);
        if (vals.length === 3 && new Set(vals).size === 1) {
          nextPackKg = vals[0];
        } else {
          nextPackKgByStore = cleanByStore;
        }
      }
    } else {
      const baseFmt =
        formats.find((f) => !isUnknownGroceryFormatLabel(f.label)) ?? formats[0];
      nextPackKg = baseFmt.packKg ?? undefined;
      nextPackKgByStore = baseFmt.packKgByStore;
    }
  }

  const pricedCustom = customBest
    .filter((c): c is BestCustomStoreFormatEntry & { price: number } => c.price !== null)
    .map((c) => ({ place: c.place, price: c.price }));
  const firstCustom = customBest[0];

  const primaryWinnerUnit =
    superBest.ins?.entry.unit ||
    superBest.conad?.entry.unit ||
    superBest.md?.entry.unit ||
    customBest[0]?.entry.unit ||
    formats[0]?.unit ||
    fallbackUnit;

  return {
    ...product,
    unit: primaryWinnerUnit || product.unit,
    packKg: nextPackKg,
    packKgByStore: nextPackKgByStore,
    priceIns: superBest.ins ? superBest.ins.price : null,
    priceMd: superBest.md ? superBest.md.price : null,
    priceConad: superBest.conad ? superBest.conad.price : null,
    buyPlace: pricedCustom[0]?.place ?? firstCustom?.place,
    pricePlace: pricedCustom[0]?.price,
    placePrices: pricedCustom.length > 0 ? pricedCustom : undefined,
    ...(variant ? { activeVariantId: variant.id } : {}),
    activeFormatId: undefined,
  };
}

export function getBestPriceForVariantAcrossFormats(
  product: Pick<
    GroceryProduct,
    'unit' | 'nonFood' | 'packKg' | 'packKgByStore' | 'variants' | 'activeVariantId' | 'formats'
  >,
  variant: GroceryProductVariant
): number | null {
  const formats = getVariantFormats(product, variant);
  if (formats.length === 0) {
    const nums = [
      variant.priceIns,
      variant.priceMd,
      variant.priceConad,
      variant.pricePlace,
      ...(variant.placePrices ?? []).map((pp) => pp.price),
    ].filter((p): p is number => typeof p === 'number' && p > 0);
    return nums.length > 0 ? Math.min(...nums) : null;
  }
  const res = resolveBestFormatEntriesForVariant(
    { ...product, variants: [variant] },
    variant.id
  );
  return res.minPrice;
}

export function listProductValidOptionEntries(
  product: GroceryProduct
): ProductOptionSelectionEntry[] {
  const variants = product.variants ?? [];
  const entries: ProductOptionSelectionEntry[] = [];

  for (const v of variants) {
    const varFormats = getVariantFormats(product, v);
    const token = buildOptionSelectionToken(v.id, null)!;
    const resolved =
      varFormats.length >= 2
        ? resolveGroceryProductBestFormatsView(product, v.id)
        : resolveGroceryProductVariantView(product, v.id, varFormats[0]?.id);
    entries.push({
      token,
      variantId: v.id,
      variantLabel: v.label,
      optionLabel: v.label,
      fullDisplayName: formatProductVariantDisplayName(product.name, v.label),
      buyPlace: resolved.buyPlace || product.buyPlace,
      unit: resolved.unit || product.unit,
    });
  }

  return entries;
}

export function findProductOptionEntry(
  product: GroceryProduct,
  token?: string | null
): ProductOptionSelectionEntry | undefined {
  const variants = product.variants ?? [];
  const rootFormats = product.formats ?? [];
  if (variants.length === 0 && rootFormats.length === 0) return undefined;
  const clean = (token || '').trim();
  if (!clean) return undefined;
  const parsed = parseOptionSelectionToken(clean);
  const allEntries = listProductValidOptionEntries(product);

  const direct = allEntries.find((e) => e.token === clean);
  if (direct) return direct;

  if (variants.length > 0) {
    if (parsed.variantId && parsed.formatId) {
      return (
        allEntries.find(
          (e) => e.variantId === parsed.variantId && e.formatId === parsed.formatId
        ) ??
        allEntries.find((e) => e.variantId === parsed.variantId && !e.formatId)
      );
    }
    if (parsed.variantId) {
      const targetVar = variants.find((v) => v.id === parsed.variantId);
      const varFormats = targetVar ? getVariantFormats(product, targetVar) : [];
      if (varFormats.length > 0) {
        const activeFmt = getProductActiveFormat(product, undefined, targetVar?.id);
        return (
          allEntries.find(
            (e) => e.variantId === parsed.variantId && e.formatId === activeFmt?.id
          ) ?? allEntries.find((e) => e.variantId === parsed.variantId)
        );
      }
      return allEntries.find((e) => e.variantId === parsed.variantId);
    }
    if (parsed.formatId) {
      const activeVar = getProductActiveVariant(product);
      return allEntries.find(
        (e) => e.variantId === activeVar?.id && e.formatId === parsed.formatId
      );
    }
    return undefined;
  }

  if (rootFormats.length > 0) {
    const targetFmtId = parsed.formatId ?? (!clean.includes('@') ? clean : undefined);
    if (targetFmtId) {
      return allEntries.find((e) => e.formatId === targetFmtId);
    }
  }

  return undefined;
}

export function sanitizeGroceryGroupOrBrand(raw?: string | null): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (!cleaned) return undefined;
  return cleaned.slice(0, 40);
}

interface ParsedGroceryManualExtract {
  photoDataUrl?: string;
  variants?: GroceryProductVariant[];
  activeVariantId?: string;
  formats?: GroceryProductFormat[];
  activeFormatId?: string;
  groupName?: string;
  brand?: string;
}

function parseGroceryManualExtract(
  raw: unknown,
  nonFood?: boolean,
  loose?: boolean,
  unit = '1 kg',
  productName?: string
): ParsedGroceryManualExtract {
  if (typeof raw !== 'string') return {};
  const trimmed = raw.trim();
  if (!trimmed) return {};
  if (trimmed.startsWith('data:image/')) {
    return { photoDataUrl: sanitizeGroceryPhotoDataUrl(trimmed) };
  }
  if (!trimmed.startsWith('{')) return {};
  try {
    const parsed = JSON.parse(trimmed) as {
      v?: unknown;
      photo?: unknown;
      variants?: unknown;
      activeVariantId?: unknown;
      formats?: unknown;
      activeFormatId?: unknown;
      groupName?: unknown;
      brand?: unknown;
    };
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const photoDataUrl =
      typeof parsed.photo === 'string'
        ? sanitizeGroceryPhotoDataUrl(parsed.photo)
        : undefined;
    const groupName =
      typeof parsed.groupName === 'string'
        ? sanitizeGroceryGroupOrBrand(parsed.groupName)
        : undefined;
    const brand =
      typeof parsed.brand === 'string'
        ? sanitizeGroceryGroupOrBrand(parsed.brand)
        : undefined;
    const formats = sanitizeGroceryProductFormats(parsed.formats, nonFood, loose, unit);
    const validFormatIds = formats.length > 0 ? new Set(formats.map((f) => f.id)) : null;
    const variants = sanitizeGroceryProductVariants(
      parsed.variants,
      nonFood,
      loose,
      unit,
      validFormatIds,
      productName
    );
    const activeVariantId =
      variants.length > 0 &&
      typeof parsed.activeVariantId === 'string' &&
      variants.some((v) => v.id === parsed.activeVariantId)
        ? parsed.activeVariantId
        : variants[0]?.id;
    const effectiveActiveFormats =
      variants.length > 0
        ? getVariantFormats({ variants, activeVariantId, formats }, activeVariantId)
        : formats;
    const activeFormatId =
      effectiveActiveFormats.length > 0 &&
      typeof parsed.activeFormatId === 'string' &&
      effectiveActiveFormats.some((f) => f.id === parsed.activeFormatId)
        ? parsed.activeFormatId
        : effectiveActiveFormats.length === 1
          ? effectiveActiveFormats[0].id
          : undefined;
    const keepRootFormats =
      variants.length === 0 || variants.some((v) => !Array.isArray(v.formats));
    return {
      ...(photoDataUrl ? { photoDataUrl } : {}),
      ...(groupName ? { groupName } : {}),
      ...(brand ? { brand } : {}),
      ...(variants.length > 0 ? { variants, activeVariantId } : {}),
      ...(keepRootFormats && formats.length > 0 ? { formats } : {}),
      ...(activeFormatId ? { activeFormatId } : {}),
    };
  } catch {
    return {};
  }
}

export function articleToGroceryProduct(article: HomeArticleRecord): GroceryProduct {
  const kv = parseKvString(article.specs);
  const rawBuyPlace = sanitizeBuyPlaceToken(kv.PLACE);
  const nonFood = kv.NF === '1' || undefined;
  const loose =
    !nonFood && (kv.SF === '1' || kv.SF === '0')
      ? kv.SF === '1'
      : undefined;
  const rawPricePlace = parsePriceVal(kv.PLP);
  const parsedPlaces = parsePlacesSpecToken(kv.PLACES);
  const cleanPlacePrices = sanitizeGroceryPlacePrices(
    parsedPlaces,
    rawBuyPlace,
    rawPricePlace
  );
  const buyPlace = rawBuyPlace || cleanPlacePrices[0]?.place;
  const pricePlace =
    rawPricePlace !== null ? rawPricePlace : (cleanPlacePrices[0]?.price ?? undefined);
  const unit = article.model || '1 kg';
  const rawPkgsChunks = typeof kv.PKGS === 'string' ? kv.PKGS.split(';') : [];
  const allowPackFromSpecs = !nonFood && loose !== true && isDefaultMeasureUnit(unit);
  const parsedPackKgByStore =
    allowPackFromSpecs && rawPkgsChunks.length > 0
      ? sanitizePackKgByStore({
          ins: rawPkgsChunks[0] !== '-' ? sanitizePackKg(rawPkgsChunks[0]) : null,
          md: rawPkgsChunks[1] !== '-' ? sanitizePackKg(rawPkgsChunks[1]) : null,
          conad: rawPkgsChunks[2] !== '-' ? sanitizePackKg(rawPkgsChunks[2]) : null,
        })
      : undefined;
  const parsedStoreVals = parsedPackKgByStore
    ? (['ins', 'md', 'conad'] as SupermarketId[])
        .map((sid) => parsedPackKgByStore[sid])
        .filter((v): v is number => v !== undefined)
    : [];
  const allThreeParsedSame =
    parsedStoreVals.length === 3 && new Set(parsedStoreVals).size === 1;
  const packKg =
    allowPackFromSpecs
      ? sanitizePackKg(kv.PACK) ?? (allThreeParsedSame ? parsedStoreVals[0] : null)
      : null;

  const packSize = nonFood ? sanitizePackSize(kv.CAP) : undefined;
  const extra = parseGroceryManualExtract(
    article.manualExtractText,
    nonFood,
    loose,
    unit,
    article.name
  );

  return {
    id: article.id,
    name: article.name,
    category: normalizeGroceryCategory(article.brand, article.name),
    unit,
    ...(packKg ? { packKg } : {}),
    ...(parsedPackKgByStore ? { packKgByStore: parsedPackKgByStore } : {}),
    ...(packSize ? { packSize } : {}),
    priceIns: parsePriceVal(kv.INS),
    priceMd: parsePriceVal(kv.MD),
    priceConad: parsePriceVal(kv.CONAD),
    inShoppingList: Boolean(article.familyWarranty),
    ...(nonFood ? { nonFood: true } : {}),
    ...(loose !== undefined ? { loose } : {}),
    ...(buyPlace ? { buyPlace } : {}),
    ...(pricePlace !== undefined && pricePlace !== null ? { pricePlace } : {}),
    ...(cleanPlacePrices.length > 0 ? { placePrices: cleanPlacePrices } : {}),
    notes: article.notes || undefined,
    photoDataUrl: extra.photoDataUrl,
    ...(extra.groupName ? { groupName: extra.groupName } : {}),
    ...(extra.brand ? { brand: extra.brand } : {}),
    ...(extra.variants && extra.variants.length > 0
      ? {
          variants: extra.variants,
          ...(extra.activeVariantId ? { activeVariantId: extra.activeVariantId } : {}),
        }
      : {}),
    ...(extra.formats && extra.formats.length > 0
      ? {
          formats: extra.formats,
          ...(extra.activeFormatId ? { activeFormatId: extra.activeFormatId } : {}),
        }
      : {}),
  };
}

export function groceryProductToArticlePayload(
  item: Omit<GroceryProduct, 'id'>
): Omit<HomeArticleRecord, 'id'> {
  const unitStr = (item.unit || '1 kg').trim().slice(0, 80);
  const cleanFormats = sanitizeGroceryProductFormats(
    item.formats,
    item.nonFood,
    item.loose,
    unitStr
  );
  const validFormatIds = cleanFormats.length > 0 ? new Set(cleanFormats.map((f) => f.id)) : null;
  const cleanVariantsRaw = sanitizeGroceryProductVariants(
    item.variants,
    item.nonFood,
    item.loose,
    unitStr,
    validFormatIds,
    item.name
  );
  const hasPerVariantFormats =
    cleanVariantsRaw.length > 0 && cleanVariantsRaw.some((v) => Array.isArray(v.formats));
  const cleanVariants = hasPerVariantFormats
    ? cleanVariantsRaw.map((v) =>
        Array.isArray(v.formats) ? v : { ...v, formats: cleanFormats.map((f) => ({ ...f })) }
      )
    : cleanVariantsRaw;
  const rootFormatsToSave = hasPerVariantFormats ? [] : cleanFormats;
  const activeVariantId =
    cleanVariants.length > 0 &&
    item.activeVariantId &&
    cleanVariants.some((v) => v.id === item.activeVariantId)
      ? item.activeVariantId
      : cleanVariants[0]?.id;
  const activeVarFormats = getVariantFormats(
    { variants: cleanVariants, activeVariantId, formats: rootFormatsToSave },
    activeVariantId
  );
  const activeFormatId =
    activeVarFormats.length > 0 &&
    item.activeFormatId &&
    activeVarFormats.some((f) => f.id === item.activeFormatId)
      ? item.activeFormatId
      : activeVarFormats.length === 1
        ? activeVarFormats[0].id
        : undefined;

  const primaryView =
    activeVarFormats.length >= 2 && !activeFormatId
      ? resolveGroceryProductBestFormatsView(
          {
            id: '',
            ...item,
            unit: unitStr,
            variants: cleanVariants,
            activeVariantId,
            formats: rootFormatsToSave,
            activeFormatId: undefined,
          },
          activeVariantId
        )
      : cleanVariants.length > 0 || activeVarFormats.length > 0
        ? resolveGroceryProductVariantView(
            {
              id: '',
              ...item,
              unit: unitStr,
              variants: cleanVariants,
              activeVariantId,
              formats: rootFormatsToSave,
              activeFormatId,
            },
            activeVariantId,
            activeFormatId
          )
        : item;

  const effPriceIns = primaryView.priceIns;
  const effPriceMd = primaryView.priceMd;
  const effPriceConad = primaryView.priceConad;
  const effPackKg = primaryView.packKg;
  const effPackKgByStore = primaryView.packKgByStore;
  const effPlacePrices = primaryView.placePrices;
  const effBuyPlace = primaryView.buyPlace;
  const effPricePlace = primaryView.pricePlace;

  const ins = effPriceIns !== null ? effPriceIns.toFixed(2) : '-';
  const md = effPriceMd !== null ? effPriceMd.toFixed(2) : '-';
  const conad = effPriceConad !== null ? effPriceConad.toFixed(2) : '-';
  const photoDataUrl = sanitizeGroceryPhotoDataUrl(item.photoDataUrl);
  const fallbackPlaceToken = sanitizeBuyPlaceToken(effBuyPlace);
  const cleanPlacePrices = sanitizeGroceryPlacePrices(
    effPlacePrices,
    fallbackPlaceToken,
    effPricePlace
  );
  const placeToken = cleanPlacePrices[0]?.place || fallbackPlaceToken;
  const primaryPrice =
    cleanPlacePrices[0]?.price ??
    (effPricePlace !== null &&
    effPricePlace !== undefined &&
    Number.isFinite(effPricePlace) &&
    effPricePlace >= 0
      ? Math.round(effPricePlace * 100) / 100
      : null);

  const allowPack = !item.nonFood && item.loose !== true && isDefaultMeasureUnit(unitStr);
  const cleanByStore = allowPack ? sanitizePackKgByStore(effPackKgByStore) : undefined;
  const storeValues = cleanByStore
    ? (['ins', 'md', 'conad'] as SupermarketId[])
        .map((sid) => cleanByStore[sid])
        .filter((v): v is number => v !== undefined)
    : [];
  const allThreeSamePack = storeValues.length === 3 && new Set(storeValues).size === 1;
  const cleanPackKg = allowPack
    ? sanitizePackKg(effPackKg) ?? (allThreeSamePack ? storeValues[0] : null)
    : null;

  const specParts = [`INS:${ins}`, `MD:${md}`, `CONAD:${conad}`];
  if (cleanPackKg !== null && (!cleanByStore || allThreeSamePack)) {
    specParts.push(`PACK:${String(cleanPackKg)}`);
  }
  if (cleanByStore && !allThreeSamePack) {
    const encoded = (['ins', 'md', 'conad'] as SupermarketId[])
      .map((sid) => (cleanByStore[sid] !== undefined ? String(cleanByStore[sid]) : '-'))
      .join(';');
    specParts.push(`PKGS:${encoded}`);
  }
  if (item.nonFood) {
    specParts.push('NF:1');
    const cleanPackSize = sanitizePackSize(item.packSize);
    if (cleanPackSize) specParts.push(`CAP:${cleanPackSize}`);
  }
  if (!item.nonFood && typeof item.loose === 'boolean') {
    specParts.push(item.loose ? 'SF:1' : 'SF:0');
  }
  if (placeToken) specParts.push(`PLACE:${placeToken}`);
  if (primaryPrice !== null) {
    specParts.push(`PLP:${primaryPrice.toFixed(2)}`);
  }

  let specsStr = specParts.join('|');
  if (cleanPlacePrices.length >= 2) {
    const encodedEntries: string[] = [];
    for (const entry of cleanPlacePrices) {
      const token = `${entry.place}=${entry.price.toFixed(2)}`;
      const candidateList = [...encodedEntries, token].join(';');
      const candidateSpecs = `${specsStr}|PLACES:${candidateList}`;
      if (candidateSpecs.length <= 240) {
        encodedEntries.push(token);
      }
    }
    if (encodedEntries.length >= 2) {
      specsStr = `${specsStr}|PLACES:${encodedEntries.join(';')}`;
    }
  }

  const cleanGroupName = sanitizeGroceryGroupOrBrand(item.groupName);
  const cleanBrand = sanitizeGroceryGroupOrBrand(item.brand);
  let manualExtractText: string | undefined = photoDataUrl;
  if (cleanVariants.length > 0 || rootFormatsToSave.length > 0 || cleanGroupName || cleanBrand) {
    const packedBase = {
      v: 1,
      ...(cleanGroupName ? { groupName: cleanGroupName } : {}),
      ...(cleanBrand ? { brand: cleanBrand } : {}),
      ...(activeVariantId ? { activeVariantId } : {}),
      ...(cleanVariants.length > 0 ? { variants: cleanVariants } : {}),
      ...(activeFormatId ? { activeFormatId } : {}),
      ...(rootFormatsToSave.length > 0 ? { formats: rootFormatsToSave } : {}),
    };
    const packedWithPhoto = JSON.stringify({
      ...packedBase,
      ...(photoDataUrl ? { photo: photoDataUrl } : {}),
    });
    if (packedWithPhoto.length <= 12_000) {
      manualExtractText = packedWithPhoto;
    } else {
      manualExtractText = JSON.stringify(packedBase).slice(0, 12_000);
    }
  }

  return {
    name: item.name.trim().slice(0, 80),
    brand: normalizeGroceryCategory(item.category, item.name).slice(0, 60),
    model: unitStr,
    category: 'altro',
    room: SYSTEM_ROOM_GROCERY,
    familyWarranty: Boolean(item.inShoppingList),
    specs: specsStr.slice(0, 240),
    notes: item.notes ? item.notes.trim().slice(0, 240) : undefined,
    manualExtractText,
  };
}

export interface QuickGroceryItem {
  id: string;
  name: string;
  category: string;
  unit?: string;
  nonFood?: boolean;
  loose?: boolean;
  buyPlace?: string;
}

export interface SpesaCloudEvent {
  id: string;
  deviceId: string;
  actorName: string;
  action: 'added' | 'removed' | 'edited' | 'created' | 'deleted' | 'cleared';
  items: string[];
  at: number;
  totalCount?: number;
  secondaryAction?: 'added' | 'removed' | 'edited' | 'created' | 'deleted';
  secondaryItems?: string[];
  secondaryTotalCount?: number;
}

export interface CartGroceryItem {
  id: string;
  kind: 'catalog' | 'quick';
  productId?: string;
  variantId?: string;
  variantLabel?: string;
  quickItem?: QuickGroceryItem;
  name: string;
  category: string;
  unit?: string;
  nonFood?: boolean;
  loose?: boolean;
  buyPlace?: string;
  quantity: number;
  pieceCount?: number;
  weighedPrice?: number;
  tempUnitPrice?: number;
  listQuantity?: number;
  listPieceCount?: number;
  listWeighedPrice?: number;
  boughtAt: number;
}

export interface GroceryShoppingListCloudState {
  ids: string[];
  quickItems: QuickGroceryItem[];
  variantSelections?: Record<string, string[]>;
  variantQuantities?: Record<string, number>;
  quantities?: Record<string, number>;
  pieceCounts?: Record<string, number>;
  weighedPrices?: Record<string, number>;
  cartItems?: CartGroceryItem[];
  updatedAt: number;
  purchaseCounts?: Record<string, number>;
  lastBoughtAt?: Record<string, number>;
  lastTouchedAt?: Record<string, number>;
  lastEvent?: SpesaCloudEvent;
}

export function sanitizeGroceryWeighedPrices(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, number> = {};
  for (const [rawKey, rawVal] of Object.entries(raw as Record<string, unknown>)) {
    const cleanKey = rawKey.trim().slice(0, 80);
    if (!cleanKey) continue;
    if (typeof rawVal !== 'number' || !Number.isFinite(rawVal)) continue;
    const rounded = Math.round(rawVal * 100) / 100;
    if (rounded <= 0 || rounded > 999.99) continue;
    out[cleanKey] = rounded;
  }
  return out;
}

export function sanitizeCartGroceryItems(raw: unknown): CartGroceryItem[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: CartGroceryItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const obj = entry as Partial<CartGroceryItem>;
    const id = typeof obj.id === 'string' ? obj.id.trim().slice(0, 80) : '';
    const kind = obj.kind === 'catalog' || obj.kind === 'quick' ? obj.kind : null;
    const name = typeof obj.name === 'string' ? obj.name.trim().slice(0, 80) : '';
    if (!id || !kind || !name || seen.has(id)) continue;
    seen.add(id);
    const productId =
      kind === 'catalog' && typeof obj.productId === 'string' && obj.productId.trim()
        ? obj.productId.trim().slice(0, 80)
        : undefined;
    if (kind === 'catalog' && !productId) continue;
    const variantId =
      kind === 'catalog' && typeof obj.variantId === 'string' && obj.variantId.trim()
        ? obj.variantId.trim().slice(0, 68)
        : undefined;
    const variantLabel =
      variantId && typeof obj.variantLabel === 'string' && obj.variantLabel.trim()
        ? obj.variantLabel.trim().slice(0, 80)
        : undefined;
    const cleanQuick =
      kind === 'quick' && obj.quickItem
        ? sanitizeQuickGroceryItems([obj.quickItem])[0]
        : undefined;
    const category = normalizeGroceryCategory(
      typeof obj.category === 'string' ? obj.category : cleanQuick?.category,
      name
    ).slice(0, 60);
    const unit =
      typeof obj.unit === 'string' && obj.unit.trim()
        ? obj.unit.trim().slice(0, 40)
        : cleanQuick?.unit;
    const nonFood = obj.nonFood === true || cleanQuick?.nonFood === true ? true : undefined;
    const loose =
      !nonFood
        ? typeof obj.loose === 'boolean'
          ? obj.loose
          : cleanQuick?.loose
        : undefined;
    const buyPlace = sanitizeBuyPlaceToken(
      typeof obj.buyPlace === 'string' ? obj.buyPlace : cleanQuick?.buyPlace
    );
    const rawQty =
      typeof obj.quantity === 'number' && Number.isFinite(obj.quantity) && obj.quantity > 0
        ? Math.min(99, Math.round(obj.quantity * 1000) / 1000)
        : 1;
    const quantity = rawQty > 0 ? rawQty : 1;
    const rawWeighed =
      typeof obj.weighedPrice === 'number' &&
      Number.isFinite(obj.weighedPrice) &&
      obj.weighedPrice > 0
        ? Math.round(obj.weighedPrice * 100) / 100
        : undefined;
    const weighedPrice =
      rawWeighed !== undefined && rawWeighed > 0 && rawWeighed <= 999.99
        ? rawWeighed
        : undefined;
    const rawTempUnit =
      typeof obj.tempUnitPrice === 'number' &&
      Number.isFinite(obj.tempUnitPrice) &&
      obj.tempUnitPrice > 0
        ? Math.round(obj.tempUnitPrice * 100) / 100
        : undefined;
    const tempUnitPrice =
      rawTempUnit !== undefined && rawTempUnit > 0 && rawTempUnit <= 999.99
        ? rawTempUnit
        : undefined;
    const rawPieceCount =
      typeof obj.pieceCount === 'number' && Number.isFinite(obj.pieceCount)
        ? Math.round(obj.pieceCount)
        : undefined;
    const pieceCount =
      rawPieceCount !== undefined && rawPieceCount >= 1 && rawPieceCount <= 99
        ? rawPieceCount
        : undefined;
    const rawListQty =
      typeof obj.listQuantity === 'number' &&
      Number.isFinite(obj.listQuantity) &&
      obj.listQuantity > 0
        ? Math.min(99, Math.round(obj.listQuantity * 1000) / 1000)
        : undefined;
    const listQuantity =
      rawListQty !== undefined && rawListQty > 0 ? rawListQty : undefined;
    const rawListPieceCount =
      typeof obj.listPieceCount === 'number' && Number.isFinite(obj.listPieceCount)
        ? Math.round(obj.listPieceCount)
        : undefined;
    const listPieceCount =
      rawListPieceCount !== undefined && rawListPieceCount >= 1 && rawListPieceCount <= 99
        ? rawListPieceCount
        : undefined;
    const rawListWeighed =
      typeof obj.listWeighedPrice === 'number' &&
      Number.isFinite(obj.listWeighedPrice) &&
      obj.listWeighedPrice > 0
        ? Math.round(obj.listWeighedPrice * 100) / 100
        : undefined;
    const listWeighedPrice =
      rawListWeighed !== undefined && rawListWeighed > 0 && rawListWeighed <= 999.99
        ? rawListWeighed
        : undefined;
    const boughtAt =
      typeof obj.boughtAt === 'number' && Number.isFinite(obj.boughtAt) && obj.boughtAt > 0
        ? Math.round(obj.boughtAt)
        : Date.now();
    out.push({
      id,
      kind,
      ...(productId ? { productId } : {}),
      ...(variantId ? { variantId } : {}),
      ...(variantLabel ? { variantLabel } : {}),
      ...(cleanQuick ? { quickItem: cleanQuick } : {}),
      name,
      category,
      ...(unit ? { unit } : {}),
      ...(nonFood ? { nonFood } : {}),
      ...(loose !== undefined ? { loose } : {}),
      ...(buyPlace ? { buyPlace } : {}),
      quantity,
      ...(pieceCount !== undefined ? { pieceCount } : {}),
      ...(weighedPrice !== undefined ? { weighedPrice } : {}),
      ...(tempUnitPrice !== undefined ? { tempUnitPrice } : {}),
      ...(listQuantity !== undefined ? { listQuantity } : {}),
      ...(listPieceCount !== undefined ? { listPieceCount } : {}),
      ...(listWeighedPrice !== undefined ? { listWeighedPrice } : {}),
      boughtAt,
    });
    if (out.length >= 80) break;
  }
  return out;
}

export function sanitizeGroceryVariantSelections(raw: unknown): Record<string, string[]> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, string[]> = {};
  for (const [rawProdId, rawVariantIds] of Object.entries(raw as Record<string, unknown>)) {
    const cleanProdId = rawProdId.trim().slice(0, 80);
    if (!cleanProdId || !Array.isArray(rawVariantIds)) continue;
    const seen = new Set<string>();
    const cleanList: string[] = [];
    for (const vid of rawVariantIds) {
      if (typeof vid !== 'string') continue;
      const cleanVid = vid.trim().slice(0, 68);
      if (!cleanVid || seen.has(cleanVid)) continue;
      seen.add(cleanVid);
      cleanList.push(cleanVid);
      if (cleanList.length >= 48) break;
    }
    if (cleanList.length > 0) {
      out[cleanProdId] = cleanList;
    }
  }
  return out;
}

export function sanitizeGroceryQuantities(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, number> = {};
  for (const [rawKey, rawVal] of Object.entries(raw as Record<string, unknown>)) {
    const cleanKey = rawKey.trim().slice(0, 120);
    if (!cleanKey) continue;
    if (typeof rawVal !== 'number' || !Number.isFinite(rawVal)) continue;
    const rounded = Math.round(rawVal * 1000) / 1000;
    if (rounded <= 0 || rounded > 99) continue;
    out[cleanKey] = rounded;
  }
  return out;
}

export function sanitizeGroceryPieceCounts(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, number> = {};
  for (const [rawKey, rawVal] of Object.entries(raw as Record<string, unknown>)) {
    const cleanKey = rawKey.trim().slice(0, 80);
    if (!cleanKey) continue;
    if (typeof rawVal !== 'number' || !Number.isFinite(rawVal)) continue;
    const rounded = Math.round(rawVal);
    if (rounded < 1 || rounded > 99) continue;
    out[cleanKey] = rounded;
  }
  return out;
}

export function sanitizeGroceryStatMap(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, number> = {};
  for (const [rawKey, rawVal] of Object.entries(raw as Record<string, unknown>)) {
    const cleanKey = rawKey.trim().slice(0, 80);
    if (!cleanKey) continue;
    if (typeof rawVal !== 'number' || !Number.isFinite(rawVal)) continue;
    const rounded = Math.round(rawVal);
    if (rounded > 0) {
      out[cleanKey] = rounded;
    }
  }
  return out;
}

export function mergeGroceryStatMaps(
  a?: Record<string, number>,
  b?: Record<string, number>
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const src of [a, b]) {
    if (!src) continue;
    for (const [k, v] of Object.entries(src)) {
      if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) continue;
      const clean = Math.round(v);
      if (!out[k] || clean > out[k]) {
        out[k] = clean;
      }
    }
  }
  return out;
}

function areStringArraysEqual(a?: string[], b?: string[]): boolean {
  const aa = a ?? [];
  const bb = b ?? [];
  if (aa.length !== bb.length) return false;
  for (let i = 0; i < aa.length; i += 1) {
    if (aa[i] !== bb[i]) return false;
  }
  return true;
}

function mergeNumericRecord3Way(
  baseMap: Record<string, number> | undefined,
  localMap: Record<string, number> | undefined,
  remoteMap: Record<string, number> | undefined,
  activeKeySet: Set<string>,
  additiveOnly: boolean
): Record<string, number> {
  const out: Record<string, number> = {};
  if (remoteMap) {
    for (const [k, v] of Object.entries(remoteMap)) {
      if (activeKeySet.has(k) && typeof v === 'number' && Number.isFinite(v)) {
        out[k] = v;
      }
    }
  }
  if (additiveOnly) {
    if (localMap) {
      for (const [k, v] of Object.entries(localMap)) {
        if (activeKeySet.has(k) && out[k] === undefined && typeof v === 'number' && Number.isFinite(v)) {
          out[k] = v;
        }
      }
    }
    return out;
  }
  const allKeys = new Set<string>([
    ...Object.keys(baseMap ?? {}),
    ...Object.keys(localMap ?? {}),
  ]);
  for (const k of allKeys) {
    const baseVal = baseMap?.[k];
    const localVal = localMap?.[k];
    if (baseVal === localVal) continue;
    if (localVal === undefined) {
      delete out[k];
    } else if (activeKeySet.has(k) && typeof localVal === 'number' && Number.isFinite(localVal)) {
      out[k] = localVal;
    }
  }
  return out;
}

function mergeKeyedArray3Way<T extends { id: string }>(
  baseItems: T[] | undefined,
  localItems: T[] | undefined,
  remoteItems: T[] | undefined,
  additiveOnly: boolean
): T[] {
  const baseList = baseItems ?? [];
  const localList = localItems ?? [];
  const remoteList = remoteItems ?? [];

  if (additiveOnly) {
    const seen = new Set(remoteList.map((item) => item.id));
    const merged = [...remoteList];
    for (const item of localList) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        merged.push(item);
      }
    }
    return merged;
  }

  const baseById = new Map<string, T>(baseList.map((item) => [item.id, item]));
  const localById = new Map<string, T>(localList.map((item) => [item.id, item]));

  const removedIds = new Set<string>();
  for (const id of baseById.keys()) {
    if (!localById.has(id)) {
      removedIds.add(id);
    }
  }

  const result: T[] = [];
  const placedIds = new Set<string>();

  for (const rItem of remoteList) {
    if (removedIds.has(rItem.id)) continue;
    const bItem = baseById.get(rItem.id);
    const lItem = localById.get(rItem.id);
    if (lItem && (!bItem || JSON.stringify(bItem) !== JSON.stringify(lItem))) {
      result.push(lItem);
    } else {
      result.push(rItem);
    }
    placedIds.add(rItem.id);
  }

  for (const lItem of localList) {
    if (placedIds.has(lItem.id)) continue;
    if (!baseById.has(lItem.id)) {
      result.push(lItem);
      placedIds.add(lItem.id);
    }
  }

  return result;
}

export function mergeGroceryShoppingListStates(
  base: GroceryShoppingListCloudState | null | undefined,
  local: GroceryShoppingListCloudState,
  remote: GroceryShoppingListCloudState | null | undefined
): GroceryShoppingListCloudState {
  const nowTs = Date.now();

  if (!remote) {
    const cleanIds = sanitizeShoppingListIds(local.ids);
    const cleanQuick = sanitizeQuickGroceryItems(local.quickItems);
    const cleanIdSet = new Set(cleanIds);
    const activeKeySet = new Set<string>([...cleanIds, ...cleanQuick.map((q) => q.id)]);
    const variantSelections = sanitizeGroceryVariantSelections(local.variantSelections);
    const prunedVariants: Record<string, string[]> = {};
    for (const [pid, vids] of Object.entries(variantSelections)) {
      if (!cleanIdSet.has(pid)) continue;
      prunedVariants[pid] = vids;
      for (const vid of vids) activeKeySet.add(buildVariantSelectionKey(pid, vid));
    }
    const quantities = mergeNumericRecord3Way(undefined, sanitizeGroceryQuantities(local.quantities), undefined, activeKeySet, true);
    const variantQuantities = mergeNumericRecord3Way(undefined, sanitizeGroceryQuantities(local.variantQuantities), undefined, activeKeySet, true);
    const pieceCounts = mergeNumericRecord3Way(undefined, sanitizeGroceryPieceCounts(local.pieceCounts), undefined, activeKeySet, true);
    const weighedPrices = mergeNumericRecord3Way(undefined, sanitizeGroceryWeighedPrices(local.weighedPrices), undefined, activeKeySet, true);
    const cartItems = sanitizeCartGroceryItems(local.cartItems);
    return {
      ids: cleanIds,
      quickItems: cleanQuick,
      ...(Object.keys(prunedVariants).length > 0 ? { variantSelections: prunedVariants } : {}),
      ...(Object.keys(variantQuantities).length > 0 ? { variantQuantities } : {}),
      ...(Object.keys(quantities).length > 0 ? { quantities } : {}),
      ...(Object.keys(pieceCounts).length > 0 ? { pieceCounts } : {}),
      ...(Object.keys(weighedPrices).length > 0 ? { weighedPrices } : {}),
      ...(cartItems.length > 0 ? { cartItems } : {}),
      updatedAt: Math.max(nowTs, local.updatedAt || 0),
      ...(local.purchaseCounts && Object.keys(local.purchaseCounts).length > 0
        ? { purchaseCounts: sanitizeGroceryStatMap(local.purchaseCounts) }
        : {}),
      ...(local.lastBoughtAt && Object.keys(local.lastBoughtAt).length > 0
        ? { lastBoughtAt: sanitizeGroceryStatMap(local.lastBoughtAt) }
        : {}),
      ...(local.lastTouchedAt && Object.keys(local.lastTouchedAt).length > 0
        ? { lastTouchedAt: sanitizeGroceryStatMap(local.lastTouchedAt) }
        : {}),
      ...(local.lastEvent ? { lastEvent: local.lastEvent } : {}),
    };
  }

  // Without a prior cloud base snapshot, never delete existing DB entries.
  const additiveOnly = !base;
  const baseIds = new Set(base?.ids ?? []);
  const localIdsList = sanitizeShoppingListIds(local.ids);
  const localIdsSet = new Set(localIdsList);
  const remoteIdsList = sanitizeShoppingListIds(remote.ids);

  let mergedIds: string[];
  if (additiveOnly) {
    mergedIds = sanitizeShoppingListIds([...remoteIdsList, ...localIdsList]);
  } else {
    const removedIds = new Set<string>();
    for (const id of baseIds) {
      if (!localIdsSet.has(id)) removedIds.add(id);
    }
    const addedIds = localIdsList.filter((id) => !baseIds.has(id));
    mergedIds = sanitizeShoppingListIds([
      ...remoteIdsList.filter((id) => !removedIds.has(id)),
      ...addedIds,
    ]);
  }

  const mergedQuick = sanitizeQuickGroceryItems(
    mergeKeyedArray3Way(
      sanitizeQuickGroceryItems(base?.quickItems),
      sanitizeQuickGroceryItems(local.quickItems),
      sanitizeQuickGroceryItems(remote.quickItems),
      additiveOnly
    )
  );

  const mergedIdSet = new Set(mergedIds);
  const activeKeySet = new Set<string>([...mergedIds, ...mergedQuick.map((q) => q.id)]);

  const baseVars = sanitizeGroceryVariantSelections(base?.variantSelections);
  const localVars = sanitizeGroceryVariantSelections(local.variantSelections);
  const remoteVars = sanitizeGroceryVariantSelections(remote.variantSelections);
  const mergedVariants: Record<string, string[]> = {};
  const allVarPids = new Set<string>([
    ...Object.keys(remoteVars),
    ...Object.keys(localVars),
    ...Object.keys(baseVars),
  ]);
  for (const pid of allVarPids) {
    if (!mergedIdSet.has(pid)) continue;
    const bList = baseVars[pid] ?? [];
    const lList = localVars[pid] ?? [];
    const rList = remoteVars[pid] ?? [];
    let nextList: string[];
    if (additiveOnly) {
      nextList = Array.from(new Set([...rList, ...lList]));
    } else if (areStringArraysEqual(bList, lList)) {
      nextList = rList;
    } else {
      const bSet = new Set(bList);
      const lSet = new Set(lList);
      const removed = new Set(bList.filter((v) => !lSet.has(v)));
      const added = lList.filter((v) => !bSet.has(v));
      nextList = Array.from(new Set([...rList.filter((v) => !removed.has(v)), ...added]));
    }
    if (nextList.length > 0) {
      mergedVariants[pid] = nextList;
      for (const vid of nextList) {
        activeKeySet.add(buildVariantSelectionKey(pid, vid));
      }
    }
  }

  const mergedQuantities = mergeNumericRecord3Way(
    sanitizeGroceryQuantities(base?.quantities),
    sanitizeGroceryQuantities(local.quantities),
    sanitizeGroceryQuantities(remote.quantities),
    activeKeySet,
    additiveOnly
  );
  const mergedVariantQuantities = mergeNumericRecord3Way(
    sanitizeGroceryQuantities(base?.variantQuantities),
    sanitizeGroceryQuantities(local.variantQuantities),
    sanitizeGroceryQuantities(remote.variantQuantities),
    activeKeySet,
    additiveOnly
  );
  const mergedPieceCounts = mergeNumericRecord3Way(
    sanitizeGroceryPieceCounts(base?.pieceCounts),
    sanitizeGroceryPieceCounts(local.pieceCounts),
    sanitizeGroceryPieceCounts(remote.pieceCounts),
    activeKeySet,
    additiveOnly
  );
  const mergedWeighedPrices = mergeNumericRecord3Way(
    sanitizeGroceryWeighedPrices(base?.weighedPrices),
    sanitizeGroceryWeighedPrices(local.weighedPrices),
    sanitizeGroceryWeighedPrices(remote.weighedPrices),
    activeKeySet,
    additiveOnly
  );
  const mergedCart = sanitizeCartGroceryItems(
    mergeKeyedArray3Way(
      sanitizeCartGroceryItems(base?.cartItems),
      sanitizeCartGroceryItems(local.cartItems),
      sanitizeCartGroceryItems(remote.cartItems),
      additiveOnly
    )
  );

  const purchaseCounts = mergeGroceryStatMaps(remote.purchaseCounts, local.purchaseCounts);
  const lastBoughtAt = mergeGroceryStatMaps(remote.lastBoughtAt, local.lastBoughtAt);
  const lastTouchedAt = mergeGroceryStatMaps(remote.lastTouchedAt, local.lastTouchedAt);
  const nextUpdatedAt = Math.max(nowTs, (remote.updatedAt || 0) + 1);
  const lastEvent = local.lastEvent ?? remote.lastEvent;

  return {
    ids: mergedIds,
    quickItems: mergedQuick,
    ...(Object.keys(mergedVariants).length > 0 ? { variantSelections: mergedVariants } : {}),
    ...(Object.keys(mergedVariantQuantities).length > 0
      ? { variantQuantities: mergedVariantQuantities }
      : {}),
    ...(Object.keys(mergedQuantities).length > 0 ? { quantities: mergedQuantities } : {}),
    ...(Object.keys(mergedPieceCounts).length > 0 ? { pieceCounts: mergedPieceCounts } : {}),
    ...(Object.keys(mergedWeighedPrices).length > 0 ? { weighedPrices: mergedWeighedPrices } : {}),
    ...(mergedCart.length > 0 ? { cartItems: mergedCart } : {}),
    updatedAt: nextUpdatedAt,
    ...(Object.keys(purchaseCounts).length > 0 ? { purchaseCounts } : {}),
    ...(Object.keys(lastBoughtAt).length > 0 ? { lastBoughtAt } : {}),
    ...(Object.keys(lastTouchedAt).length > 0 ? { lastTouchedAt } : {}),
    ...(lastEvent ? { lastEvent } : {}),
  };
}

export function sanitizeShoppingListIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const entry of raw) {
    if (typeof entry !== 'string') continue;
    const clean = entry.trim().slice(0, 80);
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
  }
  return out;
}

export function sanitizeQuickGroceryItems(raw: unknown): QuickGroceryItem[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: QuickGroceryItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Partial<QuickGroceryItem>;
    const id = typeof obj.id === 'string' ? obj.id.trim().slice(0, 60) : '';
    const name = typeof obj.name === 'string' ? obj.name.trim().slice(0, 80) : '';
    if (!id || !name || seen.has(id)) continue;
    seen.add(id);
    const category = normalizeGroceryCategory(
      typeof obj.category === 'string' ? obj.category : undefined,
      name
    ).slice(0, 60);
    const unit =
      typeof obj.unit === 'string' && obj.unit.trim() ? obj.unit.trim().slice(0, 40) : undefined;
    const nonFood = obj.nonFood === true ? true : undefined;
    const loose = !nonFood && typeof obj.loose === 'boolean' ? obj.loose : undefined;
    const buyPlace = sanitizeBuyPlaceToken(typeof obj.buyPlace === 'string' ? obj.buyPlace : undefined);
    out.push({
      id,
      name,
      category,
      ...(unit ? { unit } : {}),
      ...(nonFood ? { nonFood } : {}),
      ...(loose !== undefined ? { loose } : {}),
      ...(buyPlace ? { buyPlace } : {}),
    });
  }
  return out;
}

const VALID_SPESA_ACTIONS = new Set<SpesaCloudEvent['action']>([
  'added',
  'removed',
  'edited',
  'created',
  'deleted',
  'cleared',
]);

export function sanitizeSpesaCloudEvent(raw: unknown): SpesaCloudEvent | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Partial<SpesaCloudEvent>;
  const id = typeof obj.id === 'string' ? obj.id.trim().slice(0, 48) : '';
  const deviceId = typeof obj.deviceId === 'string' ? obj.deviceId.trim().slice(0, 64) : '';
  const actorName =
    typeof obj.actorName === 'string' && obj.actorName.trim()
      ? obj.actorName.trim().slice(0, 40)
      : 'Dispositivo';
  const action = VALID_SPESA_ACTIONS.has(obj.action as SpesaCloudEvent['action'])
    ? (obj.action as SpesaCloudEvent['action'])
    : null;
  if (!id || !deviceId || !action) return undefined;
  const items = Array.isArray(obj.items)
    ? obj.items
        .filter((s): s is string => typeof s === 'string' && Boolean(s.trim()))
        .map((s) => s.trim().slice(0, 40))
        .slice(0, 12)
    : [];
  const totalCount =
    typeof obj.totalCount === 'number' &&
    Number.isFinite(obj.totalCount) &&
    obj.totalCount > items.length
      ? Math.min(999, Math.round(obj.totalCount))
      : undefined;
  const rawSecondaryAction: string =
    typeof obj.secondaryAction === 'string' ? obj.secondaryAction : '';
  const secondaryAction =
    rawSecondaryAction &&
    rawSecondaryAction !== 'cleared' &&
    rawSecondaryAction !== action &&
    VALID_SPESA_ACTIONS.has(rawSecondaryAction as SpesaCloudEvent['action'])
      ? (rawSecondaryAction as SpesaCloudEvent['secondaryAction'])
      : undefined;
  const secondaryItems =
    secondaryAction && Array.isArray(obj.secondaryItems)
      ? obj.secondaryItems
          .filter((s): s is string => typeof s === 'string' && Boolean(s.trim()))
          .map((s) => s.trim().slice(0, 40))
          .slice(0, 12)
      : undefined;
  const secondaryTotalCount =
    secondaryItems &&
    secondaryItems.length > 0 &&
    typeof obj.secondaryTotalCount === 'number' &&
    Number.isFinite(obj.secondaryTotalCount) &&
    obj.secondaryTotalCount > secondaryItems.length
      ? Math.min(999, Math.round(obj.secondaryTotalCount))
      : undefined;
  const at =
    typeof obj.at === 'number' && Number.isFinite(obj.at) && obj.at > 0
      ? Math.round(obj.at)
      : Date.now();
  return {
    id,
    deviceId,
    actorName,
    action,
    items,
    at,
    ...(totalCount ? { totalCount } : {}),
    ...(secondaryAction && secondaryItems && secondaryItems.length > 0
      ? {
          secondaryAction,
          secondaryItems,
          ...(secondaryTotalCount ? { secondaryTotalCount } : {}),
        }
      : {}),
  };
}

export function parseGroceryShoppingListDoc(
  data?: Record<string, unknown> | null
): GroceryShoppingListCloudState | null {
  if (!data || typeof data.manualExtractText !== 'string') return null;
  try {
    const parsed = JSON.parse(data.manualExtractText) as Partial<GroceryShoppingListCloudState>;
    if (!parsed || typeof parsed !== 'object') return null;
    const updatedAt =
      typeof parsed.updatedAt === 'number' &&
      Number.isFinite(parsed.updatedAt) &&
      parsed.updatedAt > 0
        ? Math.round(parsed.updatedAt)
        : 0;
    const variantSelections = sanitizeGroceryVariantSelections(parsed.variantSelections);
    const variantQuantities = sanitizeGroceryQuantities(parsed.variantQuantities);
    const quantities = sanitizeGroceryQuantities(parsed.quantities);
    const pieceCounts = sanitizeGroceryPieceCounts(parsed.pieceCounts);
    const weighedPrices = sanitizeGroceryWeighedPrices(parsed.weighedPrices);
    const cartItems = sanitizeCartGroceryItems(parsed.cartItems);
    const purchaseCounts = sanitizeGroceryStatMap(parsed.purchaseCounts);
    const lastBoughtAt = sanitizeGroceryStatMap(parsed.lastBoughtAt);
    const lastTouchedAt = sanitizeGroceryStatMap(parsed.lastTouchedAt);
    const lastEvent = sanitizeSpesaCloudEvent(parsed.lastEvent);
    return {
      ids: sanitizeShoppingListIds(parsed.ids),
      quickItems: sanitizeQuickGroceryItems(parsed.quickItems),
      ...(Object.keys(variantSelections).length > 0 ? { variantSelections } : {}),
      ...(Object.keys(variantQuantities).length > 0 ? { variantQuantities } : {}),
      ...(Object.keys(quantities).length > 0 ? { quantities } : {}),
      ...(Object.keys(pieceCounts).length > 0 ? { pieceCounts } : {}),
      ...(Object.keys(weighedPrices).length > 0 ? { weighedPrices } : {}),
      ...(cartItems.length > 0 ? { cartItems } : {}),
      updatedAt,
      ...(Object.keys(purchaseCounts).length > 0 ? { purchaseCounts } : {}),
      ...(Object.keys(lastBoughtAt).length > 0 ? { lastBoughtAt } : {}),
      ...(Object.keys(lastTouchedAt).length > 0 ? { lastTouchedAt } : {}),
      ...(lastEvent ? { lastEvent } : {}),
    };
  } catch {
    return null;
  }
}

export function buildGroceryShoppingListFirestorePayload(
  ownerId: string,
  state: GroceryShoppingListCloudState,
  createdAt: unknown
): Record<string, unknown> {
  const cleanIds = sanitizeShoppingListIds(state.ids);
  const cleanQuick = sanitizeQuickGroceryItems(state.quickItems);
  const cleanIdSet = new Set<string>(cleanIds);
  const variantSelectionsRaw = sanitizeGroceryVariantSelections(state.variantSelections);
  const variantSelectionsToSave: Record<string, string[]> = {};
  const activeKeySet = new Set<string>([...cleanIds, ...cleanQuick.map((q) => q.id)]);
  for (const [pid, vids] of Object.entries(variantSelectionsRaw)) {
    if (!cleanIdSet.has(pid)) continue;
    variantSelectionsToSave[pid] = vids;
    for (const vid of vids) {
      activeKeySet.add(buildVariantSelectionKey(pid, vid));
    }
  }
  const cleanVariantQuantitiesRaw = sanitizeGroceryQuantities(state.variantQuantities);
  const variantQuantitiesToSave: Record<string, number> = {};
  for (const [k, v] of Object.entries(cleanVariantQuantitiesRaw)) {
    if (activeKeySet.has(k)) {
      variantQuantitiesToSave[k] = v;
    }
  }
  const cleanQuantitiesRaw = sanitizeGroceryQuantities(state.quantities);
  const quantitiesToSave: Record<string, number> = {};
  for (const [k, v] of Object.entries(cleanQuantitiesRaw)) {
    if (activeKeySet.has(k)) {
      quantitiesToSave[k] = v;
    }
  }
  const cleanPieceCountsRaw = sanitizeGroceryPieceCounts(state.pieceCounts);
  const pieceCountsToSave: Record<string, number> = {};
  for (const [k, v] of Object.entries(cleanPieceCountsRaw)) {
    if (activeKeySet.has(k)) {
      pieceCountsToSave[k] = v;
    }
  }
  const cleanWeighedRaw = sanitizeGroceryWeighedPrices(state.weighedPrices);
  const weighedToSave: Record<string, number> = {};
  for (const [k, v] of Object.entries(cleanWeighedRaw)) {
    if (activeKeySet.has(k)) {
      weighedToSave[k] = v;
    }
  }
  const cartToSave = sanitizeCartGroceryItems(state.cartItems);
  const updatedAt =
    typeof state.updatedAt === 'number' && Number.isFinite(state.updatedAt) && state.updatedAt > 0
      ? Math.round(state.updatedAt)
      : Date.now();

  const idsToSave = [...cleanIds];
  const quickToSave = [...cleanQuick];
  const countsToSave = sanitizeGroceryStatMap(state.purchaseCounts);
  let lastToSave: Record<string, number> | undefined = sanitizeGroceryStatMap(state.lastBoughtAt);
  if (Object.keys(lastToSave).length === 0) lastToSave = undefined;
  let touchedToSave: Record<string, number> | undefined = sanitizeGroceryStatMap(
    state.lastTouchedAt
  );
  const touchedEntries = Object.entries(touchedToSave);
  if (touchedEntries.length === 0) {
    touchedToSave = undefined;
  } else if (touchedEntries.length > 60) {
    touchedEntries.sort((a, b) => b[1] - a[1]);
    touchedToSave = Object.fromEntries(touchedEntries.slice(0, 60));
  }
  const cleanEvent = sanitizeSpesaCloudEvent(state.lastEvent);

  const serializeCurrent = () =>
    JSON.stringify({
      ids: idsToSave,
      quickItems: quickToSave,
      ...(Object.keys(variantSelectionsToSave).length > 0
        ? { variantSelections: variantSelectionsToSave }
        : {}),
      ...(Object.keys(variantQuantitiesToSave).length > 0
        ? { variantQuantities: variantQuantitiesToSave }
        : {}),
      ...(Object.keys(quantitiesToSave).length > 0 ? { quantities: quantitiesToSave } : {}),
      ...(Object.keys(pieceCountsToSave).length > 0 ? { pieceCounts: pieceCountsToSave } : {}),
      ...(Object.keys(weighedToSave).length > 0 ? { weighedPrices: weighedToSave } : {}),
      ...(cartToSave.length > 0 ? { cartItems: cartToSave } : {}),
      updatedAt,
      ...(Object.keys(countsToSave).length > 0 ? { purchaseCounts: countsToSave } : {}),
      ...(lastToSave && Object.keys(lastToSave).length > 0 ? { lastBoughtAt: lastToSave } : {}),
      ...(touchedToSave && Object.keys(touchedToSave).length > 0
        ? { lastTouchedAt: touchedToSave }
        : {}),
      ...(cleanEvent ? { lastEvent: cleanEvent } : {}),
    });

  let serialized = serializeCurrent();
  if (serialized.length > 12_000 && touchedToSave) {
    touchedToSave = undefined;
    serialized = serializeCurrent();
  }
  if (serialized.length > 12_000 && lastToSave) {
    lastToSave = undefined;
    serialized = serializeCurrent();
  }
  if (serialized.length > 12_000 && Object.keys(countsToSave).length > 0) {
    const ascendingByCount = Object.entries(countsToSave).sort((a, b) => a[1] - b[1]);
    for (const [k] of ascendingByCount) {
      if (serialized.length <= 12_000) break;
      delete countsToSave[k];
      serialized = serializeCurrent();
    }
  }
  while (serialized.length > 12_000 && cartToSave.length > 0) {
    cartToSave.pop();
    serialized = serializeCurrent();
  }
  while (serialized.length > 12_000 && quickToSave.length > 0) {
    quickToSave.pop();
    serialized = serializeCurrent();
  }
  while (serialized.length > 12_000 && idsToSave.length > 0) {
    idsToSave.pop();
    serialized = serializeCurrent();
  }

  return {
    ownerId: ownerId.slice(0, 128),
    name: 'Lista spesa attiva',
    brand: 'spesa',
    model: 'shopping_list_v1',
    category: 'altro',
    room: SYSTEM_ROOM_GROCERY,
    familyWarranty: false,
    specs: JSON.stringify({
      updatedAt,
      ids: idsToSave.length,
      quick: quickToSave.length,
      cart: cartToSave.length,
    }).slice(0, 240),
    manualExtractText: serialized.slice(0, 12_000),
    createdAt,
  };
}

export type GroceryVariantDisplayMode = 'grouped' | 'separate';

export interface SpesaUserPrefsRecord {
  email: string;
  variantDisplayMode: GroceryVariantDisplayMode;
  updatedAt: number;
}

const SPESA_VARIANT_DISPLAY_DEVICE_KEY = 'myhome_spesa_variant_display_v1_device';
const SPESA_VARIANT_DISPLAY_EMAIL_KEY_PREFIX = 'myhome_spesa_variant_display_v1_email_';

export function normalizeSpesaUserEmail(email: string | null | undefined): string {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

export function getSpesaUserPrefsDocId(email: string): string {
  const clean = normalizeSpesaUserEmail(email);
  let hash = 2166136261;
  for (let i = 0; i < clean.length; i++) {
    hash ^= clean.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hexHash = (hash >>> 0).toString(36);
  const slug = clean
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 56);
  return `${SPESA_USER_PREFS_DOC_PREFIX}${slug || 'user'}_${hexHash}`.slice(0, 120);
}

export function parseSpesaUserPrefsDoc(
  data: Record<string, unknown> | undefined | null
): SpesaUserPrefsRecord | null {
  if (!data || typeof data !== 'object') return null;
  let email = '';
  let variantDisplayMode: GroceryVariantDisplayMode = 'separate';
  let updatedAt = 0;

  if (typeof data.specs === 'string' && data.specs.trim()) {
    try {
      const parsed = JSON.parse(data.specs) as Record<string, unknown>;
      if (typeof parsed.email === 'string') {
        email = normalizeSpesaUserEmail(parsed.email);
      }
      if (parsed.variantDisplayMode === 'separate' || parsed.variantDisplayMode === 'grouped') {
        variantDisplayMode = parsed.variantDisplayMode;
      }
      if (typeof parsed.updatedAt === 'number' && Number.isFinite(parsed.updatedAt)) {
        updatedAt = parsed.updatedAt;
      }
    } catch {
      // ignore malformed specs json
    }
  }

  if (!email && typeof data.brand === 'string') {
    email = normalizeSpesaUserEmail(data.brand);
  }
  if (data.model === 'separate' || data.model === 'grouped') {
    variantDisplayMode = data.model;
  }

  if (!email) return null;
  return {
    email,
    variantDisplayMode,
    updatedAt,
  };
}

export function buildSpesaUserPrefsPayload(
  ownerId: string,
  prefs: SpesaUserPrefsRecord,
  createdAt: unknown
): Record<string, unknown> {
  const cleanEmail = normalizeSpesaUserEmail(prefs.email);
  const updatedAt =
    typeof prefs.updatedAt === 'number' && Number.isFinite(prefs.updatedAt) && prefs.updatedAt > 0
      ? Math.round(prefs.updatedAt)
      : Date.now();
  return {
    ownerId: ownerId.slice(0, 128),
    name: 'Preferenze Spesa utente',
    brand: (cleanEmail || 'utente').slice(0, 60),
    model: prefs.variantDisplayMode,
    category: 'altro',
    room: SYSTEM_ROOM_GROCERY,
    familyWarranty: false,
    specs: JSON.stringify({
      email: cleanEmail.slice(0, 120),
      variantDisplayMode: prefs.variantDisplayMode,
      updatedAt,
    }).slice(0, 240),
    createdAt,
  };
}

export interface StoredLocalSpesaDisplayPref {
  mode: GroceryVariantDisplayMode;
  updatedAt: number;
  hasExplicitValue: boolean;
}

export function readLocalSpesaVariantDisplayPref(
  userEmail?: string | null
): StoredLocalSpesaDisplayPref {
  if (typeof window === 'undefined') {
    return { mode: 'separate', updatedAt: 0, hasExplicitValue: false };
  }
  const cleanEmail = normalizeSpesaUserEmail(userEmail);
  const key = cleanEmail
    ? `${SPESA_VARIANT_DISPLAY_EMAIL_KEY_PREFIX}${cleanEmail}`
    : SPESA_VARIANT_DISPLAY_DEVICE_KEY;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      return { mode: 'separate', updatedAt: 0, hasExplicitValue: false };
    }
    if (raw === 'grouped' || raw === 'separate') {
      return { mode: raw, updatedAt: 0, hasExplicitValue: true };
    }
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (parsed && (parsed.mode === 'grouped' || parsed.mode === 'separate')) {
      return {
        mode: parsed.mode,
        updatedAt:
          typeof parsed.updatedAt === 'number' && Number.isFinite(parsed.updatedAt)
            ? parsed.updatedAt
            : 0,
        hasExplicitValue: true,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { mode: 'separate', updatedAt: 0, hasExplicitValue: false };
}

export function writeLocalSpesaVariantDisplayPref(
  mode: GroceryVariantDisplayMode,
  userEmail?: string | null,
  updatedAt = Date.now()
): void {
  if (typeof window === 'undefined') return;
  const cleanEmail = normalizeSpesaUserEmail(userEmail);
  const payload = JSON.stringify({ mode, updatedAt });
  try {
    if (cleanEmail) {
      window.localStorage.setItem(`${SPESA_VARIANT_DISPLAY_EMAIL_KEY_PREFIX}${cleanEmail}`, payload);
    } else {
      window.localStorage.setItem(SPESA_VARIANT_DISPLAY_DEVICE_KEY, payload);
    }
  } catch {
    // ignore storage errors
  }
}

export interface SeparateProductOrigin {
  baseProduct: GroceryProduct;
  entry: ProductOptionSelectionEntry;
  matchedTokens?: string[];
  artNotes?: string;
  isDefaultEntry: boolean;
}

export const VIRTUAL_BRAND_GROUP_PREFIX = '__mbrand__:';

export function isVirtualBrandGroupId(id?: string | null): boolean {
  return Boolean(id && id.startsWith(VIRTUAL_BRAND_GROUP_PREFIX));
}

export interface VirtualBrandGroupMember {
  product: GroceryProduct;
  brandLabel: string;
}

export interface VirtualBrandGroup {
  id: string;
  familyName: string;
  members: VirtualBrandGroupMember[];
}

export interface ExpandedDisplayCatalog {
  items: GroceryProduct[];
  originById: Map<string, SeparateProductOrigin>;
  brandGroupById: Map<string, VirtualBrandGroup>;
}

function getMinimumNumericPrice(product: GroceryProduct): number | null {
  const candidates: number[] = [];
  if (product.priceIns !== null && Number.isFinite(product.priceIns)) candidates.push(product.priceIns);
  if (product.priceMd !== null && Number.isFinite(product.priceMd)) candidates.push(product.priceMd);
  if (product.priceConad !== null && Number.isFinite(product.priceConad)) candidates.push(product.priceConad);
  if (product.pricePlace !== null && product.pricePlace !== undefined && Number.isFinite(product.pricePlace)) {
    candidates.push(product.pricePlace);
  }
  for (const pp of product.placePrices ?? []) {
    if (pp && Number.isFinite(pp.price)) candidates.push(pp.price);
  }
  if (candidates.length === 0) return null;
  return Math.min(...candidates);
}

function deriveBrandLabelForGroup(product: GroceryProduct, familyName: string): string {
  const explicitBrand = sanitizeGroceryGroupOrBrand(product.brand);
  if (explicitBrand) return explicitBrand;
  const nameWords = splitSeparateGroupWords(product.name);
  const familyTokens = splitSeparateGroupWords(familyName).map(foldSeparateGroupToken).filter(Boolean);
  let startIdx = 0;
  while (
    startIdx < familyTokens.length &&
    startIdx < nameWords.length &&
    foldSeparateGroupToken(nameWords[startIdx]) === familyTokens[startIdx]
  ) {
    startIdx++;
  }
  if (startIdx === familyTokens.length && startIdx > 0) {
    while (
      startIdx < nameWords.length &&
      SEPARATE_GROUP_TRAILING_CONNECTORS.has(foldSeparateGroupToken(nameWords[startIdx]))
    ) {
      startIdx++;
    }
    const rest = nameWords.slice(startIdx).join(' ').trim();
    if (rest) return capitalizeFirstChar(rest);
  }
  return 'Generico';
}

function buildVirtualBrandGroupedCatalog(products: GroceryProduct[]): {
  items: GroceryProduct[];
  brandGroupById: Map<string, VirtualBrandGroup>;
} {
  const brandGroupById = new Map<string, VirtualBrandGroup>();
  const buckets = new Map<string, GroceryProduct[]>();

  for (const p of products) {
    const cat = normalizeGroceryCategory(p.category, p.name);
    const nf = cat === 'Casa & Altro' || p.nonFood ? '1' : '0';
    const key = `${cat}|${nf}`;
    const list = buckets.get(key);
    if (list) list.push(p);
    else buckets.set(key, [p]);
  }

  const productToGroupMeta = new Map<string, { groupId: string; familyName: string }>();

  for (const [bucketKey, bucketItems] of buckets.entries()) {
    if (bucketItems.length < 2) continue;

    // 1. Explicit groupName takes priority
    const explicitBuckets = new Map<string, { familyName: string; members: GroceryProduct[] }>();
    const autoCandidates: GroceryProduct[] = [];

    for (const item of bucketItems) {
      const explicitGroup = sanitizeGroceryGroupOrBrand(item.groupName);
      if (explicitGroup) {
        const gKey = splitSeparateGroupWords(explicitGroup)
          .map(foldSeparateGroupToken)
          .filter(Boolean)
          .join('_');
        if (gKey) {
          const entry = explicitBuckets.get(gKey);
          if (entry) {
            entry.members.push(item);
          } else {
            explicitBuckets.set(gKey, { familyName: capitalizeFirstChar(explicitGroup), members: [item] });
          }
          continue;
        }
      }
      autoCandidates.push(item);
    }

    for (const [gKey, entry] of explicitBuckets.entries()) {
      if (entry.members.length >= 2) {
        const groupId = `${VIRTUAL_BRAND_GROUP_PREFIX}${bucketKey}|exp|${gKey}`;
        for (const m of entry.members) {
          productToGroupMeta.set(m.id, { groupId, familyName: entry.familyName });
        }
      } else if (entry.members.length === 1) {
        autoCandidates.push(entry.members[0]);
      }
    }

    // 2. Smart automatic family detection for standalone/multi-variant siblings without conflicting explicit groups
    if (autoCandidates.length >= 2) {
      const tokenized = autoCandidates.map((item) => {
        const words = splitSeparateGroupWords(item.name);
        const tokens = words.map(foldSeparateGroupToken);
        return { item, words, tokens };
      });
      // Group by longest valid common prefix (preferring 2+ words over 1 word when possible)
      const assigned = new Set<string>();
      const tryPrefixLength = (prefLen: number) => {
        const prefixGroups = new Map<string, { familyName: string; members: GroceryProduct[] }>();
        for (const entry of tokenized) {
          if (assigned.has(entry.item.id)) continue;
          if (entry.tokens.length < prefLen) continue;
          const prefTokens = entry.tokens.slice(0, prefLen);
          if (prefTokens.some((t) => !t)) continue;
          // Trim trailing connectors when checking validity
          let trimmedLen = prefLen;
          while (
            trimmedLen > 0 &&
            SEPARATE_GROUP_TRAILING_CONNECTORS.has(prefTokens[trimmedLen - 1])
          ) {
            trimmedLen--;
          }
          if (trimmedLen === 0) continue;
          if (trimmedLen === 1 && !isValidSingleWordGroupBase(prefTokens[0])) continue;
          if (prefLen !== trimmedLen) continue;

          const pKey = prefTokens.join('_');
          const familyLabel = capitalizeFirstChar(entry.words.slice(0, prefLen).join(' '));
          const bucket = prefixGroups.get(pKey);
          if (bucket) {
            bucket.members.push(entry.item);
          } else {
            prefixGroups.set(pKey, { familyName: familyLabel, members: [entry.item] });
          }
        }
        for (const [pKey, grp] of prefixGroups.entries()) {
          if (grp.members.length < 2) continue;
          // Only group if this doesn't swallow items whose explicit groupName differs from the detected family
          const explicitConflicts = grp.members.some((m) => {
            const eg = sanitizeGroceryGroupOrBrand(m.groupName);
            if (!eg) return false;
            const egKey = splitSeparateGroupWords(eg).map(foldSeparateGroupToken).filter(Boolean).join('_');
            return egKey && egKey !== pKey;
          });
          if (explicitConflicts) continue;
          const groupId = `${VIRTUAL_BRAND_GROUP_PREFIX}${bucketKey}|auto|${pKey}`;
          for (const m of grp.members) {
            assigned.add(m.id);
            productToGroupMeta.set(m.id, { groupId, familyName: grp.familyName });
          }
        }
      };
      const tryExactTitle = () => {
        const exactGroups = new Map<string, { familyName: string; members: GroceryProduct[] }>();
        for (const entry of tokenized) {
          if (assigned.has(entry.item.id)) continue;
          const cleanTokens = entry.tokens.filter(Boolean);
          if (cleanTokens.length === 0) continue;
          const tKey = cleanTokens.join('_');
          const familyLabel = capitalizeFirstChar(entry.words.join(' '));
          const bucket = exactGroups.get(tKey);
          if (bucket) {
            bucket.members.push(entry.item);
          } else {
            exactGroups.set(tKey, { familyName: familyLabel, members: [entry.item] });
          }
        }
        for (const [tKey, grp] of exactGroups.entries()) {
          if (grp.members.length < 2) continue;
          const explicitConflicts = grp.members.some((m) => {
            const eg = sanitizeGroceryGroupOrBrand(m.groupName);
            if (!eg) return false;
            const egKey = splitSeparateGroupWords(eg).map(foldSeparateGroupToken).filter(Boolean).join('_');
            return egKey && egKey !== tKey;
          });
          if (explicitConflicts) continue;
          const groupId = `${VIRTUAL_BRAND_GROUP_PREFIX}${bucketKey}|exact|${tKey}`;
          for (const m of grp.members) {
            assigned.add(m.id);
            productToGroupMeta.set(m.id, { groupId, familyName: grp.familyName });
          }
        }
      };
      // Check longer prefixes first (3, 2), then exact identical titles, then safe single-word bases (1)
      tryPrefixLength(3);
      tryPrefixLength(2);
      tryExactTitle();
      tryPrefixLength(1);
    }
  }

  // Build output in original order (emitting each virtual group at its first member's position)
  const emittedGroups = new Set<string>();
  const membersByGroupId = new Map<string, { familyName: string; products: GroceryProduct[] }>();
  for (const p of products) {
    const meta = productToGroupMeta.get(p.id);
    if (!meta) continue;
    const entry = membersByGroupId.get(meta.groupId);
    if (entry) entry.products.push(p);
    else membersByGroupId.set(meta.groupId, { familyName: meta.familyName, products: [p] });
  }

  const items: GroceryProduct[] = [];
  for (const p of products) {
    const meta = productToGroupMeta.get(p.id);
    if (!meta) {
      items.push(p);
      continue;
    }
    if (emittedGroups.has(meta.groupId)) continue;
    emittedGroups.add(meta.groupId);

    const grpData = membersByGroupId.get(meta.groupId)!;
    const members: VirtualBrandGroupMember[] = grpData.products
      .map((prod) => ({
        product: prod,
        brandLabel: deriveBrandLabelForGroup(prod, grpData.familyName),
      }))
      .sort((a, b) => a.brandLabel.localeCompare(b.brandLabel, 'it', { sensitivity: 'base' }));

    brandGroupById.set(meta.groupId, {
      id: meta.groupId,
      familyName: grpData.familyName,
      members,
    });

    // Pick cheapest member (or first) to represent summary price/unit/packSize/icon
    let leadMember = members[0].product;
    let leadMin = getMinimumNumericPrice(leadMember);
    for (const m of members.slice(1)) {
      const mMin = getMinimumNumericPrice(m.product);
      if (mMin !== null && (leadMin === null || mMin < leadMin)) {
        leadMember = m.product;
        leadMin = mMin;
      }
    }

    const syntheticCard: GroceryProduct = {
      id: meta.groupId,
      name: grpData.familyName,
      category: leadMember.category,
      unit: leadMember.unit,
      ...(leadMember.packKg !== undefined ? { packKg: leadMember.packKg } : {}),
      ...(leadMember.packKgByStore ? { packKgByStore: leadMember.packKgByStore } : {}),
      ...(leadMember.packSize ? { packSize: leadMember.packSize } : {}),
      priceIns: leadMember.priceIns,
      priceMd: leadMember.priceMd,
      priceConad: leadMember.priceConad,
      inShoppingList: members.some((m) => m.product.inShoppingList),
      ...(leadMember.nonFood ? { nonFood: true } : {}),
      ...(leadMember.loose !== undefined ? { loose: leadMember.loose } : {}),
      ...(leadMember.buyPlace ? { buyPlace: leadMember.buyPlace } : {}),
      ...(leadMember.pricePlace !== undefined ? { pricePlace: leadMember.pricePlace } : {}),
      ...(leadMember.placePrices ? { placePrices: leadMember.placePrices } : {}),
      notes: [leadMember.name, leadMember.brand, leadMember.notes].filter(Boolean).join(' ') || undefined,
      photoDataUrl: leadMember.photoDataUrl,
      groupName: grpData.familyName,
    };
    items.push(syntheticCard);
  }

  return { items, brandGroupById };
}

export function buildExpandedDisplayCatalog(
  products: GroceryProduct[],
  mode: GroceryVariantDisplayMode,
  variantSelections: Record<string, string[]> = {}
): ExpandedDisplayCatalog {
  const originById = new Map<string, SeparateProductOrigin>();
  if (mode !== 'separate') {
    const grouped = buildVirtualBrandGroupedCatalog(products);
    return {
      items: grouped.items,
      originById,
      brandGroupById: grouped.brandGroupById,
    };
  }

  const items: GroceryProduct[] = [];
  for (const product of products) {
    const variants = product.variants ?? [];
    if (variants.length === 0) {
      items.push(product);
      continue;
    }

    const rawSel = variantSelections[product.id] ?? [];
    const selectedEntries = rawSel
      .map((tok) => {
        const matched = findProductOptionEntry(product, tok);
        return matched ? { parsed: parseOptionSelectionToken(tok), entry: matched } : null;
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
    const hasAnySelectedVariant = selectedEntries.length > 0;
    const useLegacyDefault = Boolean(product.inShoppingList && !hasAnySelectedVariant);

    for (let idx = 0; idx < variants.length; idx++) {
      const variant = variants[idx];
      const varFormats = getVariantFormats(product, variant);

      const matchedTokens: string[] = [];
      for (const sel of selectedEntries) {
        if (sel.parsed.variantId === variant.id || sel.entry.variantId === variant.id) {
          if (!matchedTokens.includes(sel.entry.token)) {
            matchedTokens.push(sel.entry.token);
          }
        }
      }

      const resolved =
        varFormats.length >= 2
          ? resolveGroceryProductBestFormatsView(product, variant.id)
          : resolveGroceryProductVariantView(product, variant.id, varFormats[0]?.id);

      const addToken = variant.id;
      const activeToken = matchedTokens[0] ?? addToken;
      const fullDisplayName = formatProductVariantDisplayName(product.name, variant.label);
      const artNotes =
        [product.brand, variant.label, resolved.notes].filter(Boolean).join(' ') || undefined;
      const isInList = matchedTokens.length > 0 || (useLegacyDefault && idx === 0);

      const entry: ProductOptionSelectionEntry = {
        token: activeToken,
        variantId: variant.id,
        variantLabel: variant.label,
        optionLabel: variant.label,
        fullDisplayName,
        buyPlace: resolved.buyPlace || product.buyPlace,
        unit: resolved.unit || product.unit,
      };

      const sepId = `${product.id}__sep__${variant.id}`;
      const flatItem: GroceryProduct = {
        ...resolved,
        id: sepId,
        name: fullDisplayName,
        notes: artNotes,
        variants: undefined,
        formats: undefined,
        activeVariantId: undefined,
        activeFormatId: undefined,
        inShoppingList: isInList,
      };
      items.push(flatItem);
      originById.set(sepId, {
        baseProduct: product,
        entry,
        matchedTokens,
        artNotes,
        isDefaultEntry: idx === 0,
      });
    }
  }

  return { items, originById, brandGroupById: new Map<string, VirtualBrandGroup>() };
}

export interface CatalogCartStatus {
  inCartCount: number;
  totalOptionCount: number;
  isAnyInCart: boolean;
  isFullyInCart: boolean;
}

function normalizeCartQuickNameKey(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function isQuickNameInCart(
  rawName: string,
  cartItems?: CartGroceryItem[] | null
): boolean {
  if (!cartItems || cartItems.length === 0) return false;
  const target = normalizeCartQuickNameKey(rawName);
  if (!target) return false;
  return cartItems.some(
    (c) => c.kind === 'quick' && normalizeCartQuickNameKey(c.name) === target
  );
}

export function isOptionTokenInCart(
  product: GroceryProduct,
  optionToken: string,
  cartItems?: CartGroceryItem[] | null
): boolean {
  if (!cartItems || cartItems.length === 0) return false;
  const cleanTok = optionToken.trim();
  if (!cleanTok) return false;
  const targetEntry = findProductOptionEntry(product, cleanTok);
  const canonicalTok = targetEntry?.token ?? cleanTok;
  const targetParsed = parseOptionSelectionToken(canonicalTok);
  const allEntries = listProductValidOptionEntries(product);
  const defaultToken = allEntries[0]?.token;

  return cartItems.some((c) => {
    if (c.kind !== 'catalog' || c.productId !== product.id) return false;
    if (!c.variantId) {
      return (
        allEntries.length === 0 ||
        (defaultToken !== undefined && canonicalTok === defaultToken)
      );
    }
    const matched = findProductOptionEntry(product, c.variantId);
    const cartTok = matched?.token ?? c.variantId.trim();
    if (cartTok === canonicalTok || cartTok === cleanTok) return true;
    const cartParsed = parseOptionSelectionToken(cartTok);
    if (
      targetParsed.variantId &&
      !targetParsed.formatId &&
      cartParsed.variantId === targetParsed.variantId
    ) {
      return true;
    }
    return false;
  });
}

export function getCatalogCartStatus(
  product: GroceryProduct,
  cartItems?: CartGroceryItem[] | null,
  sepOrigin?: SeparateProductOrigin
): CatalogCartStatus {
  const list = cartItems ?? [];
  if (sepOrigin) {
    const base = sepOrigin.baseProduct;
    const targetVariantId = sepOrigin.entry.variantId;
    const inCart = list.some((c) => {
      if (c.kind !== 'catalog' || c.productId !== base.id) return false;
      if (!c.variantId) return sepOrigin.isDefaultEntry;
      const parsed = parseOptionSelectionToken(c.variantId);
      const matched = findProductOptionEntry(base, c.variantId);
      return (
        parsed.variantId === targetVariantId ||
        matched?.variantId === targetVariantId
      );
    });
    return {
      inCartCount: inCart ? 1 : 0,
      totalOptionCount: 1,
      isAnyInCart: inCart,
      isFullyInCart: inCart,
    };
  }

  const variants = product.variants ?? [];
  if (variants.length > 0) {
    const matchedVariants = new Set<string>();
    for (const c of list) {
      if (c.kind !== 'catalog' || c.productId !== product.id) continue;
      if (!c.variantId) {
        matchedVariants.add(variants[0].id);
        continue;
      }
      const parsed = parseOptionSelectionToken(c.variantId);
      const matched = findProductOptionEntry(product, c.variantId);
      const vid = matched?.variantId ?? parsed.variantId;
      if (vid && variants.some((v) => v.id === vid)) {
        matchedVariants.add(vid);
      }
    }
    const inCartCount = matchedVariants.size;
    return {
      inCartCount,
      totalOptionCount: variants.length,
      isAnyInCart: inCartCount > 0,
      isFullyInCart: inCartCount >= variants.length,
    };
  }

  const validEntries = listProductValidOptionEntries(product);
  if (validEntries.length > 0) {
    const matchedTokens = new Set<string>();
    for (const c of list) {
      if (c.kind !== 'catalog' || c.productId !== product.id) continue;
      if (!c.variantId) {
        matchedTokens.add(validEntries[0].token);
        continue;
      }
      const matched = findProductOptionEntry(product, c.variantId);
      if (matched) {
        matchedTokens.add(matched.token);
      }
    }
    const inCartCount = matchedTokens.size;
    return {
      inCartCount,
      totalOptionCount: validEntries.length,
      isAnyInCart: inCartCount > 0,
      isFullyInCart: inCartCount >= validEntries.length,
    };
  }

  const inCart = list.some((c) => c.kind === 'catalog' && c.productId === product.id);
  return {
    inCartCount: inCart ? 1 : 0,
    totalOptionCount: 1,
    isAnyInCart: inCart,
    isFullyInCart: inCart,
  };
}

const SEPARATE_GROUP_AMBIGUOUS_SINGLE_BASES = new Set([
  'di',
  'da',
  'del',
  'della',
  'dello',
  'dei',
  'degli',
  'delle',
  'al',
  'alla',
  'allo',
  'ai',
  'agli',
  'alle',
  'il',
  'lo',
  'la',
  'i',
  'gli',
  'le',
  'un',
  'uno',
  'una',
  'per',
  'con',
  'senza',
  'su',
  'tra',
  'fra',
  'in',
  'bio',
  'mini',
  'gran',
  'grande',
  'grandi',
  'maxi',
  'super',
  'extra',
  'nuovo',
  'nuova',
  'fresco',
  'fresca',
  'freschi',
  'fresche',
  'classico',
  'classica',
  'intero',
  'intera',
  'light',
  'zero',
  'carta',
  'sacco',
  'sacchi',
  'sacchetto',
  'sacchetti',
  'busta',
  'buste',
  'rotolo',
  'rotoli',
  'panno',
  'panni',
  'spugna',
  'spugne',
  'guanti',
  'pellicola',
  'vaschetta',
  'vaschette',
  'contenitore',
  'contenitori',
  'scatola',
  'scatole',
  'confezione',
  'confezioni',
  'spray',
  'detersivo',
  'detersivi',
  'detergente',
  'detergenti',
  'sapone',
  'saponi',
  'shampoo',
  'crema',
  'creme',
  'filetto',
  'filetti',
  'petto',
  'coscia',
  'cosce',
  'fesa',
  'trancio',
  'tranci',
  'macinato',
  'bistecca',
  'bistecche',
]);

const SEPARATE_GROUP_TRAILING_CONNECTORS = new Set([
  'di',
  'd',
  'da',
  'del',
  'della',
  'dello',
  'dei',
  'degli',
  'delle',
  'al',
  'alla',
  'allo',
  'ai',
  'agli',
  'alle',
  'con',
  'senza',
  'per',
  'in',
  'su',
  'e',
]);

function splitSeparateGroupWords(raw: string): string[] {
  return raw.trim().replace(/\s+/g, ' ').split(' ').filter(Boolean);
}

function foldSeparateGroupToken(word: string): string {
  return word
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

function capitalizeFirstChar(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

function isValidSingleWordGroupBase(foldedWord: string): boolean {
  if (!foldedWord) return false;
  if (/^\d+$/.test(foldedWord)) return false;
  if (foldedWord.length < 3 && foldedWord !== 'te') return false;
  if (SEPARATE_GROUP_AMBIGUOUS_SINGLE_BASES.has(foldedWord)) return false;
  return true;
}

function extractFormatCarrier(
  fmt: GroceryProductFormat,
  fallbackUnit: string
): GroceryVariantFormatPrice {
  const unitStr = (fmt.unit || fallbackUnit || '1 kg').trim().slice(0, 40);
  const cleanPlaces = sanitizeGroceryPlacePrices(
    fmt.placePrices,
    fmt.buyPlace,
    fmt.pricePlace ?? null
  );
  const buyPlace = cleanPlaces[0]?.place || sanitizeBuyPlaceToken(fmt.buyPlace);
  const pricePlace =
    cleanPlaces[0]?.price ?? sanitizeVariantPriceNum(fmt.pricePlace) ?? undefined;
  return {
    unit: unitStr,
    ...(fmt.packKg !== undefined ? { packKg: fmt.packKg } : {}),
    ...(fmt.packKgByStore ? { packKgByStore: fmt.packKgByStore } : {}),
    priceIns: sanitizeVariantPriceNum(fmt.priceIns),
    priceMd: sanitizeVariantPriceNum(fmt.priceMd),
    priceConad: sanitizeVariantPriceNum(fmt.priceConad),
    ...(buyPlace ? { buyPlace } : {}),
    ...(pricePlace !== undefined && pricePlace !== null ? { pricePlace } : {}),
    ...(cleanPlaces.length > 0 ? { placePrices: cleanPlaces } : {}),
  };
}

function summarizeVariantFormatsForRoot(
  variant: GroceryProductVariant,
  nonFood?: boolean,
  loose?: boolean,
  fallbackUnit = '1 kg'
): GroceryProductVariant {
  const fmts = variant.formats ?? [];
  if (fmts.length === 0) return variant;
  const tempProd: GroceryProduct = {
    id: '__tmp__',
    name: '__tmp__',
    category: 'Dispensa',
    unit: variant.unit || fallbackUnit,
    priceIns: null,
    priceMd: null,
    priceConad: null,
    inShoppingList: false,
    nonFood,
    loose,
    variants: [variant],
    activeVariantId: variant.id,
  };
  const view =
    fmts.length >= 2
      ? resolveGroceryProductBestFormatsView(tempProd, variant.id)
      : resolveGroceryProductVariantView(tempProd, variant.id, fmts[0].id);
  const cleanPlaces = sanitizeGroceryPlacePrices(
    view.placePrices,
    view.buyPlace,
    view.pricePlace ?? null
  );
  const buyPlace = cleanPlaces[0]?.place || sanitizeBuyPlaceToken(view.buyPlace);
  const pricePlace =
    cleanPlaces[0]?.price ?? sanitizeVariantPriceNum(view.pricePlace) ?? undefined;
  return {
    id: variant.id,
    label: variant.label,
    unit: view.unit || variant.unit || fallbackUnit,
    ...(view.packKg !== undefined ? { packKg: view.packKg } : {}),
    ...(view.packKgByStore ? { packKgByStore: view.packKgByStore } : {}),
    priceIns: sanitizeVariantPriceNum(view.priceIns),
    priceMd: sanitizeVariantPriceNum(view.priceMd),
    priceConad: sanitizeVariantPriceNum(view.priceConad),
    ...(buyPlace ? { buyPlace } : {}),
    ...(pricePlace !== undefined && pricePlace !== null ? { pricePlace } : {}),
    ...(cleanPlaces.length > 0 ? { placePrices: cleanPlaces } : {}),
    formats: fmts,
    ...(variant.formatPrices ? { formatPrices: variant.formatPrices } : {}),
    ...(variant.notes ? { notes: variant.notes } : {}),
  };
}

export function standaloneProductToGroceryVariant(
  source: Pick<
    GroceryProduct,
    | 'unit'
    | 'packKg'
    | 'packKgByStore'
    | 'priceIns'
    | 'priceMd'
    | 'priceConad'
    | 'buyPlace'
    | 'pricePlace'
    | 'placePrices'
    | 'formats'
    | 'notes'
    | 'nonFood'
    | 'loose'
  > & { name?: string; category?: string },
  variantLabel: string,
  existingVariantIds: Iterable<string> = []
): GroceryProductVariant {
  const capLabel =
    normalizeClassicVariantLabelForProduct(
      source.name,
      capitalizeFirstChar(variantLabel).slice(0, 40) || getDefaultClassicVariantLabel(source.name)
    ) || getDefaultClassicVariantLabel(source.name);
  const id = createGroceryVariantId(capLabel, existingVariantIds);
  const unitStr = (source.unit || '1 kg').trim().slice(0, 80);
  const cleanNotes =
    typeof source.notes === 'string' && source.notes.trim()
      ? source.notes.trim().slice(0, 120)
      : undefined;
  const cleanFormats = sanitizeGroceryProductFormats(
    source.formats,
    source.nonFood,
    source.loose,
    unitStr
  );

  if (cleanFormats.length > 0) {
    const formatPrices: Record<string, GroceryVariantFormatPrice> = {};
    for (const fmt of cleanFormats) {
      formatPrices[fmt.id] = extractFormatCarrier(fmt, unitStr);
    }
    return summarizeVariantFormatsForRoot(
      {
        id,
        label: capLabel,
        unit: unitStr,
        priceIns: null,
        priceMd: null,
        priceConad: null,
        formats: cleanFormats,
        formatPrices,
        ...(cleanNotes ? { notes: cleanNotes } : {}),
      },
      source.nonFood,
      source.loose,
      unitStr
    );
  }

  const cleanPlaces = sanitizeGroceryPlacePrices(
    source.placePrices,
    source.buyPlace,
    source.pricePlace ?? null
  );
  const buyPlace = cleanPlaces[0]?.place || sanitizeBuyPlaceToken(source.buyPlace);
  const pricePlace =
    cleanPlaces[0]?.price ?? sanitizeVariantPriceNum(source.pricePlace) ?? undefined;

  const isLiq =
    isLiquidUnit(unitStr) ||
    (source.name ? isLiquidGroceryProduct(source.name, source.category) : false);
  const canDeriveFormats =
    !source.nonFood && source.loose !== true && isDefaultMeasureUnit(unitStr);
  const cleanByStore = canDeriveFormats ? sanitizePackKgByStore(source.packKgByStore) : undefined;
  const fallbackPack = canDeriveFormats ? sanitizePackKg(source.packKg) : null;

  if (canDeriveFormats && (cleanByStore !== undefined || fallbackPack !== null)) {
    const groups = new Map<
      string,
      { label: string; packKg: number; supers: SupermarketId[] }
    >();
    const unknownSupers: SupermarketId[] = [];
    const superPriceMap: Record<SupermarketId, number | null> = {
      ins: sanitizeVariantPriceNum(source.priceIns),
      md: sanitizeVariantPriceNum(source.priceMd),
      conad: sanitizeVariantPriceNum(source.priceConad),
    };

    for (const sid of ['ins', 'conad', 'md'] as SupermarketId[]) {
      const kg = cleanByStore ? (cleanByStore[sid] ?? null) : fallbackPack;
      if (kg !== null && kg > 0) {
        const lbl = formatPackWeightLabel(kg, isLiq)?.replace(/\s+/g, '');
        if (lbl) {
          const key = lbl.toLowerCase();
          let grp = groups.get(key);
          if (!grp) {
            grp = { label: lbl, packKg: kg, supers: [] };
            groups.set(key, grp);
          }
          grp.supers.push(sid);
          continue;
        }
      }
      if (superPriceMap[sid] !== null) {
        unknownSupers.push(sid);
      }
    }

    if (groups.size > 0) {
      const usedFmtIds = new Set<string>();
      const rawFormats: GroceryProductFormat[] = [];
      const formatPrices: Record<string, GroceryVariantFormatPrice> = {};
      const putPlacesOnSingleKnown =
        groups.size === 1 && unknownSupers.length === 0;

      for (const grp of groups.values()) {
        const fmtId = createGroceryFormatId(grp.label, usedFmtIds);
        usedFmtIds.add(fmtId);
        const carrier: GroceryVariantFormatPrice = {
          unit: unitStr,
          packKg: grp.packKg,
          priceIns: grp.supers.includes('ins') ? superPriceMap.ins : null,
          priceMd: grp.supers.includes('md') ? superPriceMap.md : null,
          priceConad: grp.supers.includes('conad') ? superPriceMap.conad : null,
          ...(putPlacesOnSingleKnown && buyPlace ? { buyPlace } : {}),
          ...(putPlacesOnSingleKnown && pricePlace !== undefined ? { pricePlace } : {}),
          ...(putPlacesOnSingleKnown && cleanPlaces.length > 0
            ? { placePrices: cleanPlaces }
            : {}),
        };
        rawFormats.push({ id: fmtId, label: grp.label, ...carrier });
        formatPrices[fmtId] = carrier;
      }

      const needsUnknownForPlaces = !putPlacesOnSingleKnown && cleanPlaces.length > 0;
      if (unknownSupers.length > 0 || needsUnknownForPlaces) {
        const unkId = createGroceryFormatId(UNKNOWN_GROCERY_FORMAT_LABEL, usedFmtIds);
        usedFmtIds.add(unkId);
        const carrier: GroceryVariantFormatPrice = {
          unit: unitStr,
          priceIns: unknownSupers.includes('ins') ? superPriceMap.ins : null,
          priceMd: unknownSupers.includes('md') ? superPriceMap.md : null,
          priceConad: unknownSupers.includes('conad') ? superPriceMap.conad : null,
          ...(buyPlace ? { buyPlace } : {}),
          ...(pricePlace !== undefined ? { pricePlace } : {}),
          ...(cleanPlaces.length > 0 ? { placePrices: cleanPlaces } : {}),
        };
        rawFormats.push({ id: unkId, label: UNKNOWN_GROCERY_FORMAT_LABEL, ...carrier });
        formatPrices[unkId] = carrier;
      }

      const derivedCleanFormats = sanitizeGroceryProductFormats(
        rawFormats,
        source.nonFood,
        source.loose,
        unitStr
      );
      if (derivedCleanFormats.length > 0) {
        const syncedFormatPrices: Record<string, GroceryVariantFormatPrice> = {};
        for (const df of derivedCleanFormats) {
          syncedFormatPrices[df.id] = formatPrices[df.id] ?? extractFormatCarrier(df, unitStr);
        }
        return summarizeVariantFormatsForRoot(
          {
            id,
            label: capLabel,
            unit: unitStr,
            priceIns: null,
            priceMd: null,
            priceConad: null,
            formats: derivedCleanFormats,
            formatPrices: syncedFormatPrices,
            ...(cleanNotes ? { notes: cleanNotes } : {}),
          },
          source.nonFood,
          source.loose,
          unitStr
        );
      }
    }
  }

  return {
    id,
    label: capLabel,
    unit: unitStr,
    ...(source.packKg !== undefined && source.packKg !== null ? { packKg: source.packKg } : {}),
    ...(source.packKgByStore ? { packKgByStore: source.packKgByStore } : {}),
    priceIns: sanitizeVariantPriceNum(source.priceIns),
    priceMd: sanitizeVariantPriceNum(source.priceMd),
    priceConad: sanitizeVariantPriceNum(source.priceConad),
    ...(buyPlace ? { buyPlace } : {}),
    ...(pricePlace !== undefined && pricePlace !== null ? { pricePlace } : {}),
    ...(cleanPlaces.length > 0 ? { placePrices: cleanPlaces } : {}),
    ...(cleanNotes ? { notes: cleanNotes } : {}),
  };
}

function mergeTwoCarriersPreferIncoming(
  base: GroceryVariantFormatPrice,
  incoming: GroceryVariantFormatPrice,
  fallbackUnit: string
): GroceryVariantFormatPrice {
  const unitStr = incoming.unit || base.unit || fallbackUnit;
  const basePlaces = getGroceryPlacePrices({ nonFood: true, ...base });
  const incPlaces = getGroceryPlacePrices({ nonFood: true, ...incoming });
  const mergedPlacesMap = new Map<string, { place: string; price: number }>();
  for (const pp of basePlaces) {
    mergedPlacesMap.set(pp.place.trim().toLowerCase(), pp);
  }
  for (const pp of incPlaces) {
    mergedPlacesMap.set(pp.place.trim().toLowerCase(), pp);
  }
  const mergedPlaces = sanitizeGroceryPlacePrices(Array.from(mergedPlacesMap.values()));

  const byStore: Partial<Record<SupermarketId, number>> = {};
  for (const sid of ['ins', 'md', 'conad'] as SupermarketId[]) {
    const pk =
      incoming.packKgByStore?.[sid] ??
      incoming.packKg ??
      base.packKgByStore?.[sid] ??
      base.packKg;
    if (pk !== undefined && pk !== null) byStore[sid] = pk;
  }
  const cleanByStore = sanitizePackKgByStore(byStore);
  const storeVals = cleanByStore
    ? (['ins', 'md', 'conad'] as SupermarketId[])
        .map((s) => cleanByStore[s])
        .filter((v): v is number => v !== undefined)
    : [];
  const uniformPack =
    storeVals.length === 3 && new Set(storeVals).size === 1 ? storeVals[0] : undefined;
  const fallbackPack =
    uniformPack ??
    (cleanByStore ? undefined : incoming.packKg ?? base.packKg);

  return {
    unit: unitStr,
    ...(fallbackPack !== undefined ? { packKg: fallbackPack } : {}),
    ...(cleanByStore && uniformPack === undefined ? { packKgByStore: cleanByStore } : {}),
    priceIns: incoming.priceIns !== null ? incoming.priceIns : base.priceIns,
    priceMd: incoming.priceMd !== null ? incoming.priceMd : base.priceMd,
    priceConad: incoming.priceConad !== null ? incoming.priceConad : base.priceConad,
    ...(mergedPlaces[0]?.place ? { buyPlace: mergedPlaces[0].place } : {}),
    ...(mergedPlaces[0]?.price !== undefined ? { pricePlace: mergedPlaces[0].price } : {}),
    ...(mergedPlaces.length > 0 ? { placePrices: mergedPlaces } : {}),
  };
}

function mergeIncomingVariantIntoExistingVariant(
  existing: GroceryProductVariant,
  incoming: GroceryProductVariant,
  nonFood?: boolean,
  loose?: boolean,
  fallbackUnit = '1 kg'
): GroceryProductVariant {
  const unitStr = incoming.unit || existing.unit || fallbackUnit;
  const existingFmts = Array.isArray(existing.formats) ? [...existing.formats] : [];
  const incomingFmts = Array.isArray(incoming.formats) ? [...incoming.formats] : [];
  const notes = incoming.notes || existing.notes;

  if (existingFmts.length === 0 && incomingFmts.length === 0) {
    const mergedCarrier = mergeTwoCarriersPreferIncoming(existing, incoming, unitStr);
    return {
      id: existing.id,
      label: existing.label,
      ...mergedCarrier,
      ...(Array.isArray(existing.formats) ? { formats: [] } : {}),
      ...(notes ? { notes } : {}),
    };
  }

  let workingFmts: GroceryProductFormat[] = existingFmts.map((f) => ({ ...f }));
  const workingFp: Record<string, GroceryVariantFormatPrice> = {
    ...(existing.formatPrices || {}),
  };

  if (existingFmts.length === 0 && incomingFmts.length > 0) {
    // Preserve existing standalone prices in '?' format if incoming brings explicit weight formats
    const hasExistingPrices =
      existing.priceIns !== null ||
      existing.priceMd !== null ||
      existing.priceConad !== null ||
      (existing.placePrices && existing.placePrices.length > 0);
    if (hasExistingPrices) {
      const unkFmt: GroceryProductFormat = {
        id: createGroceryFormatId(
          UNKNOWN_GROCERY_FORMAT_LABEL,
          incomingFmts.map((f) => f.id)
        ),
        label: UNKNOWN_GROCERY_FORMAT_LABEL,
        unit: existing.unit || unitStr,
        priceIns: existing.priceIns ?? null,
        priceMd: existing.priceMd ?? null,
        priceConad: existing.priceConad ?? null,
        ...(existing.buyPlace ? { buyPlace: existing.buyPlace } : {}),
        ...(existing.pricePlace !== undefined ? { pricePlace: existing.pricePlace } : {}),
        ...(existing.placePrices ? { placePrices: existing.placePrices } : {}),
      };
      workingFmts.push(unkFmt);
      workingFp[unkFmt.id] = extractFormatCarrier(unkFmt, unitStr);
    }
  }

  const formatsToMerge =
    incomingFmts.length > 0
      ? incomingFmts
      : [
          {
            id: 'unknown',
            label: UNKNOWN_GROCERY_FORMAT_LABEL,
            ...mergeTwoCarriersPreferIncoming(
              {
                unit: unitStr,
                priceIns: null,
                priceMd: null,
                priceConad: null,
              },
              incoming,
              unitStr
            ),
          } as GroceryProductFormat,
        ];

  for (const incFmt of formatsToMerge) {
    const incCarrier = incoming.formatPrices?.[incFmt.id] ?? extractFormatCarrier(incFmt, unitStr);
    const incKg = incFmt.packKg ?? parseVariantFormatPackKg(incFmt.label);
    const matchedIdx = workingFmts.findIndex((ef) => {
      if (isUnknownGroceryFormatLabel(ef.label) && isUnknownGroceryFormatLabel(incFmt.label)) {
        return true;
      }
      if (ef.label.trim().toLowerCase() === incFmt.label.trim().toLowerCase()) {
        return true;
      }
      if (incKg !== null && !isUnknownGroceryFormatLabel(ef.label)) {
        const efKg = ef.packKg ?? parseVariantFormatPackKg(ef.label);
        if (efKg !== null && Math.abs(efKg - incKg) < 0.0005) return true;
      }
      return false;
    });

    if (matchedIdx >= 0) {
      const targetFmt = workingFmts[matchedIdx];
      const baseCarrier = workingFp[targetFmt.id] ?? extractFormatCarrier(targetFmt, unitStr);
      const mergedCarrier = mergeTwoCarriersPreferIncoming(baseCarrier, incCarrier, unitStr);
      workingFp[targetFmt.id] = mergedCarrier;
      workingFmts[matchedIdx] = {
        ...targetFmt,
        ...mergedCarrier,
      };
    } else {
      const newFmtId = createGroceryFormatId(
        incFmt.label,
        workingFmts.map((f) => f.id)
      );
      const addedFmt: GroceryProductFormat = {
        ...incFmt,
        id: newFmtId,
      };
      workingFmts.push(addedFmt);
      workingFp[newFmtId] = incCarrier;
    }
  }

  workingFmts = sanitizeGroceryProductFormats(workingFmts, nonFood, loose, unitStr);
  return summarizeVariantFormatsForRoot(
    {
      id: existing.id,
      label: existing.label,
      unit: unitStr,
      priceIns: null,
      priceMd: null,
      priceConad: null,
      formats: workingFmts,
      formatPrices: workingFp,
      ...(notes ? { notes } : {}),
    },
    nonFood,
    loose,
    unitStr
  );
}

function buildProductSummaryFromVariants(
  baseMeta: Pick<
    GroceryProduct,
    'name' | 'category' | 'unit' | 'inShoppingList' | 'nonFood' | 'loose' | 'notes' | 'photoDataUrl'
  >,
  variants: GroceryProductVariant[],
  activeVariantId?: string
): Omit<GroceryProduct, 'id'> {
  const unitStr = (baseMeta.unit || variants[0]?.unit || '1 kg').trim().slice(0, 80);
  const hasPerVariantFormats = variants.some((v) => Array.isArray(v.formats));
  const cleanVariants = hasPerVariantFormats
    ? variants.map((v) => (Array.isArray(v.formats) ? v : { ...v, formats: [] }))
    : variants;
  const resolvedVarId =
    activeVariantId && cleanVariants.some((v) => v.id === activeVariantId)
      ? activeVariantId
      : cleanVariants[0]?.id;
  const activeVarFormats = getVariantFormats({ variants: cleanVariants }, resolvedVarId);
  const resolvedFmtId =
    activeVarFormats.length === 1 ? activeVarFormats[0].id : undefined;

  const draft: GroceryProduct = {
    id: '__merged__',
    name: baseMeta.name,
    category: baseMeta.category,
    unit: unitStr,
    priceIns: null,
    priceMd: null,
    priceConad: null,
    inShoppingList: Boolean(baseMeta.inShoppingList),
    nonFood: baseMeta.nonFood,
    loose: baseMeta.loose,
    variants: cleanVariants,
    activeVariantId: resolvedVarId,
    ...(resolvedFmtId ? { activeFormatId: resolvedFmtId } : {}),
  };

  const primaryView =
    activeVarFormats.length >= 2
      ? resolveGroceryProductBestFormatsView(draft, resolvedVarId)
      : resolveGroceryProductVariantView(draft, resolvedVarId, resolvedFmtId);

  return {
    name: baseMeta.name,
    category: baseMeta.category,
    unit: primaryView.unit || unitStr,
    ...(primaryView.packKg !== undefined ? { packKg: primaryView.packKg } : {}),
    ...(primaryView.packKgByStore ? { packKgByStore: primaryView.packKgByStore } : {}),
    priceIns: primaryView.priceIns ?? null,
    priceMd: primaryView.priceMd ?? null,
    priceConad: primaryView.priceConad ?? null,
    inShoppingList: Boolean(baseMeta.inShoppingList),
    ...(baseMeta.nonFood ? { nonFood: true } : {}),
    ...(baseMeta.loose !== undefined ? { loose: baseMeta.loose } : {}),
    ...(primaryView.buyPlace ? { buyPlace: primaryView.buyPlace } : {}),
    ...(primaryView.pricePlace !== undefined && primaryView.pricePlace !== null
      ? { pricePlace: primaryView.pricePlace }
      : {}),
    ...(primaryView.placePrices && primaryView.placePrices.length > 0
      ? { placePrices: primaryView.placePrices }
      : {}),
    variants: cleanVariants,
    ...(resolvedVarId ? { activeVariantId: resolvedVarId } : {}),
    ...(resolvedFmtId ? { activeFormatId: resolvedFmtId } : {}),
    ...(baseMeta.notes ? { notes: baseMeta.notes } : {}),
    ...(baseMeta.photoDataUrl ? { photoDataUrl: baseMeta.photoDataUrl } : {}),
  };
}

export interface SeparateModeGroupAbsorbedProduct {
  sourceId: string;
  assignedVariantId: string;
  sourceFormats: GroceryProductFormat[];
}

export interface SeparateModeGroupMergePlan {
  targetProductId: string;
  targetWasGrouped: boolean;
  targetConvertedFromStandalone?: {
    assignedVariantId: string;
    sourceFormats: GroceryProductFormat[];
  };
  incomingAssignedVariantId: string;
  incomingVariantLabel: string;
  incomingFormats: GroceryProductFormat[];
  absorbedProducts: SeparateModeGroupAbsorbedProduct[];
  mergedPayload: Omit<GroceryProduct, 'id'>;
}

export function buildSeparateModeGroupMergePlan(params: {
  products: GroceryProduct[];
  incomingPayload: Omit<GroceryProduct, 'id'>;
  editingId?: string | null;
}): SeparateModeGroupMergePlan | null {
  const { products, incomingPayload, editingId } = params;
  if ((incomingPayload.variants?.length ?? 0) > 0) return null;

  const incomingName = (incomingPayload.name || '').trim().replace(/\s+/g, ' ');
  const incomingWords = splitSeparateGroupWords(incomingName);
  if (incomingWords.length === 0) return null;

  const incomingCat = normalizeGroceryCategory(incomingPayload.category, incomingName);
  const incomingNonFood = Boolean(incomingPayload.nonFood);
  const incomingFormats = sanitizeGroceryProductFormats(
    incomingPayload.formats,
    incomingNonFood,
    incomingPayload.loose,
    incomingPayload.unit
  );

  // Priority 1: Match an existing grouped product (variants >= 1) whose name is a strict word-prefix
  let matchedGrouped: { product: GroceryProduct; prefixLen: number; suffix: string } | null = null;
  for (const prod of products) {
    if (editingId && prod.id === editingId) continue;
    if ((prod.variants?.length ?? 0) === 0) continue;
    if (Boolean(prod.nonFood) !== incomingNonFood) continue;
    if (normalizeGroceryCategory(prod.category, prod.name) !== incomingCat) continue;

    const pWords = splitSeparateGroupWords(prod.name);
    if (pWords.length === 0 || incomingWords.length <= pWords.length) continue;

    let allMatch = true;
    for (let i = 0; i < pWords.length; i++) {
      if (foldSeparateGroupToken(pWords[i]) !== foldSeparateGroupToken(incomingWords[i])) {
        allMatch = false;
        break;
      }
    }
    if (!allMatch) continue;

    const suffix = incomingWords.slice(pWords.length).join(' ').trim();
    if (!suffix || suffix.length > 40) continue;

    if (!matchedGrouped || pWords.length > matchedGrouped.prefixLen) {
      matchedGrouped = { product: prod, prefixLen: pWords.length, suffix };
    }
  }

  if (matchedGrouped) {
    const targetProd = matchedGrouped.product;
    const existingVars = [...(targetProd.variants ?? [])];
    const usedVarIds = new Set(existingVars.map((v) => v.id));
    const capSuffix = capitalizeFirstChar(matchedGrouped.suffix);
    const existingIdx = existingVars.findIndex(
      (v) => v.label.trim().toLowerCase() === capSuffix.toLowerCase()
    );

    const candidateVar = standaloneProductToGroceryVariant(
      incomingPayload,
      capSuffix,
      usedVarIds
    );

    let assignedVarId: string;
    let nextVariants: GroceryProductVariant[];
    if (existingIdx >= 0) {
      const mergedVar = mergeIncomingVariantIntoExistingVariant(
        existingVars[existingIdx],
        candidateVar,
        Boolean(targetProd.nonFood),
        targetProd.loose,
        targetProd.unit
      );
      assignedVarId = mergedVar.id;
      nextVariants = existingVars.map((v, idx) => (idx === existingIdx ? mergedVar : v));
    } else {
      assignedVarId = candidateVar.id;
      nextVariants = [...existingVars, candidateVar];
    }

    const absorbedProducts: SeparateModeGroupAbsorbedProduct[] = [];
    if (editingId) {
      const prevEdited = products.find((p) => p.id === editingId);
      absorbedProducts.push({
        sourceId: editingId,
        assignedVariantId: assignedVarId,
        sourceFormats: sanitizeGroceryProductFormats(
          prevEdited?.formats,
          incomingNonFood,
          incomingPayload.loose,
          prevEdited?.unit || incomingPayload.unit
        ),
      });
    }

    const mergedPayload = buildProductSummaryFromVariants(
      {
        name: targetProd.name,
        category: normalizeGroceryCategory(targetProd.category, targetProd.name),
        unit: targetProd.unit,
        inShoppingList: targetProd.inShoppingList,
        nonFood: targetProd.nonFood,
        loose: targetProd.loose ?? incomingPayload.loose,
        notes: targetProd.notes,
        photoDataUrl: targetProd.photoDataUrl || incomingPayload.photoDataUrl,
      },
      nextVariants,
      targetProd.activeVariantId || nextVariants[0]?.id
    );

    return {
      targetProductId: targetProd.id,
      targetWasGrouped: true,
      incomingAssignedVariantId: assignedVarId,
      incomingVariantLabel: capSuffix,
      incomingFormats,
      absorbedProducts,
      mergedPayload,
    };
  }

  // Priority 2: Pair with existing standalone product(s) sharing a valid common base prefix
  interface StandalonePrefixMatch {
    product: GroceryProduct;
    prefixLen: number;
    baseWords: string[];
    candLabel: string;
    inLabel: string;
    bothSuffixed: boolean;
  }

  let bestMatch: StandalonePrefixMatch | null = null;
  for (const prod of products) {
    if (editingId && prod.id === editingId) continue;
    if ((prod.variants?.length ?? 0) > 0) continue;
    if (Boolean(prod.nonFood) !== incomingNonFood) continue;
    if (normalizeGroceryCategory(prod.category, prod.name) !== incomingCat) continue;

    const cWords = splitSeparateGroupWords(prod.name);
    if (cWords.length === 0) continue;

    let prefixLen = 0;
    const minLen = Math.min(cWords.length, incomingWords.length);
    while (
      prefixLen < minLen &&
      foldSeparateGroupToken(cWords[prefixLen]) === foldSeparateGroupToken(incomingWords[prefixLen])
    ) {
      prefixLen++;
    }
    while (
      prefixLen > 0 &&
      SEPARATE_GROUP_TRAILING_CONNECTORS.has(foldSeparateGroupToken(incomingWords[prefixLen - 1]))
    ) {
      prefixLen--;
    }
    if (prefixLen === 0) continue;

    if (prefixLen === 1) {
      const foldedBase = foldSeparateGroupToken(incomingWords[0]);
      if (!isValidSingleWordGroupBase(foldedBase)) continue;
    }

    const cSuffix = cWords.slice(prefixLen).join(' ').trim();
    const inSuffix = incomingWords.slice(prefixLen).join(' ').trim();
    if (!cSuffix && !inSuffix) continue;
    if (cSuffix.length > 40 || inSuffix.length > 40) continue;
    if (cSuffix && inSuffix && cSuffix.toLowerCase() === inSuffix.toLowerCase()) continue;

    const bothSuffixed = Boolean(cSuffix && inSuffix);
    const defaultClassicLabel = getDefaultClassicVariantLabel(
      cWords.slice(0, prefixLen).join(' ')
    );
    const candLabel = capitalizeFirstChar(cSuffix || defaultClassicLabel);
    const inLabel = capitalizeFirstChar(inSuffix || defaultClassicLabel);
    if (candLabel.toLowerCase() === inLabel.toLowerCase()) continue;

    const candidateMatch: StandalonePrefixMatch = {
      product: prod,
      prefixLen,
      baseWords: cWords.slice(0, prefixLen),
      candLabel,
      inLabel,
      bothSuffixed,
    };

    if (
      !bestMatch ||
      candidateMatch.prefixLen > bestMatch.prefixLen ||
      (candidateMatch.prefixLen === bestMatch.prefixLen &&
        candidateMatch.bothSuffixed &&
        !bestMatch.bothSuffixed)
    ) {
      bestMatch = candidateMatch;
    }
  }

  if (!bestMatch) return null;

  const baseNormTokens = bestMatch.baseWords.map((w) => foldSeparateGroupToken(w));
  const baseName = capitalizeFirstChar(bestMatch.baseWords.join(' ')).slice(0, 80);
  const defaultBaseClassicLabel = getDefaultClassicVariantLabel(baseName);

  // Collect all standalone siblings sharing this exact base prefix
  const siblings: Array<{ product: GroceryProduct; label: string }> = [];
  for (const prod of products) {
    if (editingId && prod.id === editingId) continue;
    if ((prod.variants?.length ?? 0) > 0) continue;
    if (Boolean(prod.nonFood) !== incomingNonFood) continue;
    if (normalizeGroceryCategory(prod.category, prod.name) !== incomingCat) continue;

    const pWords = splitSeparateGroupWords(prod.name);
    if (pWords.length < baseNormTokens.length) continue;

    let sameBase = true;
    for (let i = 0; i < baseNormTokens.length; i++) {
      if (foldSeparateGroupToken(pWords[i]) !== baseNormTokens[i]) {
        sameBase = false;
        break;
      }
    }
    if (!sameBase) continue;

    const suffix = pWords.slice(baseNormTokens.length).join(' ').trim();
    if (suffix.length > 40) continue;
    siblings.push({
      product: prod,
      label: capitalizeFirstChar(suffix || defaultBaseClassicLabel),
    });
  }

  if (siblings.length === 0) return null;

  const primarySibling = siblings[0];
  const extraSiblings = siblings.slice(1);
  const usedIds = new Set<string>();
  const builtVariants: GroceryProductVariant[] = [];
  const labelToIdx = new Map<string, number>();

  const primaryVariant = standaloneProductToGroceryVariant(
    primarySibling.product,
    primarySibling.label,
    usedIds
  );
  usedIds.add(primaryVariant.id);
  builtVariants.push(primaryVariant);
  labelToIdx.set(primaryVariant.label.trim().toLowerCase(), 0);

  const absorbedProducts: SeparateModeGroupAbsorbedProduct[] = [];
  for (const extra of extraSiblings) {
    const extraVar = standaloneProductToGroceryVariant(extra.product, extra.label, usedIds);
    const key = extraVar.label.trim().toLowerCase();
    const dupIdx = labelToIdx.get(key);
    let assignedId = extraVar.id;
    if (dupIdx !== undefined) {
      const merged = mergeIncomingVariantIntoExistingVariant(
        builtVariants[dupIdx],
        extraVar,
        incomingNonFood,
        incomingPayload.loose,
        incomingPayload.unit
      );
      builtVariants[dupIdx] = merged;
      assignedId = merged.id;
    } else {
      usedIds.add(extraVar.id);
      labelToIdx.set(key, builtVariants.length);
      builtVariants.push(extraVar);
    }
    absorbedProducts.push({
      sourceId: extra.product.id,
      assignedVariantId: assignedId,
      sourceFormats: sanitizeGroceryProductFormats(
        extra.product.formats,
        Boolean(extra.product.nonFood),
        extra.product.loose,
        extra.product.unit
      ),
    });
  }

  const incomingVar = standaloneProductToGroceryVariant(
    incomingPayload,
    bestMatch.inLabel,
    usedIds
  );
  const incKey = incomingVar.label.trim().toLowerCase();
  const incDupIdx = labelToIdx.get(incKey);
  let incomingAssignedVariantId: string;
  if (incDupIdx !== undefined) {
    const merged = mergeIncomingVariantIntoExistingVariant(
      builtVariants[incDupIdx],
      incomingVar,
      incomingNonFood,
      incomingPayload.loose,
      incomingPayload.unit
    );
    builtVariants[incDupIdx] = merged;
    incomingAssignedVariantId = merged.id;
  } else {
    usedIds.add(incomingVar.id);
    builtVariants.push(incomingVar);
    incomingAssignedVariantId = incomingVar.id;
  }

  if (editingId) {
    const prevEdited = products.find((p) => p.id === editingId);
    absorbedProducts.push({
      sourceId: editingId,
      assignedVariantId: incomingAssignedVariantId,
      sourceFormats: sanitizeGroceryProductFormats(
        prevEdited?.formats,
        incomingNonFood,
        incomingPayload.loose,
        prevEdited?.unit || incomingPayload.unit
      ),
    });
  }

  const sharedPhoto =
    primarySibling.product.photoDataUrl ||
    extraSiblings.find((s) => Boolean(s.product.photoDataUrl))?.product.photoDataUrl ||
    incomingPayload.photoDataUrl;

  const mergedPayload = buildProductSummaryFromVariants(
    {
      name: baseName,
      category: incomingCat,
      unit: primarySibling.product.unit || incomingPayload.unit,
      inShoppingList: primarySibling.product.inShoppingList,
      nonFood: incomingNonFood || undefined,
      loose:
        primarySibling.product.loose !== undefined
          ? primarySibling.product.loose
          : incomingPayload.loose,
      photoDataUrl: sharedPhoto,
    },
    builtVariants,
    primaryVariant.id
  );

  return {
    targetProductId: primarySibling.product.id,
    targetWasGrouped: false,
    targetConvertedFromStandalone: {
      assignedVariantId: primaryVariant.id,
      sourceFormats: sanitizeGroceryProductFormats(
        primarySibling.product.formats,
        Boolean(primarySibling.product.nonFood),
        primarySibling.product.loose,
        primarySibling.product.unit
      ),
    },
    incomingAssignedVariantId,
    incomingVariantLabel: bestMatch.inLabel,
    incomingFormats,
    absorbedProducts,
    mergedPayload,
  };
}

export function removeVariantFromProductPayload(
  product: GroceryProduct,
  variantIdToRemove: string
): {
  remainingVariant?: GroceryProductVariant;
  collapsedToStandalone: boolean;
  updatedPayload: Omit<GroceryProduct, 'id'>;
} | null {
  const variants = product.variants ?? [];
  if (variants.length < 2) return null;
  const remaining = variants.filter((v) => v.id !== variantIdToRemove);
  if (remaining.length === 0 || remaining.length === variants.length) return null;

  if (remaining.length === 1) {
    const survivor = remaining[0];
    const survivorFormats = getVariantFormats(product, survivor).map((f) => {
      const fp = survivor.formatPrices?.[f.id];
      return fp ? { ...f, ...fp } : { ...f };
    });
    const standaloneName = /^classica$/i.test(survivor.label.trim())
      ? product.name
      : `${product.name} ${survivor.label}`.trim().slice(0, 80);

    const updatedBase: Omit<GroceryProduct, 'id'> = {
      name: standaloneName,
      category: product.category,
      unit: survivor.unit || product.unit,
      ...(survivor.packKg !== undefined ? { packKg: survivor.packKg } : {}),
      ...(survivor.packKgByStore ? { packKgByStore: survivor.packKgByStore } : {}),
      priceIns: survivor.priceIns ?? null,
      priceMd: survivor.priceMd ?? null,
      priceConad: survivor.priceConad ?? null,
      inShoppingList: product.inShoppingList,
      ...(product.nonFood ? { nonFood: true } : {}),
      ...(product.loose !== undefined ? { loose: product.loose } : {}),
      ...(survivor.buyPlace ? { buyPlace: survivor.buyPlace } : {}),
      ...(survivor.pricePlace !== undefined ? { pricePlace: survivor.pricePlace } : {}),
      ...(survivor.placePrices && survivor.placePrices.length > 0
        ? { placePrices: survivor.placePrices }
        : {}),
      ...(survivorFormats.length > 0
        ? {
            formats: survivorFormats,
            ...(survivorFormats.length === 1 ? { activeFormatId: survivorFormats[0].id } : {}),
          }
        : {}),
      ...(survivor.notes || product.notes
        ? { notes: (survivor.notes || product.notes || '').slice(0, 240) }
        : {}),
      ...(product.photoDataUrl ? { photoDataUrl: product.photoDataUrl } : {}),
    };
    return {
      remainingVariant: survivor,
      collapsedToStandalone: true,
      updatedPayload: updatedBase,
    };
  }

  return {
    collapsedToStandalone: false,
    updatedPayload: buildProductSummaryFromVariants(
      {
        name: product.name,
        category: product.category,
        unit: product.unit,
        inShoppingList: product.inShoppingList,
        nonFood: product.nonFood,
        loose: product.loose,
        notes: product.notes,
        photoDataUrl: product.photoDataUrl,
      },
      remaining,
      product.activeVariantId === variantIdToRemove ? remaining[0].id : product.activeVariantId
    ),
  };
}

export function createDefaultGroceryMeatFishState(): GroceryMeatFishState {
  return {
    butcherName: 'La Bottega della Carne',
    butcherPhone: '049 768049',
    butcherCadence: '1 mese e mezzo',
    butcherItems: [
      {
        id: 'bot_macinato_manzo_500',
        group: 'bottega',
        quantityLabel: '500g',
        name: 'Macinato manzo',
      },
      {
        id: 'bot_macinato_pollo_500',
        group: 'bottega',
        quantityLabel: '500g',
        name: 'Macinato pollo',
      },
      {
        id: 'bot_macinato_pollo_2kg',
        group: 'bottega',
        quantityLabel: '2kg',
        name: 'Macinato pollo',
      },
      {
        id: 'bot_cosce_pollo_4',
        group: 'bottega',
        quantityLabel: '4',
        name: 'Cosce di pollo aperte',
      },
      {
        id: 'bot_fette_petto_pollo_3kg',
        group: 'bottega',
        quantityLabel: '3kg',
        name: 'Fette di petti pollo',
      },
      {
        id: 'bot_spiedini_8',
        group: 'bottega',
        quantityLabel: '8',
        name: 'Spiedini',
        note: '4 peperone e 4 salvia',
      },
      {
        id: 'bot_svizzere_manzo_4',
        group: 'bottega',
        quantityLabel: '4 × 200g',
        name: 'Svizzere di manzo',
      },
      {
        id: 'bot_svizzere_pollo_8',
        group: 'bottega',
        quantityLabel: '8 × 150g',
        name: 'Svizzere di pollo',
      },
      {
        id: 'bot_spezzatino_1kg',
        group: 'bottega',
        quantityLabel: '1kg',
        name: 'Spezzatino',
        note: '500g manzo e 500g vitello',
      },
      {
        id: 'bot_straccetti_pollo_1kg',
        group: 'bottega',
        quantityLabel: '1kg',
        name: 'Straccetti di pollo',
        note: 'Faccio io a mano perché da 16 costa 18€',
        selfPrep: true,
      },
      {
        id: 'long_salsicce_suino_8',
        group: 'longato',
        quantityLabel: '8',
        name: 'Salsicce suino',
      },
      {
        id: 'long_salsicce_tacchino_10',
        group: 'longato',
        quantityLabel: '10',
        name: 'Salsicce di tacchino',
      },
    ],
    divisionItems: [
      {
        id: 'div_fette_petto_pollo',
        productLabel: 'Fette petto pollo',
        summary: '3 da 400g pranzi e 3 da 600g cene',
        bags: [
          {
            id: 'bag_pranzi_400',
            label: '3 × 400g · Pranzi (1,2 kg)',
          },
          {
            id: 'bag_cene_600',
            label: '3 × 600g · Cene (1,8 kg)',
          },
        ],
      },
    ],
    fishStoreName: 'Sapore di Mare',
    fishStoreLocation: 'Limena',
    fishItems: [],
    updatedAt: 0,
  };
}

function sanitizeMeatOrderGroup(raw: unknown): MeatOrderGroup {
  return raw === 'longato' ? 'longato' : 'bottega';
}

function sanitizeButcherItems(raw: unknown): ButcherOrderItem[] {
  if (!Array.isArray(raw)) return [];
  const out: ButcherOrderItem[] = [];
  const seen = new Set<string>();
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Partial<ButcherOrderItem>;
    const name = typeof obj.name === 'string' ? obj.name.trim().slice(0, 80) : '';
    const quantityLabel =
      typeof obj.quantityLabel === 'string' ? obj.quantityLabel.trim().slice(0, 32) : '';
    if (!name) continue;
    const rawId = typeof obj.id === 'string' ? obj.id.trim().slice(0, 48) : '';
    const id = rawId || `meat_${out.length + 1}_${name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`.slice(0, 48);
    if (seen.has(id)) continue;
    seen.add(id);
    const note = typeof obj.note === 'string' && obj.note.trim() ? obj.note.trim().slice(0, 140) : undefined;
    out.push({
      id,
      group: sanitizeMeatOrderGroup(obj.group),
      name,
      quantityLabel: quantityLabel || '1',
      ...(note ? { note } : {}),
      ...(obj.checked ? { checked: true } : {}),
      ...(obj.selfPrep ? { selfPrep: true } : {}),
    });
    if (out.length >= 80) break;
  }
  return out;
}

function sanitizeDivisionBags(raw: unknown): FreezerDivisionBag[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  const out: FreezerDivisionBag[] = [];
  const seen = new Set<string>();
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Partial<FreezerDivisionBag>;
    const label = typeof obj.label === 'string' ? obj.label.trim().slice(0, 80) : '';
    if (!label) continue;
    const rawId = typeof obj.id === 'string' ? obj.id.trim().slice(0, 48) : '';
    const id = rawId || `bag_${out.length + 1}`;
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({
      id,
      label,
      ...(obj.checked ? { checked: true } : {}),
    });
    if (out.length >= 20) break;
  }
  return out.length > 0 ? out : undefined;
}

function sanitizeDivisionItems(raw: unknown): FreezerDivisionItem[] {
  if (!Array.isArray(raw)) return [];
  const out: FreezerDivisionItem[] = [];
  const seen = new Set<string>();
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Partial<FreezerDivisionItem>;
    const productLabel =
      typeof obj.productLabel === 'string' ? obj.productLabel.trim().slice(0, 80) : '';
    const summary = typeof obj.summary === 'string' ? obj.summary.trim().slice(0, 140) : '';
    if (!productLabel || !summary) continue;
    const rawId = typeof obj.id === 'string' ? obj.id.trim().slice(0, 48) : '';
    const id = rawId || `div_${out.length + 1}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const bags = sanitizeDivisionBags(obj.bags);
    out.push({
      id,
      productLabel,
      summary,
      ...(bags ? { bags } : {}),
    });
    if (out.length >= 25) break;
  }
  return out;
}

function sanitizeFishItems(raw: unknown): FishStoreItem[] {
  if (!Array.isArray(raw)) return [];
  const out: FishStoreItem[] = [];
  const seen = new Set<string>();
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Partial<FishStoreItem>;
    const name = typeof obj.name === 'string' ? obj.name.trim().slice(0, 80) : '';
    if (!name) continue;
    const rawId = typeof obj.id === 'string' ? obj.id.trim().slice(0, 48) : '';
    const id = rawId || `fish_${out.length + 1}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const quantityLabel =
      typeof obj.quantityLabel === 'string' && obj.quantityLabel.trim()
        ? obj.quantityLabel.trim().slice(0, 32)
        : undefined;
    const note = typeof obj.note === 'string' && obj.note.trim() ? obj.note.trim().slice(0, 140) : undefined;
    const priceEur =
      typeof obj.priceEur === 'number' && Number.isFinite(obj.priceEur) && obj.priceEur >= 0
        ? Number(obj.priceEur.toFixed(2))
        : undefined;
    out.push({
      id,
      name,
      ...(quantityLabel ? { quantityLabel } : {}),
      ...(note ? { note } : {}),
      toBuy: true,
      ...(obj.checked ? { checked: true } : {}),
      ...(priceEur !== undefined ? { priceEur } : {}),
    });
    if (out.length >= 80) break;
  }
  return out;
}

export function sanitizeGroceryMeatFishState(
  raw: Partial<GroceryMeatFishState> | null | undefined
): GroceryMeatFishState {
  const defaults = createDefaultGroceryMeatFishState();
  if (!raw || typeof raw !== 'object') return defaults;
  const butcherName =
    typeof raw.butcherName === 'string' && raw.butcherName.trim()
      ? raw.butcherName.trim().slice(0, 80)
      : defaults.butcherName;
  const butcherPhone =
    typeof raw.butcherPhone === 'string' && raw.butcherPhone.trim()
      ? raw.butcherPhone.trim().slice(0, 32)
      : defaults.butcherPhone;
  const butcherCadence =
    typeof raw.butcherCadence === 'string' && raw.butcherCadence.trim()
      ? raw.butcherCadence.trim().slice(0, 48)
      : defaults.butcherCadence;
  const lastButcherOrderDate =
    typeof raw.lastButcherOrderDate === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(raw.lastButcherOrderDate.trim())
      ? raw.lastButcherOrderDate.trim()
      : undefined;
  const butcherItems = Array.isArray(raw.butcherItems)
    ? sanitizeButcherItems(raw.butcherItems)
    : defaults.butcherItems;
  const divisionItems = Array.isArray(raw.divisionItems)
    ? sanitizeDivisionItems(raw.divisionItems)
    : defaults.divisionItems;
  const fishStoreName =
    typeof raw.fishStoreName === 'string' && raw.fishStoreName.trim()
      ? raw.fishStoreName.trim().slice(0, 80)
      : defaults.fishStoreName;
  const fishStoreLocation =
    typeof raw.fishStoreLocation === 'string' && raw.fishStoreLocation.trim()
      ? raw.fishStoreLocation.trim().slice(0, 60)
      : defaults.fishStoreLocation;
  const fishStorePhone =
    typeof raw.fishStorePhone === 'string' && raw.fishStorePhone.trim()
      ? raw.fishStorePhone.trim().slice(0, 32)
      : undefined;
  const fishStoreNotes =
    typeof raw.fishStoreNotes === 'string' && raw.fishStoreNotes.trim()
      ? raw.fishStoreNotes.trim().slice(0, 180)
      : undefined;
  const fishItems = Array.isArray(raw.fishItems) ? sanitizeFishItems(raw.fishItems) : [];
  const updatedAt =
    typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt) && raw.updatedAt > 0
      ? Math.round(raw.updatedAt)
      : 0;

  return {
    butcherName,
    butcherPhone,
    butcherCadence,
    ...(lastButcherOrderDate ? { lastButcherOrderDate } : {}),
    butcherItems,
    divisionItems,
    fishStoreName,
    fishStoreLocation,
    ...(fishStorePhone ? { fishStorePhone } : {}),
    ...(fishStoreNotes ? { fishStoreNotes } : {}),
    fishItems,
    updatedAt,
  };
}

export function parseGroceryMeatFishDoc(
  data?: Record<string, unknown> | null
): GroceryMeatFishState | null {
  if (!data || typeof data.manualExtractText !== 'string') return null;
  try {
    const parsed = JSON.parse(data.manualExtractText) as Partial<GroceryMeatFishState>;
    if (!parsed || typeof parsed !== 'object') return null;
    return sanitizeGroceryMeatFishState(parsed);
  } catch {
    return null;
  }
}

export function buildGroceryMeatFishFirestorePayload(
  ownerId: string,
  state: GroceryMeatFishState,
  createdAt: unknown
): Record<string, unknown> {
  const clean = sanitizeGroceryMeatFishState(state);
  const updatedAt = clean.updatedAt > 0 ? clean.updatedAt : Date.now();
  const payloadObj: GroceryMeatFishState = {
    ...clean,
    updatedAt,
  };
  let serialized = JSON.stringify(payloadObj);
  if (serialized.length > 12_000) {
    const trimmed: GroceryMeatFishState = {
      ...payloadObj,
      fishItems: payloadObj.fishItems.slice(0, 45),
      butcherItems: payloadObj.butcherItems.slice(0, 50),
    };
    serialized = JSON.stringify(trimmed);
  }
  return {
    ownerId: ownerId.slice(0, 128),
    name: 'Carne e Pesce',
    brand: 'spesa',
    model: 'meat_fish_v1',
    category: 'altro',
    room: SYSTEM_ROOM_GROCERY,
    familyWarranty: false,
    specs: JSON.stringify({
      updatedAt,
      butcher: clean.butcherItems.length,
      fish: clean.fishItems.length,
      fishToBuy: clean.fishItems.length,
    }).slice(0, 240),
    manualExtractText: serialized.slice(0, 12_000),
    createdAt,
  };
}

export function formatButcherOrderCopyText(
  state: GroceryMeatFishState,
  opts?: { includeSelfPrep?: boolean }
): string {
  const includeSelfPrep = opts?.includeSelfPrep ?? false;
  const bottegaItems = state.butcherItems.filter(
    (item) => item.group === 'bottega' && (includeSelfPrep || !item.selfPrep)
  );
  const longatoItems = state.butcherItems.filter(
    (item) => item.group === 'longato' && (includeSelfPrep || !item.selfPrep)
  );
  const lines: string[] = [
    `${state.butcherName}${state.butcherPhone ? ` (${state.butcherPhone})` : ''}`,
    `—— ${state.butcherCadence || '1 mese e mezzo'} ——`,
  ];
  for (const item of bottegaItems) {
    const qty = item.quantityLabel.trim();
    const note = item.note ? ` (${item.note})` : '';
    lines.push(`${qty ? `${qty} ` : ''}${item.name}${note}`);
  }
  if (longatoItems.length > 0) {
    lines.push('—— Longato ——');
    for (const item of longatoItems) {
      const qty = item.quantityLabel.trim();
      const note = item.note ? ` (${item.note})` : '';
      lines.push(`${qty ? `${qty} ` : ''}${item.name}${note}`);
    }
  }
  if (state.divisionItems.length > 0) {
    lines.push('—— Divisione ——');
    for (const div of state.divisionItems) {
      lines.push(`${div.productLabel}: ${div.summary}`);
    }
  }
  return lines.join('\n');
}

export function formatFishOrderCopyText(state: GroceryMeatFishState): string {
  const list = state.fishItems;
  const title = `${state.fishStoreName}${state.fishStoreLocation ? ` (${state.fishStoreLocation})` : ''}`;
  if (list.length === 0) return title;
  const lines = [title];
  for (const item of list) {
    const qty = item.quantityLabel ? `${item.quantityLabel} ` : '';
    const note = item.note ? ` (${item.note})` : '';
    lines.push(`- ${qty}${item.name}${note}`);
  }
  return lines.join('\n');
}

export interface ButcherCycleStatus {
  lastOrderDateIso: string;
  nextOrderDateIso: string;
  lastOrderIt: string;
  nextOrderIt: string;
  daysElapsed: number;
  daysRemaining: number;
  durationMonths: number;
  durationDays: number;
  isOrderedToday: boolean;
  isDueSoon: boolean;
  isDue: boolean;
}

export function parseButcherCadenceDuration(rawCadence?: string): {
  durationMonths: number;
  durationDays: number;
} {
  const clean = (rawCadence || '').trim().toLowerCase();
  if (!clean) return { durationMonths: 1, durationDays: 15 };

  if (/\b(?:1|un)\s*mes[ei]?\s+e\s+(?:mezzo|1\/2)\b/.test(clean)) {
    return { durationMonths: 1, durationDays: 15 };
  }

  const monthsHalfMatch = clean.match(/(\d+)\s*mes[ei]\s+e\s+(?:mezzo|1\/2)\b/);
  if (monthsHalfMatch) {
    const months = Math.max(0, Math.min(24, Number(monthsHalfMatch[1])));
    if (Number.isFinite(months) && months > 0) {
      return { durationMonths: months, durationDays: 15 };
    }
  }

  const monthsMatch = clean.match(/(\d+(?:[.,]\d+)?)\s*mes[ei]?\b/);
  if (monthsMatch) {
    const val = Number(monthsMatch[1].replace(',', '.'));
    if (Number.isFinite(val) && val > 0) {
      const whole = Math.min(24, Math.floor(val));
      const extraDays = Math.round((val - whole) * 30);
      return { durationMonths: whole, durationDays: extraDays };
    }
  }

  if (/\bun\s+mese\b/.test(clean)) {
    return { durationMonths: 1, durationDays: 0 };
  }

  const weeksMatch = clean.match(/(\d+)\s*settiman[ae]\b/);
  if (weeksMatch) {
    const weeks = Math.max(1, Math.min(52, Number(weeksMatch[1])));
    if (Number.isFinite(weeks)) {
      return { durationMonths: 0, durationDays: weeks * 7 };
    }
  }

  const daysMatch = clean.match(/(\d+)\s*(?:giorn[oi]|g)\b/);
  if (daysMatch) {
    const days = Math.max(1, Math.min(365, Number(daysMatch[1])));
    if (Number.isFinite(days)) {
      return { durationMonths: 0, durationDays: days };
    }
  }

  return { durationMonths: 1, durationDays: 15 };
}

function formatItShortDateFromIso(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function getTodayIsoLocal(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function computeButcherCycleStatus(
  state: Pick<GroceryMeatFishState, 'lastButcherOrderDate' | 'butcherCadence'>,
  todayIso?: string
): ButcherCycleStatus | null {
  const lastIso = (state.lastButcherOrderDate || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(lastIso)) return null;
  const [sy, sm, sd] = lastIso.split('-').map(Number);
  const startDt = new Date(sy, (sm || 1) - 1, sd || 1, 0, 0, 0, 0);
  if (Number.isNaN(startDt.getTime())) return null;

  const refIso =
    todayIso && /^\d{4}-\d{2}-\d{2}$/.test(todayIso) ? todayIso : getTodayIsoLocal();
  const [ty, tm, td] = refIso.split('-').map(Number);
  const todayDt = new Date(ty, (tm || 1) - 1, td || 1, 0, 0, 0, 0);

  const { durationMonths, durationDays } = parseButcherCadenceDuration(state.butcherCadence);
  const dueDt = new Date(startDt.getTime());
  if (durationMonths !== 0) {
    const origDay = dueDt.getDate();
    dueDt.setDate(1);
    dueDt.setMonth(dueDt.getMonth() + durationMonths);
    const maxDays = new Date(dueDt.getFullYear(), dueDt.getMonth() + 1, 0).getDate();
    dueDt.setDate(Math.min(origDay, maxDays));
  }
  if (durationDays !== 0) {
    dueDt.setDate(dueDt.getDate() + durationDays);
  }

  const nextOrderDateIso = `${dueDt.getFullYear()}-${String(dueDt.getMonth() + 1).padStart(2, '0')}-${String(dueDt.getDate()).padStart(2, '0')}`;
  const utcStart = Date.UTC(startDt.getFullYear(), startDt.getMonth(), startDt.getDate());
  const utcToday = Date.UTC(todayDt.getFullYear(), todayDt.getMonth(), todayDt.getDate());
  const utcDue = Date.UTC(dueDt.getFullYear(), dueDt.getMonth(), dueDt.getDate());

  const daysElapsed = Math.max(0, Math.round((utcToday - utcStart) / 86_400_000));
  const daysRemaining = Math.round((utcDue - utcToday) / 86_400_000);

  return {
    lastOrderDateIso: lastIso,
    nextOrderDateIso,
    lastOrderIt: formatItShortDateFromIso(lastIso),
    nextOrderIt: formatItShortDateFromIso(nextOrderDateIso),
    daysElapsed,
    daysRemaining,
    durationMonths,
    durationDays,
    isOrderedToday: lastIso === refIso,
    isDueSoon: daysRemaining > 0 && daysRemaining <= 3,
    isDue: daysRemaining <= 0,
  };
}




