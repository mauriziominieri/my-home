import { HomeArticleRecord, HomeDocumentCategory, HomeDocumentRecord } from '../types/home';
import { SYSTEM_ROOM_DOCUMENTS } from './documentVault';
import { parseItalianDateMs, parseItalianDateParts } from './billNaming';

export const RECURRING_DOCS_CONFIG_DOC_ID = 'doc_recurring_config_state';
export const RECURRING_REF_PREFIX = 'REC:';

export type RecurringCadence = 'annuale' | 'mensile' | 'richiesta';

export type BuiltinRecurringTemplateId =
  | 'giacenza_poste'
  | 'isee_inps'
  | 'giacenza_banca'
  | 'cedolino'
  | 'inps_estratto'
  | 'cu_cud'
  | 'fondo_pensione'
  | 'modello_730'
  | 'anpr_certificati';

export interface RecurringDocOverride {
  provider?: string;
  portalLabel?: string;
  portalUrl?: string;
  secondaryPortalLabel?: string;
  secondaryPortalUrl?: string;
  stepsText?: string;
  hidden?: boolean;
}

export interface CustomRecurringDocDefinition {
  id: string;
  title: string;
  subtitle?: string;
  cadence: RecurringCadence;
  provider: string;
  category: HomeDocumentCategory;
  portalLabel?: string;
  portalUrl?: string;
  stepsText?: string;
}

export interface RecurringDocumentsConfig {
  overrides: Record<string, RecurringDocOverride>;
  customTypes: CustomRecurringDocDefinition[];
}

export const DEFAULT_RECURRING_DOCS_CONFIG: RecurringDocumentsConfig = {
  overrides: {},
  customTypes: [],
};

export interface RecurringDocumentTemplate {
  id: string;
  title: string;
  shortLabel: string;
  subtitle: string;
  cadence: RecurringCadence;
  recommendedWhen: string;
  defaultProvider: string;
  defaultCategory: HomeDocumentCategory;
  defaultPortalLabel: string;
  defaultPortalUrl: string;
  secondaryPortalLabel?: string;
  secondaryPortalUrl?: string;
  defaultSteps: string[];
  defaultExpiryPolicy?: 'end_of_year' | 'six_months' | 'none';
  isBuiltIn: boolean;
}

export interface ResolvedRecurringTemplate {
  id: string;
  title: string;
  shortLabel: string;
  subtitle: string;
  cadence: RecurringCadence;
  cadenceLabel: string;
  recommendedWhen: string;
  provider: string;
  category: HomeDocumentCategory;
  portalLabel: string;
  portalUrl: string;
  secondaryPortalLabel?: string;
  secondaryPortalUrl?: string;
  steps: string[];
  defaultExpiryPolicy?: 'end_of_year' | 'six_months' | 'none';
  isBuiltIn: boolean;
  isCustomized: boolean;
  hidden: boolean;
}

export interface RecurringTemplateStatusSummary {
  template: ResolvedRecurringTemplate;
  matchedDocs: HomeDocumentRecord[];
  latestDoc: HomeDocumentRecord | null;
  latestYear: number | null;
  latestMonth: number | null;
  state: 'aggiornato' | 'da_produrre' | 'mancante' | 'opzionale';
  statusLabel: string;
}

export const ITALIAN_MONTHS = [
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

export const ITALIAN_MONTHS_SHORT = [
  'Gen',
  'Feb',
  'Mar',
  'Apr',
  'Mag',
  'Giu',
  'Lug',
  'Ago',
  'Set',
  'Ott',
  'Nov',
  'Dic',
];

const ITALIAN_MONTH_NAME_PATTERN =
  '(?:gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre|gen|feb|mar|apr|mag|giu|lug|ago|sett?|ott|nov|dic)';

function italianMonthTokenToNumber(token: string): number | null {
  const norm = token
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
  if (!norm) return null;
  if (norm === 'sett') return 9;
  for (let i = 0; i < ITALIAN_MONTHS.length; i++) {
    if (
      norm === ITALIAN_MONTHS[i].toLowerCase() ||
      norm === ITALIAN_MONTHS_SHORT[i].toLowerCase()
    ) {
      return i + 1;
    }
  }
  return null;
}

export type CedolinoHolder = 'maurizio' | 'roberta';

export function formatCedolinoHolderLabel(
  holder: CedolinoHolder | null | undefined
): string {
  if (holder === 'maurizio') return 'Maurizio';
  if (holder === 'roberta') return 'Roberta';
  return '';
}

export interface ParsedPayslipMetadata {
  isPayslip: boolean;
  holder: CedolinoHolder | null;
  year: number | null;
  month: number | null;
  monthName: string | null;
  specialTag: 'Tredicesima' | 'Quattordicesima' | null;
  provider: string;
  title: string;
  issueDate: string;
}

function normalizeAsciiLower(raw: string): string {
  return (raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function detectPayslipHolderFromText(
  textContent: string,
  fileName = ''
): CedolinoHolder | null {
  const normText = normalizeAsciiLower(textContent || '');
  const normFile = normalizeAsciiLower(fileName || '').replace(/[_-]+/g, ' ');

  let maurizioScore = 0;
  let robertaScore = 0;

  const scoreSegment = (seg: string, weights: { cf: number; full: number; surname: number; first: number }) => {
    if (!seg.trim()) return;
    if (/\bmnrmrz\d{2}[a-ehlmprst]\d{2}[a-z]\d{3}[a-z]\b/.test(seg) || /\bmnrmrz\d{2}/.test(seg)) {
      maurizioScore += weights.cf;
    }
    if (/\bdllrrt\d{2}[a-ehlmprst]\d{2}[a-z]\d{3}[a-z]\b/.test(seg) || /\bdllrrt\d{2}/.test(seg)) {
      robertaScore += weights.cf;
    }
    if (/\b(?:maurizio\s+minieri|minieri\s+maurizio)\b/.test(seg) || /mauminieri@/.test(seg)) {
      maurizioScore += weights.full;
    } else {
      if (/\bminieri\b/.test(seg)) maurizioScore += weights.surname;
      if (/\bmaurizio\b/.test(seg)) maurizioScore += weights.first;
    }

    if (
      /\b(?:roberta\s+dell[\s'’`]?angelo|dell[\s'’`]?angelo\s+roberta)\b/.test(seg) ||
      /dellangeloroberta@/.test(seg)
    ) {
      robertaScore += weights.full;
    } else {
      if (/\bdell[\s'’`]?angelo\b/.test(seg) || /\bdellangelo\b/.test(seg)) {
        robertaScore += weights.surname;
      }
      if (/\broberta\b/.test(seg)) robertaScore += weights.first;
    }
  };

  // 1. Nome file (segnale forte se esplicitamente salvato con nome o CF)
  scoreSegment(normFile, { cf: 12, full: 14, surname: 8, first: 8 });

  // 2. Maschera sezioni "familiari / coniuge a carico" per evitare falsi incrociati tra coniugi
  const textWithoutDependents = normText.replace(
    /(?:familiari|coniuge|figli|altri\s*familiari)\s*a\s*carico[^\n]*(?:\n[^\n]{0,140}){0,4}/g,
    ' '
  );

  // 3. Righe etichettate esplicitamente come dipendente / nominativo / intestatario
  const employeeLineRegex =
    /(?:dipendente|lavoratore|nominativo|intestatario|percipiente|cognome\s*(?:e|\/)?\s*nome|anagrafica(?:\s*dipendente)?)\s*[:\-–]?\s*([^\n]{3,110})/g;
  let empMatch: RegExpExecArray | null;
  while ((empMatch = employeeLineRegex.exec(textWithoutDependents)) !== null) {
    scoreSegment(empMatch[0], { cf: 14, full: 16, surname: 9, first: 8 });
  }

  // 4. Intestazione iniziale del cedolino (primi 2400 caratteri)
  scoreSegment(textWithoutDependents.slice(0, 2400), {
    cf: 14,
    full: 14,
    surname: 6,
    first: 5,
  });

  // 5. Corpo residuo (peso ridotto per fallback)
  if (textWithoutDependents.length > 2400) {
    scoreSegment(textWithoutDependents.slice(2400), {
      cf: 10,
      full: 8,
      surname: 3,
      first: 2,
    });
  }

  if (maurizioScore > robertaScore && maurizioScore >= 5) return 'maurizio';
  if (robertaScore > maurizioScore && robertaScore >= 5) return 'roberta';
  return null;
}

export function getCedolinoHolder(doc: {
  referenceCode?: string;
  title?: string;
  fileName?: string;
  notes?: string;
  provider?: string;
}): CedolinoHolder | null {
  const refHolder = parseCedolinoHolderFromRef(doc.referenceCode);
  if (refHolder) return refHolder;
  if (!isCedolinoDocument(doc)) return null;
  return detectPayslipHolderFromText(
    [doc.title, doc.notes, doc.provider].filter(Boolean).join('\n'),
    doc.fileName || ''
  );
}

/**
 * Risolve l'intestatario (Maurizio / Roberta) sia per i cedolini sia per i CU / CUD.
 */
export function resolveLavoroHolder(doc: {
  referenceCode?: string;
  title?: string;
  fileName?: string;
  notes?: string;
  provider?: string;
}): CedolinoHolder | null {
  const fromRefOrPayslip = getCedolinoHolder(doc);
  if (fromRefOrPayslip) return fromRefOrPayslip;
  return detectPayslipHolderFromText(
    [doc.title, doc.notes, doc.provider].filter(Boolean).join('\n'),
    doc.fileName || ''
  );
}

export function formatCedolinoTitle(params: {
  month?: number | null;
  year?: number | null;
  specialTag?: 'Tredicesima' | 'Quattordicesima' | null;
  holder?: CedolinoHolder | null;
}): string {
  const effectiveSpecialTag: 'Tredicesima' | 'Quattordicesima' | null =
    params.specialTag ??
    (params.month === 13 ? 'Tredicesima' : params.month === 14 ? 'Quattordicesima' : null);
  const monthName =
    params.month && params.month >= 1 && params.month <= 12
      ? ITALIAN_MONTHS[params.month - 1]
      : null;
  let base = 'Cedolino / Busta Paga';
  if (effectiveSpecialTag && params.year) {
    base = `Cedolino ${effectiveSpecialTag} ${params.year}`;
  } else if (effectiveSpecialTag) {
    base = `Cedolino ${effectiveSpecialTag}`;
  } else if (monthName && params.year) {
    base = `Cedolino ${monthName} ${params.year}`;
  } else if (params.year) {
    base = `Cedolino ${params.year}`;
  } else if (monthName) {
    base = `Cedolino ${monthName}`;
  }
  const holderLabel = formatCedolinoHolderLabel(params.holder);
  return (holderLabel ? `${base} · ${holderLabel}` : base).slice(0, 80);
}

/**
 * Rimuove il prefisso ridondante "Cedolino" / "Busta paga" e il suffisso finale
 * "· Maurizio" / "· Roberta" solo in visualizzazione (senza modificare il titolo salvato in Firestore).
 */
export function formatDisplayCedolinoTitle(rawTitle: string): string {
  const trimmed = (rawTitle || '').trim();
  if (!trimmed) return rawTitle;
  const stripped = trimmed
    .replace(
      /^(?:cedolin[oi](?:\s*\/\s*busta\s*paga)?|busta\s*paga|prospetto\s*paga)\s*[:\-–·/]?\s*/i,
      ''
    )
    .replace(/\s*[·\-–]\s*(?:Maurizio|Roberta)\s*$/i, '')
    .replace(/\s*\((?:Maurizio|Roberta)\)\s*$/i, '')
    .trim();
  if (!stripped) return trimmed;
  return stripped.charAt(0).toUpperCase() + stripped.slice(1);
}

/**
 * Abbrevia i prefissi lunghi "Certificazione Unica (CU / ex CUD)" / "CU / CUD" / "Modello CU"
 * in "CU" solo in visualizzazione (senza modificare il titolo salvato in Firestore).
 */
export function formatDisplayCuTitle(rawTitle: string): string {
  const trimmed = (rawTitle || '').trim();
  if (!trimmed) return rawTitle;
  const shortened = trimmed
    .replace(
      /^(?:certificazione\s+unica(?:\s*\(\s*(?:cu|cud)(?:\s*\/\s*(?:ex\s*)?cud)?\s*\))?|mod(?:ello|\.)?\s*cu(?:\s*\/\s*(?:ex\s*)?cud)?|cu\s*\/\s*(?:ex\s*)?cud|cud)\b/i,
      'CU'
    )
    .replace(/^CU\s*\(\s*(?:cu|cud)(?:\s*\/\s*(?:ex\s*)?cud)?\s*\)/i, 'CU')
    .replace(/^CU\s*\/\s*(?:ex\s*)?cud\b/i, 'CU')
    .replace(/\s*[·\-–]\s*(?:Maurizio|Roberta)\s*$/i, '')
    .replace(/\s*\((?:Maurizio|Roberta)\)\s*$/i, '')
    .replace(/^CU\s+/i, 'CU ')
    .trim();
  return shortened || trimmed;
}

/**
 * Rimuove suffissi societari finali (SPA, S.p.A., SRL, ecc.) solo in visualizzazione
 * per evitare troncamenti inutili sulle schede compatte.
 */
export function formatShortProviderLabel(rawProvider?: string): string {
  const trimmed = (rawProvider || '').trim();
  if (!trimmed) return '';
  const shortened = trimmed
    .replace(
      /[,.\s]+(?:s\.?\s*p\.?\s*a\.?|s\.?\s*r\.?\s*l\.?\s*s?\.?|s\.?\s*a\.?\s*s\.?|s\.?\s*n\.?\s*c\.?|s\.?\s*c\.?\s*a\.?\s*r\.?\s*l\.?|societ[aà]\s+per\s+azioni|societ[aà]\s+a\s+responsabilit[aà]\s+limitata)\.?\s*$/i,
      ''
    )
    .trim();
  return shortened || trimmed;
}

export function applyCedolinoHolderToTitle(
  currentTitle: string,
  holder: CedolinoHolder | null
): string {
  const cleaned = (currentTitle || '')
    .replace(/\s*[·\-–]\s*(?:Maurizio|Roberta)\s*$/i, '')
    .replace(/\s*\((?:Maurizio|Roberta)\)\s*$/i, '')
    .trim();
  const base = cleaned || 'Cedolino / Busta Paga';
  const holderLabel = formatCedolinoHolderLabel(holder);
  return (holderLabel ? `${base} · ${holderLabel}` : base).slice(0, 80);
}

export function looksLikeCertificazioneUnicaText(rawOrNorm: string): boolean {
  const hay = normalizeAsciiLower(rawOrNorm || '');
  if (!hay.trim()) return false;
  if (
    /\bcud\b|\bcu\s*20\d{2}\b|\bmodello\s*cu\b|\bmod\.?\s*cu\b/.test(hay) ||
    /certificazione\s+unica(?:\s*\d{4})?/.test(hay) ||
    /certificazione[\s\S]{0,160}?unica\s*20\d{2}/.test(hay) ||
    /art\.?\s*4[\s\S]{0,80}?d\.?\s*p\.?\s*r\.?\s*22\s*luglio\s*1998,?\s*n\.?\s*322/.test(hay) ||
    /certificazione\s*lavoro\s*dipendente,?\s*assimilati\s*ed\s*assistenza\s*fiscale/.test(hay) ||
    /trattamento\s*di\s*fine\s*rapporto,\s*altre\s*indennita\s*e\s*somme\s*soggette\s*a\s*tassazione\s*separata/.test(
      hay
    )
  ) {
    return true;
  }
  return false;
}

export interface ParsedCertificazioneUnicaMetadata {
  isCu: boolean;
  incomeYear: number | null;
  declarationYear: number | null;
  holder: CedolinoHolder | null;
  provider: string;
  issueDate: string;
  title: string;
}

const CU_HEADER_NOISE_REGEX =
  /^(?:certificazione|unica(?:\s*\d{4})?|dati\s*(?:anagrafici|relativi|del\s*sostituto)|codice\s*fiscale|cognome(?:\s*o\s*denominazione)?|denominazione|nome|comune|provincia|cap\b|indirizzo|telefono|fax|e-?mail|pec\b|codice\s*(?:attivita|sede|comune)|domicilio\s*fiscale|sesso|data\s*di\s*nascita|eventi\s*eccezionali|casi\s*particolari|stato\s*estero|\d+(?:\s+\d+)*)$/i;

export function formatSlashDateParts(day: number, month: number, year: number): string {
  if (day < 1 || day > 31 || month < 1 || month > 12 || year < 1990 || year > 2050) {
    return '';
  }
  return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
}

export function extractCertificazioneUnicaMetadata(
  textContent: string,
  fileName = '',
  opts?: {
    denseText?: string;
    metadataText?: string;
    pdfDate?: Date | null;
    fallbackDate?: Date | null;
    preferredHolder?: CedolinoHolder | null;
    existingProvider?: string;
  }
): ParsedCertificazioneUnicaMetadata {
  const combinedRaw = [textContent || '', opts?.denseText || ''].filter(Boolean).join('\n');
  const normText = normalizeAsciiLower(combinedRaw);
  const normMeta = normalizeAsciiLower(opts?.metadataText || '');
  const normFile = normalizeAsciiLower(fileName || '');
  const normAll = [normText, normMeta, normFile].filter(Boolean).join('\n');

  const isCu = looksLikeCertificazioneUnicaText(normAll);
  const holder =
    detectPayslipHolderFromText(combinedRaw, fileName) ?? opts?.preferredHolder ?? null;
  const holderLabel = formatCedolinoHolderLabel(holder);
  const currentYear = new Date().getFullYear();

  // 1. Income year ("RELATIVA ALL'ANNO 2025", "PERIODO D'IMPOSTA 2025", etc.)
  let declarationYear: number | null = null;
  const declMatch =
    normAll.match(/certificazione[\s\S]{0,160}?unica\s*(20[0-3]\d)/) ||
    normAll.match(/(?:modello\s*cu|mod\.?\s*cu)\s*(20[0-3]\d)/);
  if (declMatch) {
    declarationYear = Number(declMatch[1]);
  }

  let incomeYear: number | null = null;
  const explicitYearMatch =
    normAll.match(/relativa\s+all['’]?\s*anno\s*(20[0-3]\d)/) ||
    normAll.match(/periodo\s*d['’]?\s*imposta\s*[:\-]?\s*(20[0-3]\d)/) ||
    normAll.match(/redditi\s*(?:percepit[oi]\s*(?:nell['’]?\s*anno|nel)\s*|anno\s*)(20[0-3]\d)/) ||
    normAll.match(/anno\s*d['’]?\s*imposta\s*[:\-]?\s*(20[0-3]\d)/) ||
    normAll.match(/periodo\s*(?:di\s*lavoro\s*)?(?:dal\s*)?01[\/\-.]01[\/\-.](20[0-3]\d)/);
  if (explicitYearMatch) {
    incomeYear = Number(explicitYearMatch[1]);
  } else if (declarationYear && declarationYear >= 2005 && declarationYear <= currentYear + 1) {
    incomeYear = declarationYear - 1;
  } else {
    const domMatch = normAll.match(/domicilio\s*fiscale\s*all['’]?\s*1\s*\/\s*1\s*\/\s*(20[0-3]\d)/);
    if (domMatch) {
      incomeYear = Number(domMatch[1]);
    } else {
      const fnRedditi = normFile.match(/reddit[oi][_\-\s]*(20[0-3]\d)/);
      if (fnRedditi) {
        incomeYear = Number(fnRedditi[1]);
      } else {
        const fnCu =
          normFile.match(/(?:cu|cud)[_\-\s]*(?:cud[_\-\s]*)?(20[0-3]\d)/) ||
          normAll.match(/\b(?:cu|cud)\s*(20[0-3]\d)\b/);
        if (fnCu) {
          const y = Number(fnCu[1]);
          incomeYear = y >= currentYear ? y - 1 : y;
        }
      }
    }
  }

  // 2. Signature / Issue date ("DATA FIRMA DEL SOSTITUTO DI IMPOSTA -> giorno mese anno -> 10 03 2026")
  let issueDate = '';
  const rawLines = combinedRaw
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  for (let i = 0; i < rawLines.length; i++) {
    const lineAsc = normalizeAsciiLower(rawLines[i]);
    if (
      /data\s*(?:e\s*)?firma\s*(?:del\s*)?(?:sostituto|datore)|data\s*di\s*(?:rilascio|consegna|emissione)/.test(
        lineAsc
      )
    ) {
      const win = rawLines.slice(i, i + 4).join(' ');
      const slashOrSpace =
        win.match(/\b(0?[1-9]|[12]\d|3[01])[\/\-.](0?[1-9]|1[0-2])[\/\-.](20[0-3]\d)\b/) ||
        win.match(/\b(0?[1-9]|[12]\d|3[01])\s+(0?[1-9]|1[0-2])\s+(20[0-3]\d)\b/);
      if (slashOrSpace) {
        issueDate = formatSlashDateParts(
          Number(slashOrSpace[1]),
          Number(slashOrSpace[2]),
          Number(slashOrSpace[3])
        );
        if (issueDate) break;
      }
    }
  }
  if (!issueDate && opts?.pdfDate) {
    issueDate = formatSlashDateParts(
      opts.pdfDate.getDate(),
      opts.pdfDate.getMonth() + 1,
      opts.pdfDate.getFullYear()
    );
  }

  // 3. Employer / Sostituto d'imposta extraction (strictly BEFORE employee section!)
  let provider = '';
  const explicitExisting = (opts?.existingProvider || '').trim();
  if (
    explicitExisting &&
    !/^(?:casa|datore\s*di\s*lavoro(?:\s*\/\s*ad?e)?|agenzia\s*(?:delle\s*)?entrate|archivio|inps|fondo\s*pensione)$/i.test(
      explicitExisting
    ) &&
    !CU_HEADER_NOISE_REGEX.test(normalizeAsciiLower(explicitExisting))
  ) {
    provider = explicitExisting.slice(0, 80);
  }

  if (!provider) {
    const empIdx = rawLines.findIndex((l) =>
      /dati\s*relativi\s*al\s*dipendente|dati\s*del\s*percipiente/i.test(normalizeAsciiLower(l))
    );
    const sostitutoLines = rawLines.slice(0, empIdx > 0 ? empIdx : Math.min(rawLines.length, 45));
    const sostNorm = normalizeAsciiLower(sostitutoLines.join(' '));
    if (
      /\bnoipa\b|\bministero\s+(?:dell['’]?\s*)?istruzione|\bm\.?i\.?m\.?\b|\bmiur\b/.test(
        sostNorm
      )
    ) {
      provider = 'Ministero Istruzione e Merito (NoiPA)';
    } else {
      for (const line of sostitutoLines) {
        const lineNorm = normalizeAsciiLower(line);
        if (CU_HEADER_NOISE_REGEX.test(lineNorm)) continue;

        // Typical CU header row: "06656421002 INDRA ITALIA SPA" or "CF16 NOME AZIENDA"
        const cfCompanyMatch = line.match(
          /^\s*(?:\d{11}|[A-Z]{6}\d{2}[A-Z]\d{2}[A-Z]\d{3}[A-Z])\s+([A-Za-zÀ-ü0-9'.,&\-\/\s]{3,80})$/i
        );
        if (cfCompanyMatch?.[1]) {
          const cand = cfCompanyMatch[1].trim();
          if (!CU_HEADER_NOISE_REGEX.test(normalizeAsciiLower(cand)) && cand.length >= 3) {
            provider = cand.slice(0, 80);
            break;
          }
        }

        // Legal suffix company line inside sostituto header
        if (
          /\b(?:s\.?\s*p\.?\s*a\.?|s\.?\s*r\.?\s*l\.?\s*s?|s\.?\s*a\.?\s*s\.?|s\.?\s*n\.?\s*c\.?|s\.?\s*c\.?\s*a\.?\s*r\.?\s*l\.?|cooperativa|istituto\s+comprensivo)\b/i.test(
            line
          ) &&
          !/sostituto\s*d['’]?imposta|agenzia\s*entrate/i.test(lineNorm)
        ) {
          const cleaned = line
            .replace(/^\s*(?:\d{11}|[A-Z]{6}\d{2}[A-Z]\d{2}[A-Z]\d{3}[A-Z])\s+/i, '')
            .replace(/\b(?:codice\s*fiscale|p\.?\s*iva).*$/i, '')
            .trim();
          if (cleaned.length >= 3 && !CU_HEADER_NOISE_REGEX.test(normalizeAsciiLower(cleaned))) {
            provider = cleaned.slice(0, 80);
            break;
          }
        }
      }
    }
  }

  if (!provider) {
    provider = 'Datore di Lavoro / AdE';
  }

  const baseTitle = incomeYear
    ? `Certificazione Unica (CU) ${incomeYear}`
    : 'Certificazione Unica (CU)';
  const title = (holderLabel ? `${baseTitle} · ${holderLabel}` : baseTitle).slice(0, 80);

  return {
    isCu,
    incomeYear,
    declarationYear,
    holder,
    provider,
    issueDate,
    title,
  };
}

export function isCedolinoDocument(doc: {
  referenceCode?: string;
  title?: string;
  fileName?: string;
  notes?: string;
  provider?: string;
}): boolean {
  const ref = (doc.referenceCode || '').trim();
  const recId = parseRecurringDocumentRef(ref);
  if (recId === 'cedolino') return true;
  if (recId && recId !== 'cedolino') return false;
  if (/^(RES|AUTO|ART):/i.test(ref)) return false;

  const hay = [doc.title, doc.fileName, doc.provider, doc.notes]
    .filter(Boolean)
    .join(' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  if (!hay.trim()) return false;
  if (looksLikeCertificazioneUnicaText(hay) || /\b730\b/.test(hay)) {
    return false;
  }
  return /cedolin|busta\s*paga|buste\s*paga|statin[oi]\s*paga|foglio\s*paga|prospetto\s*(?:di\s*)?paga|libro\s*unico\s*(?:del\s*lavoro)?|noipa|\bstipendi[oi]\b/.test(
    hay
  );
}

export type OfficialCareerDocKind = 'inps_estratto' | 'cu_cud' | 'fondo_pensione';

export function getOfficialCareerDocKind(doc: {
  referenceCode?: string;
  title?: string;
  fileName?: string;
  notes?: string;
  provider?: string;
}): OfficialCareerDocKind | null {
  const refId = parseRecurringDocumentRef(doc.referenceCode);
  if (refId === 'inps_estratto' || refId === 'cu_cud' || refId === 'fondo_pensione') {
    return refId;
  }
  if (/^(RES|AUTO|ART):/i.test((doc.referenceCode || '').trim())) return null;
  if (isCedolinoDocument(doc)) return null;

  const hay = [doc.title, doc.fileName, doc.provider, doc.notes]
    .filter(Boolean)
    .join(' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  if (!hay.trim()) return null;

  if (
    /\bisee\b|\bdsu\b/.test(hay) &&
    !/estratto\s*conto\s*(?:contributivo|certificativo)|la\s*mia\s*pensione\s*futura/.test(hay)
  ) {
    return null;
  }

  if (looksLikeCertificazioneUnicaText(hay)) {
    return 'cu_cud';
  }

  if (
    /estratto\s*conto\s*(?:contributivo|certificativo|unificato)|fascicolo\s*previdenziale|posizione\s*assicurativa|la\s*mia\s*pensione\s*futura|simulazione\s*pensione\s*inps|\binps\b.*(?:contributi|montante|pensione)/.test(
      hay
    )
  ) {
    return 'inps_estratto';
  }

  if (
    /fondo\s*pensione|previdenza\s*complementare|prospetto\s*(?:delle\s*)?prestazioni\s*pensionistiche|posizione\s*individuale\s*maturata|\bcometa\b|\bfon\.?\s*te\b|\bsecondapensione\b|\bmetafondo\b|\bespero\b|\bperseo\s*sirio\b/.test(
      hay
    )
  ) {
    return 'fondo_pensione';
  }

  return null;
}

export function isOfficialCareerDocument(doc: {
  referenceCode?: string;
  title?: string;
  fileName?: string;
  notes?: string;
  provider?: string;
}): boolean {
  return getOfficialCareerDocKind(doc) !== null;
}

function findMatchingDateInText(text: string, year: number, month: number): string | null {
  const regex = /\b(0?[1-9]|[12]\d|3[01])[\/\-.](0?[1-9]|1[0-2])[\/\-.](20[1-3]\d)\b/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(text)) !== null) {
    const day = Number(m[1]);
    const mon = Number(m[2]);
    const yr = Number(m[3]);
    if (yr === year && mon === month && day >= 1 && day <= 31) {
      return `${String(day).padStart(2, '0')}/${String(mon).padStart(2, '0')}/${yr}`;
    }
  }
  return null;
}

export function isCorruptedPayslipCompanyLabel(raw?: string): boolean {
  const s = (raw || '').replace(/\s+/g, ' ').trim();
  if (!s) return false;
  if (
    /\b(?:figli|coniuge|altri\s*fam|imp\.?\s*lorda|detraz\.?\s*mese|lav\.?\s*dip|n\.?\s*gg\.?\s*detr|totale\s*totale|dati\s*fiscali|altri\s*dati|imponibile|trattenute|competenze|netto\s*a\s*pagare|cod\.?\s*fisc|pos\.?\s*inail|aliquota\s*irpef|scaglione)\b/i.test(
      s
    )
  ) {
    return true;
  }
  if (/\d{1,3}(?:\.\d{3})*,\d{2}/.test(s)) return true;
  if (
    /\bmese\b/i.test(s) &&
    /\b\d+\b/.test(s) &&
    !/\b(?:s\.?\s*r\.?\s*l|s\.?\s*p\.?\s*a|s\.?\s*a\.?\s*s|s\.?\s*n\.?\s*c)\b/i.test(s)
  ) {
    return true;
  }
  if (
    /^(?:cedolino|busta|paga|mese|periodo|dipendente|matricola|azienda|datore\s*di\s*lavoro|societ[aà])$/i.test(
      s
    )
  ) {
    return true;
  }
  return false;
}

function extractPayslipEmployerProvider(rawText: string, normalizedHay: string): string {
  if (
    /\bnoipa\b|\bministero\s+(?:dell['’]?\s*)?istruzione|\bm\.?i\.?m\.?\b|\bmiur\b/.test(
      normalizedHay
    )
  ) {
    return 'Ministero Istruzione e Merito (NoiPA)';
  }

  const lines = rawText
    .split(/\r?\n+/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length >= 3 && l.length <= 120);

  const sliceLines = lines.slice(0, 75);

  // Pass 1: Explicit public school or corporate legal entity (even if address/CF follows on same line)
  for (const line of sliceLines) {
    if (
      /\b(?:istituto\s+comprensivo|i\.?\s*c\.?\s+[a-z]|scuola\s+secondaria|istituto\s+d['’]?\s*istruzione)\b/i.test(
        line
      )
    ) {
      return 'Ministero Istruzione e Merito (NoiPA)';
    }

    const stripped = line
      .replace(/\b(?:p\.?\s*iva|c\.?\s*f\.?|cod\.?\s*fisc\.?|matricola|inps|inail|via|viale|piazza|corso)\b.*$/i, '')
      .trim();

    const legalMatch = stripped.match(
      /^(.{2,65}?\b(?:s\.?\s*r\.?\s*l\.?\s*s?|s\.?\s*p\.?\s*a\.?|s\.?\s*a\.?\s*s\.?|s\.?\s*n\.?\s*c\.?|s\.?\s*c\.?\s*a\.?\s*r\.?\s*l\.?|societ[aà]\s+cooperativa)\.?)(?:\s|$)/i
    );
    if (
      legalMatch?.[1] &&
      !/studio|consulente|elaborazione\s*paghe|software|zucchetti|teamsystem|edenred/i.test(
        legalMatch[1]
      )
    ) {
      const cleaned = legalMatch[1].replace(/^(?:azienda|ragione\s*sociale|ditta)\s*[:\-–]?\s+/i, '').trim();
      if (cleaned.length >= 4 && cleaned.length <= 75 && !isCorruptedPayslipCompanyLabel(cleaned)) {
        return cleaned;
      }
    }
  }

  // Pass 2: Explicit labeled employer lines (require separator OR strict non-table candidate)
  for (const line of sliceLines) {
    const labelMatch = line.match(
      /^(?:ragione\s*sociale|datore\s*di\s*lavoro|azienda|societ[aà]|ditta|ente|amministrazione)\s*[:\-–]\s+(.+)$/i
    );
    if (labelMatch?.[1]) {
      const candidate = labelMatch[1]
        .replace(/\b(?:p\.?\s*iva|c\.?\s*f\.?|cod\.?\s*fisc\.?).*$/i, '')
        .trim();
      if (
        candidate.length >= 3 &&
        candidate.length <= 75 &&
        !isCorruptedPayslipCompanyLabel(candidate)
      ) {
        return candidate;
      }
    }
  }

  return 'Datore di Lavoro';
}

function collapseSpacedGlyphRuns(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/\b(?:[a-zA-Z0-9] ){2,}[a-zA-Z0-9]\b/g, (seq) => seq.replace(/ /g, ''))
    .replace(/(\d)\s*([\/.\-])\s*(\d)/g, '$1$2$3');
}

function normalizeYearToken(raw: string): number | null {
  const n = Number(raw);
  if (!Number.isFinite(n)) return null;
  if (n >= 2015 && n <= 2039) return n;
  if (n >= 15 && n <= 39) return 2000 + n;
  return null;
}

export interface PayslipParseOptions {
  denseText?: string;
  metadataText?: string;
  pdfDate?: Date | null;
  fallbackDate?: Date | null;
}

export function parsePayslipDocumentText(
  textContent: string,
  fileName = '',
  opts?: PayslipParseOptions
): ParsedPayslipMetadata {
  const normalizeLower = (s: string) =>
    (s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();

  const textVariantsRaw = Array.from(
    new Set(
      [
        textContent || '',
        opts?.denseText || '',
        collapseSpacedGlyphRuns(textContent || ''),
      ].filter((v) => v.trim().length > 0)
    )
  );
  const rawCombined = [...textVariantsRaw, opts?.metadataText || '', fileName || '']
    .filter(Boolean)
    .join('\n');

  const normVariants = textVariantsRaw.map(normalizeLower);
  const normText = normVariants[0] || '';
  const normMeta = normalizeLower(opts?.metadataText || '');
  const normFile = normalizeLower(fileName || '');
  const hay = [...normVariants, normMeta, normFile].filter(Boolean).join('\n').trim();

  let holder = detectPayslipHolderFromText(textContent || '', fileName);
  if (!holder && textVariantsRaw.length > 1) {
    holder = detectPayslipHolderFromText(textVariantsRaw.join('\n'), fileName);
  }

  const emptyResult: ParsedPayslipMetadata = {
    isPayslip: false,
    holder,
    year: null,
    month: null,
    monthName: null,
    specialTag: null,
    provider: 'Datore di Lavoro',
    title: formatCedolinoTitle({ holder }),
    issueDate: '',
  };

  if (!hay && !opts?.pdfDate && !opts?.fallbackDate) return emptyResult;

  const isCuOr730 =
    looksLikeCertificazioneUnicaText(hay) ||
    /\bmodello\s*(?:730|redditi)\b|\b730\s*precompilat/.test(hay);

  const hasPrimaryMarker =
    /cedolin|busta\s*paga|buste\s*paga|statin[oi]\s*paga|foglio\s*paga|prospetto\s*(?:di\s*)?paga|libro\s*unico\s*(?:del\s*lavoro)?|\bnoipa\b/.test(
      hay
    );

  const secondaryMarkers = [
    /netto\s*(?:a\s*pagare|in\s*busta|del\s*mese)/,
    /totale\s*competenze/,
    /totale\s*trattenute/,
    /imponibile\s*(?:inps|irpef|fiscale)/,
    /periodo\s*(?:di\s*paga|di\s*retribuzione|di\s*riferimento)/,
    /mese\s*(?:di\s*retribuzione|di\s*competenza|di\s*riferimento)/,
    /detrazioni\s*(?:lavoro\s*)?dipendent/,
    /retribuzione\s*(?:globale|mensile|di\s*fatto|lorda)/,
    /paga\s*base|contingenza|scatti\s*anzianit/,
    /\bt\.?\s*f\.?\s*r\.?\s*(?:maturato|fondo|quota)/,
    /\bstipendi[oi]\b/,
  ];
  const secondaryHits = secondaryMarkers.reduce((acc, rx) => acc + (rx.test(hay) ? 1 : 0), 0);

  const isPayslip =
    (hasPrimaryMarker && !isCuOr730) || (!isCuOr730 && secondaryHits >= 2);

  if (!isPayslip) {
    return emptyResult;
  }

  const maskPersonalDates = (s: string) =>
    s
      .replace(
        /\b(?:nat[oa]\s*(?:il|a)?|data\s*(?:di\s*)?nascita|data\s*(?:di\s*)?assunzione|assunt[oa]\s*(?:il)?|data\s*(?:di\s*)?cessazione|fine\s*rapporto|scadenza\s*contratto)\b[^;\n]{0,45}/g,
        ' '
      )
      .replace(/\b[a-z]{6}\d{2}[a-ehlmprst]\d{2}[a-z]\d{3}[a-z]\b/g, ' ');

  const maskedVariants = normVariants.map(maskPersonalDates);
  const maskedText = maskedVariants[0] || '';

  let month: number | null = null;
  let year: number | null = null;
  let specialTag: 'Tredicesima' | 'Quattordicesima' | null = null;

  const detectSpecialTagInBodyOrHeader = (
    text: string,
    mode: 'anchor' | 'full' | 'filename'
  ): 'Tredicesima' | 'Quattordicesima' | null => {
    if (!text) return null;
    if (mode === 'filename') {
      if (
        /\btredicesim[ao]\b|\b13(?:[ª°^]|ma|esim[ao]|a(?=\b|[_\-.]))|\bgratifica[_\-\s]*natalizia\b|\bmese[_\-\s]*13\b|(?:^|[^\d\/.\-])13[_\-.]20[1-3]\d(?=$|[^\d])|(?:^|[^\d\/.\-])20[1-3]\d[_\-.]13(?=$|[^\d])/i.test(
          text
        )
      ) {
        return 'Tredicesima';
      }
      if (
        /\bquattordicesim[ao]\b|\b14(?:[ª°^]|ma|esim[ao]|a(?=\b|[_\-.]))|\bmese[_\-\s]*14\b|(?:^|[^\d\/.\-])14[_\-.]20[1-3]\d(?=$|[^\d])|(?:^|[^\d\/.\-])20[1-3]\d[_\-.]14(?=$|[^\d])/i.test(
          text
        )
      ) {
        return 'Quattordicesima';
      }
      return null;
    }

    // In anchors ("Periodo: Tredicesima 2025", "Mese: 13/2025")
    if (mode === 'anchor') {
      if (
        /\btredicesim[ao]\b|\b13[\s°ª^]*(?:ma|esim[ao]|a)?\s*mensilit[aà]?\b|\b13(?:[ª°^]|ma|esim[ao])\b|\bgratifica\s+natalizia\b|\bmese\s*[:\-]?\s*13\b|(?:^|[^\d\/.\-])13\s*[\/\-.]\s*20[1-3]\d(?![\/\-.]\d|\d)|(?:^|[^\d\/.\-])20[1-3]\d\s*[\/\-.]\s*13(?![\/\-.]\d|\d)/i.test(
          text
        ) &&
        !/\b(?:rate[oi]|matur\w*|accant\w*|quota|n\.?\s*mensilit)\b[^;\n]{0,20}\b(?:13|tredicesim)/i.test(
          text
        )
      ) {
        return 'Tredicesima';
      }
      if (
        /\bquattordicesim[ao]\b|\b14[\s°ª^]*(?:ma|esim[ao]|a)?\s*mensilit[aà]?\b|\b14(?:[ª°^]|ma|esim[ao])\b|\bmese\s*[:\-]?\s*14\b|(?:^|[^\d\/.\-])14\s*[\/\-.]\s*20[1-3]\d(?![\/\-.]\d|\d)|(?:^|[^\d\/.\-])20[1-3]\d\s*[\/\-.]\s*14(?![\/\-.]\d|\d)/i.test(
          text
        ) &&
        !/\b(?:rate[oi]|matur\w*|accant\w*|quota|n\.?\s*mensilit)\b[^;\n]{0,20}\b(?:14|quattordicesim)/i.test(
          text
        )
      ) {
        return 'Quattordicesima';
      }
      return null;
    }

    // Full PDF text check: look for period 13/YYYY or explicit Tredicesima/Gratifica Natalizia body lines
    // while avoiding false positives from ordinary months containing "13 mensilita" or "rateo 13a".
    const hasExplicitPeriod13 =
      /\bmese\s*(?:di\s*(?:retribuzione|competenza|paga|riferimento))?\s*[:\-]?\s*13\b|(?:^|[^\d\/.\-])13\s*[\/\-.]\s*20[1-3]\d(?![\/\-.]\d|\d)|(?:^|[^\d\/.\-])20[1-3]\d\s*[\/\-.]\s*13(?![\/\-.]\d|\d)/i.test(
        text
      );
    if (hasExplicitPeriod13) return 'Tredicesima';

    const hasExplicitPeriod14 =
      /\bmese\s*(?:di\s*(?:retribuzione|competenza|paga|riferimento))?\s*[:\-]?\s*14\b|(?:^|[^\d\/.\-])14\s*[\/\-.]\s*20[1-3]\d(?![\/\-.]\d|\d)|(?:^|[^\d\/.\-])20[1-3]\d\s*[\/\-.]\s*14(?![\/\-.]\d|\d)/i.test(
        text
      );
    if (hasExplicitPeriod14) return 'Quattordicesima';

    const hasOrdinaryMonthlySalaryLine =
      /(?:^|\n|\s)(?:[0-2]\s+){0,2}[a-z]?\d{3,5}\s+(?:stipendio|retribuzione\s+ordinaria|paga\s+base|ore\s+ordinarie)\b/i.test(
        text
      ) || /\b(?:retribuzione\s+ordinaria|stipendio\s+tabellare\s+ordinario)\b/i.test(text);

    const hasStrongTredicesimaLineOrHeader =
      /(?:^|\n)[^\n]{0,40}\b(?:tredicesim[ao]|13[\s°ª^]*(?:ma|esim[ao])\s*mensilit[aà]?|13[ª°^]\s*mensilit[aà]?|gratifica\s+natalizia)\b[^\n]{0,40}(?:\n|$)/i.test(
        text.replace(/\b(?:rate[oi]|accanton\w*|matur\w*|quota)\b[^\n]{0,50}/gi, ' ')
      );

    if (hasStrongTredicesimaLineOrHeader && !hasOrdinaryMonthlySalaryLine) {
      return 'Tredicesima';
    }

    const hasStrongQuattordicesimaLineOrHeader =
      /(?:^|\n)[^\n]{0,40}\b(?:quattordicesim[ao]|14[\s°ª^]*(?:ma|esim[ao])\s*mensilit[aà]?|14[ª°^]\s*mensilit[aà]?)\b[^\n]{0,40}(?:\n|$)/i.test(
        text.replace(/\b(?:rate[oi]|accanton\w*|matur\w*|quota)\b[^\n]{0,50}/gi, ' ')
      );
    if (hasStrongQuattordicesimaLineOrHeader && !hasOrdinaryMonthlySalaryLine) {
      return 'Quattordicesima';
    }

    return null;
  };

  const extractMonthYearFromSegment = (
    seg: string,
    allowExtended: boolean
  ): { m: number | null; y: number | null; tag?: 'Tredicesima' | 'Quattordicesima' } => {
    const cleanSeg = seg.replace(/[_]+/g, ' ');

    // 1. "Febbraio 2026", "Febbraio2026", "Feb '26", "Febbraio 26", "Feb-2026"
    const nameYear = cleanSeg.match(
      new RegExp(
        `(?:^|[^a-z])(${ITALIAN_MONTH_NAME_PATTERN})(?:\\s*(?:[\\/.\\-\\s'’]|del|anno)+\\s*|\\s*)(20[1-3]\\d|[1-3]\\d)(?=$|[^0-9])`,
        'i'
      )
    );
    if (nameYear) {
      const m = italianMonthTokenToNumber(nameYear[1]);
      const y = normalizeYearToken(nameYear[2]);
      if (m && y) return { m, y };
    }

    // 2. "2026 Febbraio", "2026-Feb", "2026Febbraio"
    const yearName = cleanSeg.match(
      new RegExp(
        `(?:^|[^0-9])(20[1-3]\\d)\\s*(?:[\\/.\\-\\s])*\\s*(${ITALIAN_MONTH_NAME_PATTERN})(?=$|[^a-z])`,
        'i'
      )
    );
    if (yearName) {
      const m = italianMonthTokenToNumber(yearName[2]);
      const y = normalizeYearToken(yearName[1]);
      if (m && y) return { m, y };
    }

    // 2B. "Tredicesima 2025", "13/2025", "2025/13", "Quattordicesima 2025", "14/2025"
    const specialNameYear = cleanSeg.match(
      /(?:^|[^a-z0-9])(tredicesim[ao]|quattordicesim[ao]|gratifica\s+natalizia)\s*(?:[\/.\-\s'’]|del|anno)*\s*(20[1-3]\d|[1-3]\d)(?=$|[^0-9])/i
    );
    if (specialNameYear) {
      const y = normalizeYearToken(specialNameYear[2]);
      if (y) {
        const is14 = /quattordicesim/i.test(specialNameYear[1]);
        return { m: is14 ? 6 : 12, y, tag: is14 ? 'Quattordicesima' : 'Tredicesima' };
      }
    }
    const specialMmYyyy = cleanSeg.match(
      /(?:^|[^\d\/.\-])(13|14)\s*[\/\-.]\s*(20[1-3]\d)(?![\/\-.]\d|\d)/
    );
    if (specialMmYyyy) {
      const code = Number(specialMmYyyy[1]);
      return {
        m: code === 14 ? 6 : 12,
        y: Number(specialMmYyyy[2]),
        tag: code === 14 ? 'Quattordicesima' : 'Tredicesima',
      };
    }
    const specialYyyyMm = cleanSeg.match(
      /(?:^|[^\d\/.\-])(20[1-3]\d)\s*[\/\-.]\s*(13|14)(?![\/\-.]\d|\d)/
    );
    if (specialYyyyMm) {
      const code = Number(specialYyyyMm[2]);
      return {
        m: code === 14 ? 6 : 12,
        y: Number(specialYyyyMm[1]),
        tag: code === 14 ? 'Quattordicesima' : 'Tredicesima',
      };
    }

    // 3. Explicit standalone "02/2026", "02-2026", "02.2026" (must NOT be part of DD/MM/YYYY)
    const mmYyyy = cleanSeg.match(
      /(?:^|[^\d\/.\-])(0?[1-9]|1[0-2])\s*[\/\-.]\s*(20[1-3]\d)(?![\/\-.]\d|\d)/
    );
    if (mmYyyy) {
      return { m: Number(mmYyyy[1]), y: Number(mmYyyy[2]) };
    }

    // 4. Explicit standalone "2026/02", "2026-02", "2026.02" (not followed by -DD)
    const yyyyMm = cleanSeg.match(
      /(?:^|[^\d\/.\-])(20[1-3]\d)\s*[\/\-.]\s*(0?[1-9]|1[0-2])(?![\/\-.]\d|\d)/
    );
    if (yyyyMm) {
      return { m: Number(yyyyMm[2]), y: Number(yyyyMm[1]) };
    }

    // 5. Compact "202602" (YYYYMM) or "022026" (MMYYYY)
    const yyyymm = cleanSeg.match(/\b(20[1-3]\d)(0[1-9]|1[0-2])\b/);
    if (yyyymm) {
      return { m: Number(yyyymm[2]), y: Number(yyyymm[1]) };
    }
    const mmyyyy = cleanSeg.match(/\b(0[1-9]|1[0-2])(20[1-3]\d)\b/);
    if (mmyyyy) {
      return { m: Number(mmyyyy[1]), y: Number(mmyyyy[2]) };
    }

    // 6. Extended numeric patterns inside period anchors / filenames: "02/26", "02 2026", "2026 02", DD/MM/YYYY
    if (allowExtended) {
      const mmYy = cleanSeg.match(
        /(?:^|[^\d\/.\-])(0?[1-9]|1[0-2])\s*[\/\-.]\s*([1-3]\d)(?![\/\-.]\d|\d)/
      );
      if (mmYy) {
        const y = normalizeYearToken(mmYy[2]);
        if (y) return { m: Number(mmYy[1]), y };
      }
      const mmSpaceYyyy = cleanSeg.match(/\b(0?[1-9]|1[0-2])\s+(20[1-3]\d)\b/);
      if (mmSpaceYyyy) {
        return { m: Number(mmSpaceYyyy[1]), y: Number(mmSpaceYyyy[2]) };
      }
      const yyyySpaceMm = cleanSeg.match(/\b(20[1-3]\d)\s+(0?[1-9]|1[0-2])\b/);
      if (yyyySpaceMm) {
        return { m: Number(yyyySpaceMm[2]), y: Number(yyyySpaceMm[1]) };
      }
      const fullDate = cleanSeg.match(
        /\b(?:0?[1-9]|[12]\d|3[01])\s*[\/\-.]\s*(0?[1-9]|1[0-2])\s*[\/\-.]\s*(20[1-3]\d|[1-3]\d)\b/
      );
      if (fullDate) {
        const y = normalizeYearToken(fullDate[3]);
        if (y) return { m: Number(fullDate[1]), y };
      }
    }

    return { m: null, y: null };
  };

  // Priority 1A: Strict competence / period anchors first (so payment/print date on top never overrides competence month!)
  const strictAnchorRegex =
    /\b(?:mese\s*(?:di\s*)?(?:retribuzione|competenza|paga|riferimento)|periodo\s*(?:di\s*)?(?:paga|retribuzione|riferimento|competenza)|competenza|mensilita|rata|anno\s*e\s*mese|mese\s*[\/e]\s*anno|periodo|mese)\b/g;
  // Priority 1B: Broader document/date anchors
  const broaderAnchorRegex =
    /\b(?:emissione|prospetto\s*(?:di\s*)?paga|cedolino|busta\s*paga|retribuzione|valuta|pagamento|dal)\b/g;

  for (const anchorRx of [strictAnchorRegex, broaderAnchorRegex]) {
    if (month && year) break;
    for (const variant of maskedVariants) {
      if (month && year) break;
      anchorRx.lastIndex = 0;
      let anchorMatch: RegExpExecArray | null;
      while ((anchorMatch = anchorRx.exec(variant)) !== null) {
        const windowStr = variant.slice(anchorMatch.index, anchorMatch.index + 260);
        const anchorSpecial = detectSpecialTagInBodyOrHeader(windowStr, 'anchor');
        if (anchorSpecial) specialTag = specialTag || anchorSpecial;

        const found = extractMonthYearFromSegment(windowStr, true);
        if (found.tag) specialTag = specialTag || found.tag;
        if (found.m && found.y) {
          month = found.m;
          year = found.y;
          break;
        }
        const wideWindow = variant.slice(anchorMatch.index, anchorMatch.index + 420);
        const sepMonth = wideWindow.match(
          new RegExp(`(?:^|[^a-z])(${ITALIAN_MONTH_NAME_PATTERN})(?=$|[^a-z])`, 'i')
        );
        const sepNumMonth = !sepMonth
          ? wideWindow.match(/\bmese\s*[:\-]?\s*(0?[1-9]|1[0-2])\b/)
          : null;
        const sepYear = wideWindow.match(/\b(20[1-3]\d)\b/);
        if ((sepMonth || sepNumMonth) && sepYear) {
          const m = sepMonth
            ? italianMonthTokenToNumber(sepMonth[1])
            : Number(sepNumMonth![1]);
          if (m) {
            month = m;
            year = Number(sepYear[1]);
            break;
          }
        }
      }
    }
  }

  // Priority 2: Strong Month+Year anywhere in PDF text variants (top header first, then full document)
  if (!month || !year) {
    for (const variant of maskedVariants) {
      if (month && year) break;
      const slices = [variant.slice(0, 2600), variant];
      for (const slice of slices) {
        const sliceSpecial = detectSpecialTagInBodyOrHeader(slice, 'full');
        if (sliceSpecial) specialTag = specialTag || sliceSpecial;
        const foundText = extractMonthYearFromSegment(slice, false);
        if (foundText.tag) specialTag = specialTag || foundText.tag;
        if (foundText.m && foundText.y) {
          month = foundText.m;
          year = foundText.y;
          break;
        }
      }
    }
  }

  // Priority 3: MonthName / YYYYMM / MMYY in fileName and PDF metadata
  if (!month || !year) {
    for (const source of [normFile, normMeta].filter(Boolean)) {
      const fnSpecial = detectSpecialTagInBodyOrHeader(source, 'filename');
      if (fnSpecial) specialTag = specialTag || fnSpecial;
      const foundFile = extractMonthYearFromSegment(source, true);
      if (foundFile.tag) specialTag = specialTag || foundFile.tag;
      if (foundFile.m && foundFile.y) {
        month = foundFile.m;
        year = foundFile.y;
        break;
      }
    }
  }

  // Even when month + year were matched from "Dicembre 2025" in Priority 1, still inspect the full document
  // and filename/metadata for explicit Tredicesima / Quattordicesima signals so 13ª payslips are never mislabeled.
  if (!specialTag) {
    for (const variant of maskedVariants) {
      const foundBodySpecial = detectSpecialTagInBodyOrHeader(variant, 'full');
      if (foundBodySpecial) {
        specialTag = foundBodySpecial;
        break;
      }
    }
  }
  if (!specialTag) {
    for (const source of [normFile, normMeta].filter(Boolean)) {
      const foundMetaSpecial = detectSpecialTagInBodyOrHeader(source, 'filename');
      if (foundMetaSpecial) {
        specialTag = foundMetaSpecial;
        break;
      }
    }
  }

  // Priority 4: Any full DD/MM/YYYY or DD/MM/YY date in PDF text (ignoring masked birth/hire dates)
  if (!month || !year) {
    for (const variant of maskedVariants) {
      const slices = [variant.slice(0, 2600), variant];
      for (const slice of slices) {
        const fullDateMatch = slice.match(
          /\b(?:0?[1-9]|[12]\d|3[01])\s*[\/\-.]\s*(0?[1-9]|1[0-2])\s*[\/\-.]\s*(20[1-3]\d|[1-3]\d)\b/
        );
        if (fullDateMatch) {
          const y = normalizeYearToken(fullDateMatch[3]);
          if (y) {
            month = Number(fullDateMatch[1]);
            year = y;
            break;
          }
        }
      }
      if (month && year) break;
    }
  }

  // Priority 5: Partial standalone month or year across full document + metadata + filename
  const fullCombinedForPartial = [maskedText, ...maskedVariants.slice(1), normMeta, normFile]
    .filter(Boolean)
    .join('\n');
  if (!year) {
    const ym = fullCombinedForPartial.match(/\b(20[1-3]\d)\b/);
    if (ym) year = Number(ym[1]);
  }
  if (!month) {
    const mm = fullCombinedForPartial.match(
      new RegExp(`(?:^|[^a-z])(${ITALIAN_MONTH_NAME_PATTERN})(?=$|[^a-z])`, 'i')
    );
    if (mm) month = italianMonthTokenToNumber(mm[1]);
  }

  if (!month && specialTag === 'Tredicesima') {
    month = 12;
  } else if (!month && specialTag === 'Quattordicesima') {
    month = 6;
  }

  // Priority 6: PDF CreationDate / ModDate or File timestamp fallback (e.g. pure scanned PDF without text layer)
  const fallbackDate = opts?.pdfDate || opts?.fallbackDate || null;
  if (fallbackDate && (!month || !year)) {
    const fbYear = fallbackDate.getFullYear();
    const fbMonth = fallbackDate.getMonth() + 1;
    if (!year && fbYear >= 2015 && fbYear <= 2039) year = fbYear;
    if (!month && fbMonth >= 1 && fbMonth <= 12) month = fbMonth;
  }

  const monthName = month ? ITALIAN_MONTHS[month - 1] : null;
  const title = formatCedolinoTitle({
    month,
    year,
    specialTag,
    holder,
  });

  let issueDate = '';
  if (month && year) {
    issueDate =
      findMatchingDateInText(rawCombined, year, month) ||
      `01/${String(month).padStart(2, '0')}/${year}`;
  }

  const provider = extractPayslipEmployerProvider(
    [textContent || '', opts?.denseText || ''].filter(Boolean).join('\n'),
    hay
  );

  return {
    isPayslip: true,
    holder,
    year,
    month,
    monthName,
    specialTag,
    provider,
    title,
    issueDate,
  };
}

export const BUILTIN_RECURRING_DOC_TEMPLATES: RecurringDocumentTemplate[] = [
  {
    id: 'giacenza_poste',
    title: 'Giacenza Media & Saldo ISEE · Poste',
    shortLabel: 'Giacenza Poste',
    subtitle: 'BancoPosta, Libretti postali e PostePay / Evolution ai fini ISEE',
    cadence: 'annuale',
    recommendedWhen: 'Gennaio – Febbraio',
    defaultProvider: 'Poste Italiane',
    defaultCategory: 'Identità & Fisco',
    defaultPortalLabel: 'Richiedi ISEE su Poste.it',
    defaultPortalUrl:
      'https://www.poste.it/prodotti/rilascio-certificazione-ai-fini-isee.html',
    secondaryPortalLabel: 'Area Personale MyPoste',
    secondaryPortalUrl: 'https://federazione.poste.it/',
    defaultSteps: [
      'Accedi con utente/password o QR code dall’App Poste Italiane',
      'Apri "Richiesta ISEE" → "Richiedi online" (oppure Bacheca / BancoPosta → Documenti)',
      'Scegli l’anno, scarica il PDF e salvalo qui con "Carica PDF"',
    ],
    defaultExpiryPolicy: 'none',
    isBuiltIn: true,
  },
  {
    id: 'isee_inps',
    title: 'Attestazione ISEE (DSU Precompilata)',
    shortLabel: 'ISEE',
    subtitle: 'Dichiarazione Sostitutiva Unica e attestazione valida fino al 31/12',
    cadence: 'annuale',
    recommendedWhen: 'Gennaio – Febbraio',
    defaultProvider: 'INPS',
    defaultCategory: 'Identità & Fisco',
    defaultPortalLabel: 'Apri Servizi INPS (Portale ISEE)',
    defaultPortalUrl: 'https://servizi.inps.it/',
    secondaryPortalLabel: 'Sito INPS',
    secondaryPortalUrl: 'https://www.inps.it/',
    defaultSteps: [
      'Scarica prima le giacenze medie (Poste + banche) per avere i dati pronti',
      'Accedi con SPID o CIE su servizi.inps.it e cerca "Portale unico ISEE"',
      'Apri "Acquisizione DSU precompilata" o "Consultazione attestazione" e salva il PDF',
    ],
    defaultExpiryPolicy: 'end_of_year',
    isBuiltIn: true,
  },
  {
    id: 'giacenza_banca',
    title: 'Giacenza Media Banca / Conti',
    shortLabel: 'Giacenza Banca',
    subtitle: 'Saldo al 31/12 e giacenza media annua di conti correnti e carte',
    cadence: 'annuale',
    recommendedWhen: 'Gennaio – Febbraio',
    defaultProvider: 'Banca / Home Banking',
    defaultCategory: 'Identità & Fisco',
    defaultPortalLabel: 'Apri Home Banking',
    defaultPortalUrl: '',
    defaultSteps: [
      'Imposta da "Personalizza" il link diretto alla tua banca',
      'Entra su Documenti / Estratti conto → Certificazione ISEE / Giacenza media',
      'Scarica il PDF annuale di ogni conto o carta con IBAN e caricalo qui',
    ],
    defaultExpiryPolicy: 'none',
    isBuiltIn: true,
  },
  {
    id: 'cedolino',
    title: 'Cedolini / Buste Paga',
    shortLabel: 'Cedolini',
    subtitle: 'Archivio mensile buste paga dal portale aziendale o NoiPA',
    cadence: 'mensile',
    recommendedWhen: 'Ogni mese',
    defaultProvider: 'Datore di Lavoro',
    defaultCategory: 'Identità & Fisco',
    defaultPortalLabel: 'Apri Portale Cedolini',
    defaultPortalUrl: '',
    secondaryPortalLabel: 'NoiPA (PA)',
    secondaryPortalUrl: 'https://noipa.mef.gov.it/',
    defaultSteps: [
      'Imposta da "Personalizza" il link del tuo portale HR (Zucchetti, TeamSystem, ADP, ecc.)',
      'Vai su Documenti personali → Cedolini / Buste paga e scarica il PDF del mese',
      'Usa "Carica PDF" qui sotto per conservare tutte le mensilità',
    ],
    defaultExpiryPolicy: 'none',
    isBuiltIn: true,
  },
  {
    id: 'inps_estratto',
    title: 'Estratto Conto Contributivo & Pensione INPS',
    shortLabel: 'Estratto INPS',
    subtitle: 'Contributi versati, settimane e Montante INPS per la sezione Lavoro',
    cadence: 'annuale',
    recommendedWhen: '1 volta l’anno',
    defaultProvider: 'INPS',
    defaultCategory: 'Identità & Fisco',
    defaultPortalLabel: 'Apri Servizi INPS',
    defaultPortalUrl: 'https://servizi.inps.it/',
    secondaryPortalLabel: 'Portale INPS',
    secondaryPortalUrl: 'https://www.inps.it/',
    defaultSteps: [
      'Accedi con SPID o CIE su servizi.inps.it',
      'Cerca "Estratto conto contributivo" → Stampa/Scarica PDF (e "La mia pensione futura" per il Montante)',
      'Carica il PDF qui o nella pagina Lavoro per impostare in automatico anni contributi e Montante INPS',
    ],
    defaultExpiryPolicy: 'none',
    isBuiltIn: true,
  },
  {
    id: 'fondo_pensione',
    title: 'Prospetto Annuale Fondo Pensione',
    shortLabel: 'Fondo Pensione',
    subtitle: 'Saldo posizione maturata e contribuzione (Cometa, Fon.Te., SecondaPensione, ecc.)',
    cadence: 'richiesta',
    recommendedWhen: 'Marzo – Aprile',
    defaultProvider: 'Fondo Pensione',
    defaultCategory: 'Identità & Fisco',
    defaultPortalLabel: 'Area Riservata Fondo',
    defaultPortalUrl: '',
    defaultSteps: [
      'Accedi all’area riservata del tuo fondo pensione integrativo',
      'Scarica il "Prospetto delle prestazioni pensionistiche" o rendiconto annuale PDF',
      'Carica il PDF qui o nella pagina Lavoro per aggiornare saldo e nome fondo',
    ],
    defaultExpiryPolicy: 'none',
    isBuiltIn: true,
  },
  {
    id: 'cu_cud',
    title: 'Certificazione Unica (CU / ex CUD)',
    shortLabel: 'CU / CUD',
    subtitle: 'Riepilogo annuale redditi e ritenute (lavoro, pensione o INPS)',
    cadence: 'annuale',
    recommendedWhen: 'Entro Marzo',
    defaultProvider: 'Datore di Lavoro / AdE',
    defaultCategory: 'Identità & Fisco',
    defaultPortalLabel: 'Apri Area Riservata AdE',
    defaultPortalUrl: 'https://www.agenziaentrate.gov.it/',
    secondaryPortalLabel: 'Servizi INPS',
    secondaryPortalUrl: 'https://servizi.inps.it/',
    defaultSteps: [
      'Accedi all’Area Riservata Agenzia Entrate con SPID/CIE (o al portale HR / NoiPA)',
      'Apri Cassetto Fiscale → Dichiarazioni fiscali → Certificazione Unica',
      'Scarica il PDF della CU annuale e archivialo qui',
    ],
    defaultExpiryPolicy: 'none',
    isBuiltIn: true,
  },
  {
    id: 'modello_730',
    title: 'Modello 730 / Dichiarazione Redditi',
    shortLabel: 'Modello 730',
    subtitle: 'Dichiarazione inviata e ricevuta telematica Agenzia delle Entrate',
    cadence: 'annuale',
    recommendedWhen: 'Aprile – Settembre',
    defaultProvider: 'Agenzia delle Entrate',
    defaultCategory: 'Identità & Fisco',
    defaultPortalLabel: 'Apri 730 Precompilato',
    defaultPortalUrl: 'https://infoprecompilata.agenziaentrate.gov.it/',
    secondaryPortalLabel: 'Area Riservata AdE',
    secondaryPortalUrl: 'https://www.agenziaentrate.gov.it/',
    defaultSteps: [
      'Accedi con SPID o CIE su infoprecompilata.agenziaentrate.gov.it',
      'Apri la dichiarazione inviata → Stampa modello 730 e Ricevuta PDF',
      'Carica qui sia il modello sia la ricevuta di presentazione',
    ],
    defaultExpiryPolicy: 'none',
    isBuiltIn: true,
  },
  {
    id: 'anpr_certificati',
    title: 'Certificati Anagrafici (ANPR)',
    shortLabel: 'Certificati ANPR',
    subtitle: 'Residenza, stato di famiglia, contestuale (scaricabili gratis online)',
    cadence: 'richiesta',
    recommendedWhen: 'Su richiesta',
    defaultProvider: 'ANPR · Ministero Interno',
    defaultCategory: 'Identità & Fisco',
    defaultPortalLabel: 'Apri Portale ANPR',
    defaultPortalUrl: 'https://www.anpr.interno.it/',
    defaultSteps: [
      'Vai su anpr.interno.it → "Accedi ai servizi" con SPID o CIE',
      'Seleziona "Certificati" (Residenza, Stato di famiglia, Contestuale)',
      'Scarica il PDF esente bollo e salvalo qui',
    ],
    defaultExpiryPolicy: 'none',
    isBuiltIn: true,
  },
];

export function formatRecurringCadenceLabel(cadence: RecurringCadence): string {
  if (cadence === 'mensile') return 'Mensile';
  if (cadence === 'annuale') return 'Annuale';
  return 'Su richiesta';
}

export function sanitizePortalHttpUrl(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProto);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return parsed.toString().slice(0, 500);
  } catch {
    return '';
  }
}

export function buildRecurringDocumentRef(
  templateId: string,
  holder?: CedolinoHolder | null
): string {
  const cleanId = templateId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 50);
  if (cleanId === 'cedolino' && (holder === 'maurizio' || holder === 'roberta')) {
    return `${RECURRING_REF_PREFIX}cedolino:${holder}`;
  }
  return `${RECURRING_REF_PREFIX}${cleanId}`;
}

export function parseRecurringDocumentRef(raw?: string): string | null {
  const s = (raw || '').trim();
  if (!s.toUpperCase().startsWith(RECURRING_REF_PREFIX)) return null;
  const rest = s.slice(RECURRING_REF_PREFIX.length).trim();
  if (!rest) return null;
  const [templateId] = rest.split(':');
  return templateId?.trim() || null;
}

export function parseCedolinoHolderFromRef(raw?: string): CedolinoHolder | null {
  const s = (raw || '').trim();
  if (!s.toUpperCase().startsWith(RECURRING_REF_PREFIX)) return null;
  const parts = s.slice(RECURRING_REF_PREFIX.length).trim().toLowerCase().split(':');
  if (parts[0] !== 'cedolino') return null;
  if (parts[1] === 'maurizio' || parts[1] === 'roberta') {
    return parts[1];
  }
  return null;
}

export function articleToRecurringConfig(
  articles: HomeArticleRecord[]
): RecurringDocumentsConfig {
  const rawDoc = articles.find(
    (a) => a.id === RECURRING_DOCS_CONFIG_DOC_ID && a.room === SYSTEM_ROOM_DOCUMENTS
  );
  const rawJson = rawDoc?.manualExtractText || rawDoc?.specs || '';
  if (!rawJson.trim()) {
    return { overrides: {}, customTypes: [] };
  }
  try {
    const parsed = JSON.parse(rawJson) as Partial<RecurringDocumentsConfig>;
    const overrides: Record<string, RecurringDocOverride> = {};
    if (parsed.overrides && typeof parsed.overrides === 'object') {
      for (const [k, v] of Object.entries(parsed.overrides)) {
        if (!v || typeof v !== 'object') continue;
        const ov = v as RecurringDocOverride;
        overrides[k] = {
          ...(typeof ov.provider === 'string' && ov.provider.trim()
            ? { provider: ov.provider.trim().slice(0, 80) }
            : {}),
          ...(typeof ov.portalLabel === 'string' && ov.portalLabel.trim()
            ? { portalLabel: ov.portalLabel.trim().slice(0, 60) }
            : {}),
          ...(typeof ov.portalUrl === 'string'
            ? { portalUrl: sanitizePortalHttpUrl(ov.portalUrl) }
            : {}),
          ...(typeof ov.secondaryPortalLabel === 'string' && ov.secondaryPortalLabel.trim()
            ? { secondaryPortalLabel: ov.secondaryPortalLabel.trim().slice(0, 60) }
            : {}),
          ...(typeof ov.secondaryPortalUrl === 'string'
            ? { secondaryPortalUrl: sanitizePortalHttpUrl(ov.secondaryPortalUrl) }
            : {}),
          ...(typeof ov.stepsText === 'string'
            ? { stepsText: ov.stepsText.trim().slice(0, 600) }
            : {}),
          ...(typeof ov.hidden === 'boolean' ? { hidden: ov.hidden } : {}),
        };
      }
    }

    const customTypes: CustomRecurringDocDefinition[] = Array.isArray(parsed.customTypes)
      ? parsed.customTypes
          .filter(
            (c): c is CustomRecurringDocDefinition =>
              Boolean(c && typeof c === 'object' && typeof c.id === 'string' && typeof c.title === 'string')
          )
          .slice(0, 24)
          .map((c) => ({
            id: c.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || `custom_${Date.now()}`,
            title: c.title.trim().slice(0, 80),
            subtitle: typeof c.subtitle === 'string' ? c.subtitle.trim().slice(0, 120) : undefined,
            cadence:
              c.cadence === 'mensile' || c.cadence === 'annuale' || c.cadence === 'richiesta'
                ? c.cadence
                : 'annuale',
            provider: (typeof c.provider === 'string' && c.provider.trim()
              ? c.provider.trim()
              : 'Portale Esterno'
            ).slice(0, 80),
            category: c.category || 'Identità & Fisco',
            portalLabel:
              typeof c.portalLabel === 'string' && c.portalLabel.trim()
                ? c.portalLabel.trim().slice(0, 60)
                : undefined,
            portalUrl: sanitizePortalHttpUrl(c.portalUrl),
            stepsText:
              typeof c.stepsText === 'string' ? c.stepsText.trim().slice(0, 600) : undefined,
          }))
      : [];

    return { overrides, customTypes };
  } catch {
    return { overrides: {}, customTypes: [] };
  }
}

export function recurringConfigToArticlePayload(
  config: RecurringDocumentsConfig
): Omit<HomeArticleRecord, 'id'> {
  return {
    name: 'Configurazione Documenti Periodici',
    brand: 'my-home',
    model: 'recurring_docs_v1',
    category: 'altro',
    room: SYSTEM_ROOM_DOCUMENTS,
    familyWarranty: false,
    notes: 'Link rapidi e guide documenti periodici',
    manualExtractText: JSON.stringify({
      overrides: config.overrides || {},
      customTypes: config.customTypes || [],
    }).slice(0, 11_800),
  };
}

function splitStepsText(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(/\r?\n+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 8);
}

export const CEDOLINO_HOLDER_OVERRIDE_KEYS: Record<CedolinoHolder, string> = {
  maurizio: 'cedolino_maurizio',
  roberta: 'cedolino_roberta',
};

export interface ResolvedCedolinoHolderConfig {
  holder: CedolinoHolder;
  label: string;
  provider: string;
  portalLabel: string;
  portalUrl: string;
  secondaryPortalLabel?: string;
  secondaryPortalUrl?: string;
  steps: string[];
  isCustomized: boolean;
}

const DEFAULT_CEDOLINO_HOLDER_STEPS: string[] = [
  'Imposta da "Personalizza" il link del portale HR o area dipendenti',
  'Vai su Documenti personali → Cedolini / Buste paga e scarica il PDF del mese',
  'Usa "Carica" qui sotto per cifrare e archiviare subito il PDF',
];

export function resolveCedolinoHolderConfigs(
  config: RecurringDocumentsConfig
): Record<CedolinoHolder, ResolvedCedolinoHolderConfig> {
  const legacyOv = config.overrides?.cedolino;
  const resolveFor = (holder: CedolinoHolder): ResolvedCedolinoHolderConfig => {
    const key = CEDOLINO_HOLDER_OVERRIDE_KEYS[holder];
    const specificOv = config.overrides?.[key];
    // Backwards-compatible fallback: if Maurizio has no dedicated override yet, inherit legacy global 'cedolino' override
    const ov = specificOv || (holder === 'maurizio' ? legacyOv : undefined);
    const hasSteps = typeof ov?.stepsText === 'string' && ov.stepsText.trim().length > 0;
    const portalUrl = typeof ov?.portalUrl === 'string' ? ov.portalUrl : '';
    const secondaryPortalUrl =
      typeof ov?.secondaryPortalUrl === 'string' ? ov.secondaryPortalUrl : '';
    const isCustomized = Boolean(
      ov &&
        (ov.provider ||
          ov.portalLabel ||
          portalUrl ||
          ov.secondaryPortalLabel ||
          secondaryPortalUrl ||
          hasSteps)
    );
    return {
      holder,
      label: formatCedolinoHolderLabel(holder),
      provider: ov?.provider?.trim() || 'Datore di Lavoro',
      portalLabel: ov?.portalLabel?.trim() || 'Apri Portale Cedolini',
      portalUrl,
      secondaryPortalLabel: ov?.secondaryPortalLabel?.trim() || undefined,
      secondaryPortalUrl: secondaryPortalUrl || undefined,
      steps: hasSteps ? splitStepsText(ov!.stepsText) : DEFAULT_CEDOLINO_HOLDER_STEPS,
      isCustomized,
    };
  };

  return {
    maurizio: resolveFor('maurizio'),
    roberta: resolveFor('roberta'),
  };
}

export function resolveRecurringTemplates(
  config: RecurringDocumentsConfig,
  includeHidden = false
): ResolvedRecurringTemplate[] {
  const builtIns: ResolvedRecurringTemplate[] = BUILTIN_RECURRING_DOC_TEMPLATES.map((tpl) => {
    const ov = config.overrides?.[tpl.id];
    const holderConfigs = tpl.id === 'cedolino' ? resolveCedolinoHolderConfigs(config) : null;
    const hasCustomSteps = typeof ov?.stepsText === 'string' && ov.stepsText.trim().length > 0;
    const hasCustomUrl = typeof ov?.portalUrl === 'string';
    const portalUrl = hasCustomUrl ? ov!.portalUrl! : tpl.defaultPortalUrl;
    const secondaryPortalUrl =
      typeof ov?.secondaryPortalUrl === 'string'
        ? ov.secondaryPortalUrl
        : tpl.secondaryPortalUrl;
    const isCustomized = Boolean(
      (ov &&
        (ov.provider ||
          ov.portalLabel ||
          hasCustomUrl ||
          ov.secondaryPortalLabel ||
          typeof ov.secondaryPortalUrl === 'string' ||
          hasCustomSteps ||
          ov.hidden)) ||
        holderConfigs?.maurizio.isCustomized ||
        holderConfigs?.roberta.isCustomized
    );

    return {
      id: tpl.id,
      title: tpl.title,
      shortLabel: tpl.shortLabel,
      subtitle: tpl.subtitle,
      cadence: tpl.cadence,
      cadenceLabel: formatRecurringCadenceLabel(tpl.cadence),
      recommendedWhen: tpl.recommendedWhen,
      provider: ov?.provider?.trim() || tpl.defaultProvider,
      category: tpl.defaultCategory,
      portalLabel: ov?.portalLabel?.trim() || tpl.defaultPortalLabel,
      portalUrl,
      secondaryPortalLabel: ov?.secondaryPortalLabel?.trim() || tpl.secondaryPortalLabel,
      secondaryPortalUrl: secondaryPortalUrl || undefined,
      steps: hasCustomSteps ? splitStepsText(ov!.stepsText) : tpl.defaultSteps,
      defaultExpiryPolicy: tpl.defaultExpiryPolicy,
      isBuiltIn: true,
      isCustomized,
      hidden: Boolean(ov?.hidden),
    };
  });

  const customs: ResolvedRecurringTemplate[] = (config.customTypes || []).map((custom) => {
    const ov = config.overrides?.[custom.id];
    const stepsRaw =
      typeof ov?.stepsText === 'string' ? ov.stepsText : custom.stepsText || '';
    const steps = splitStepsText(stepsRaw);
    return {
      id: custom.id,
      title: custom.title,
      shortLabel: custom.title.slice(0, 26),
      subtitle: custom.subtitle || `${custom.provider} · ${formatRecurringCadenceLabel(custom.cadence)}`,
      cadence: custom.cadence,
      cadenceLabel: formatRecurringCadenceLabel(custom.cadence),
      recommendedWhen: formatRecurringCadenceLabel(custom.cadence),
      provider: ov?.provider?.trim() || custom.provider,
      category: custom.category || 'Identità & Fisco',
      portalLabel: ov?.portalLabel?.trim() || custom.portalLabel?.trim() || 'Apri portale',
      portalUrl:
        typeof ov?.portalUrl === 'string' ? ov.portalUrl : custom.portalUrl || '',
      secondaryPortalLabel: ov?.secondaryPortalLabel?.trim() || undefined,
      secondaryPortalUrl: ov?.secondaryPortalUrl || undefined,
      steps:
        steps.length > 0
          ? steps
          : ['Apri il portale collegato, scarica il PDF e salvalo qui con "Carica PDF"'],
      defaultExpiryPolicy: 'none',
      isBuiltIn: false,
      isCustomized: Boolean(ov),
      hidden: Boolean(ov?.hidden),
    };
  });

  const all = [...builtIns, ...customs];
  return includeHidden ? all : all.filter((item) => !item.hidden);
}

export function matchRecurringTemplateIdForDocument(
  doc: HomeDocumentRecord,
  templates: ResolvedRecurringTemplate[]
): string | null {
  const refTemplateId = parseRecurringDocumentRef(doc.referenceCode);
  if (refTemplateId && templates.some((t) => t.id === refTemplateId)) {
    return refTemplateId;
  }

  // Never hijack docs explicitly linked to products or cars
  if (/^(RES|AUTO|ART):/i.test((doc.referenceCode || '').trim())) {
    return null;
  }

  const hay = [doc.title, doc.provider, doc.fileName, doc.notes, doc.cloudUrl]
    .filter(Boolean)
    .join(' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  if (!hay.trim()) return null;

  const hasTemplate = (id: string) => templates.some((t) => t.id === id);

  // 1. Giacenza media (Poste vs Banca)
  const isGiacenza =
    /giacenza\s*media|saldo\s*al\s*31|patrimonio\s*mobiliare|certificazione\s*(?:ai\s*fini\s*)?isee/.test(
      hay
    );
  const isPoste = /poste\s*italiane|bancoposta|postepay|libretto\s*postale|\bposte\b/.test(hay);
  if (isGiacenza && isPoste && hasTemplate('giacenza_poste')) {
    return 'giacenza_poste';
  }
  if (isGiacenza && hasTemplate('giacenza_banca')) {
    return 'giacenza_banca';
  }

  // 2. ISEE / DSU (not Poste giacenza)
  if ((/\bisee\b/.test(hay) || /\bdsu\b/.test(hay)) && !isGiacenza) {
    if (isPoste && hasTemplate('giacenza_poste')) {
      return 'giacenza_poste';
    }
    if (hasTemplate('isee_inps')) {
      return 'isee_inps';
    }
  }

  // 3. CU / CUD (must be checked BEFORE cedolino and inps_estratto since NoiPA CUs contain "NoiPA" and CU Page 6 INAIL contains "Posizione assicurativa territoriale")
  if (looksLikeCertificazioneUnicaText(hay) && hasTemplate('cu_cud')) {
    return 'cu_cud';
  }

  // 3a. Cedolini / Buste Paga
  if (/cedolin|busta\s*paga|buste\s*paga|noipa|foglio\s*paga/.test(hay) && hasTemplate('cedolino')) {
    return 'cedolino';
  }

  // 3b. Estratto Conto INPS / La mia pensione futura
  if (
    (/estratto\s*conto\s*(?:contributivo|certificativo|unificato)|fascicolo\s*previdenziale|posizione\s*assicurativa(?!\s*territoriale)|la\s*mia\s*pensione\s*futura|simulazione\s*pensione/.test(
      hay
    ) ||
      /\binps\b.*(?:contribut|montante|settimane|pensione)/.test(hay)) &&
    !/\bisee\b|\bdsu\b/.test(hay) &&
    hasTemplate('inps_estratto')
  ) {
    return 'inps_estratto';
  }

  // 3c. Prospetto Annuale Fondo Pensione
  if (
    /fondo\s*pensione|previdenza\s*complementare|prospetto\s*(?:delle\s*)?prestazioni\s*pensionistiche|posizione\s*individuale\s*maturata|\bcometa\b|\bespero\b|\bperseo\s*sirio\b|\bfon\.?\s*te\b|\bsecondapensione\b|\bmetafondo\b/.test(
      hay
    ) &&
    hasTemplate('fondo_pensione')
  ) {
    return 'fondo_pensione';
  }

  // 5. Modello 730 / Redditi
  if (
    /\b730\b/.test(hay) ||
    /modello\s*redditi|dichiarazione\s*(?:dei\s*)?redditi|730\s*precompilat/.test(hay)
  ) {
    if (hasTemplate('modello_730')) return 'modello_730';
  }

  // 6. Certificati ANPR
  if (
    (/\banpr\b/.test(hay) ||
      /stato\s*di\s*famiglia|certificato\s*(?:di\s*)?residenza|certificato\s*anagrafic|certificato\s*contestuale/.test(
        hay
      )) &&
    hasTemplate('anpr_certificati')
  ) {
    return 'anpr_certificati';
  }

  // 7. Match custom recurring types by title tokens if unambiguous
  for (const custom of templates) {
    if (custom.isBuiltIn) continue;
    const tokens = custom.title
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((tok) => tok.length >= 4);
    if (tokens.length > 0 && tokens.every((tok) => hay.includes(tok))) {
      return custom.id;
    }
  }

  return null;
}

function extractYearAndMonthFromCandidateText(raw?: string): {
  year: number | null;
  month: number | null;
  specialTag: 'Tredicesima' | 'Quattordicesima' | null;
} {
  const norm = (raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
  if (!norm) return { year: null, month: null, specialTag: null };

  let year: number | null = null;
  const ym = norm.match(/\b(20[1-9]\d)\b/);
  if (ym) year = Number(ym[1]);

  let specialTag: 'Tredicesima' | 'Quattordicesima' | null = null;
  if (
    /\btredicesim[ao]\b|\b13[\s°ª^]*(?:ma|esim[ao]|a)?\s*mensilit[aà]?\b|\b13(?:[ª°^]|ma|esim[ao])\b|\bgratifica\s+natalizia\b|\bmese\s*13\b|(?:^|[^\d])13\s*[\/\-_.]\s*(20[1-9]\d)(?:$|[^\d])|(?:^|[^\d])(20[1-9]\d)\s*[\/\-_.]\s*13(?:$|[^\d])/.test(
      norm
    )
  ) {
    specialTag = 'Tredicesima';
  } else if (
    /\bquattordicesim[ao]\b|\b14[\s°ª^]*(?:ma|esim[ao]|a)?\s*mensilit[aà]?\b|\b14(?:[ª°^]|ma|esim[ao])\b|\bmese\s*14\b|(?:^|[^\d])14\s*[\/\-_.]\s*(20[1-9]\d)(?:$|[^\d])|(?:^|[^\d])(20[1-9]\d)\s*[\/\-_.]\s*14(?:$|[^\d])/.test(
      norm
    )
  ) {
    specialTag = 'Quattordicesima';
  }

  let month: number | null = null;
  for (let i = 0; i < ITALIAN_MONTHS.length; i++) {
    const full = ITALIAN_MONTHS[i].toLowerCase();
    const short = ITALIAN_MONTHS_SHORT[i].toLowerCase();
    if (new RegExp(`\\b${full}\\b`).test(norm) || new RegExp(`\\b${short}\\b`).test(norm)) {
      month = i + 1;
      break;
    }
  }

  if (month === null) {
    // Support numeric MM/YYYY, MM-YYYY, MM_YYYY, YYYY-MM, YYYY/MM, YYYY_MM (including 13/14 mensilita)
    const mY = norm.match(/(?:^|[^\d])(0?[1-9]|1[0-4])\s*[/\-_.]\s*(20[1-9]\d)(?:$|[^\d])/);
    const yM = norm.match(/(?:^|[^\d])(20[1-9]\d)\s*[/\-_.]\s*(0?[1-9]|1[0-4])(?:$|[^\d])/);
    if (mY) {
      const mVal = Number(mY[1]);
      if (mVal === 13) {
        month = 12;
        specialTag = specialTag || 'Tredicesima';
      } else if (mVal === 14) {
        month = 6;
        specialTag = specialTag || 'Quattordicesima';
      } else {
        month = mVal;
      }
      if (!year) year = Number(mY[2]);
    } else if (yM) {
      if (!year) year = Number(yM[1]);
      const mVal = Number(yM[2]);
      if (mVal === 13) {
        month = 12;
        specialTag = specialTag || 'Tredicesima';
      } else if (mVal === 14) {
        month = 6;
        specialTag = specialTag || 'Quattordicesima';
      } else {
        month = mVal;
      }
    }
  }

  if (month === null) {
    if (specialTag === 'Tredicesima') {
      month = 12;
    } else if (specialTag === 'Quattordicesima') {
      month = 6;
    }
  }

  return { year, month, specialTag };
}

export function extractMonthAndYearFromDoc(doc: HomeDocumentRecord): {
  year: number | null;
  month: number | null;
  specialTag: 'Tredicesima' | 'Quattordicesima' | null;
  sortMs: number;
} {
  const dateParts = parseItalianDateParts(doc.issueDate);
  const issueMs = parseItalianDateMs(doc.issueDate);

  // Inspect title first so stray month/year tokens inside fileName or notes never hijack the competence period.
  const fromTitle = extractYearAndMonthFromCandidateText(doc.title);
  const fromFile = extractYearAndMonthFromCandidateText(doc.fileName);
  const fromNotes = extractYearAndMonthFromCandidateText(doc.notes);

  const textYear = fromTitle.year ?? fromFile.year ?? fromNotes.year ?? null;
  const textMonth = fromTitle.month ?? fromFile.month ?? fromNotes.month ?? null;
  const textSpecialTag =
    fromTitle.specialTag ?? fromFile.specialTag ?? fromNotes.specialTag ?? null;

  // For cedolini and annual fiscal declarations (CU / 730), the competence period in title/filename
  // always takes priority over an upload/signature date in the following year (e.g. CU 2025 signed 10/03/2026).
  const refTpl = parseRecurringDocumentRef(doc.referenceCode);
  const isFiscalDeclaration =
    refTpl === 'cu_cud' ||
    refTpl === 'modello_730' ||
    looksLikeCertificazioneUnicaText([doc.title, doc.fileName, doc.notes].filter(Boolean).join(' '));

  if (isCedolinoDocument(doc) || isFiscalDeclaration) {
    const resolvedYear = textYear ?? dateParts?.year ?? null;
    const resolvedMonth = isFiscalDeclaration
      ? dateParts && dateParts.year === resolvedYear
        ? dateParts.month
        : textMonth
      : textMonth ?? dateParts?.month ?? null;
    if (resolvedYear && resolvedMonth) {
      const matchingIssueMs =
        dateParts &&
        dateParts.year === resolvedYear &&
        dateParts.month === resolvedMonth &&
        issueMs
          ? issueMs
          : new Date(resolvedYear, resolvedMonth - 1, 1).getTime();
      return {
        year: resolvedYear,
        month: resolvedMonth,
        specialTag: textSpecialTag,
        sortMs: matchingIssueMs,
      };
    }
    if (resolvedYear) {
      const baseMs =
        dateParts && dateParts.year === resolvedYear && issueMs
          ? issueMs
          : issueMs ?? new Date(resolvedYear, 11, 31).getTime();
      return { year: resolvedYear, month: null, specialTag: textSpecialTag, sortMs: baseMs };
    }
  }

  const year = dateParts?.year ?? textYear;
  const month = dateParts?.month ?? textMonth;

  const fallbackMs =
    issueMs ?? (year ? new Date(year, month ? month - 1 : 0, 1).getTime() : 0);

  return { year, month, specialTag: textSpecialTag, sortMs: fallbackMs };
}

function extractDocCreationMs(doc: HomeDocumentRecord): number {
  const fromAttachment = doc.attachmentKey?.match(/^doc_(\d{10,})/)?.[1];
  if (fromAttachment) return Number(fromAttachment);
  const fromId = doc.id?.match(/(\d{12,})/)?.[1];
  if (fromId) return Number(fromId);
  return 0;
}

export function buildRecurringStatusSummaries(
  templates: ResolvedRecurringTemplate[],
  documents: HomeDocumentRecord[],
  now = new Date()
): RecurringTemplateStatusSummary[] {
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  const currentYmIndex = currentYear * 12 + currentMonth;

  const docsByTemplate = new Map<string, HomeDocumentRecord[]>();
  for (const tpl of templates) {
    docsByTemplate.set(tpl.id, []);
  }

  for (const doc of documents) {
    const matchedId = matchRecurringTemplateIdForDocument(doc, templates);
    if (matchedId) {
      docsByTemplate.get(matchedId)?.push(doc);
    }
  }

  return templates.map((template) => {
    const list = [...(docsByTemplate.get(template.id) || [])].sort((a, b) => {
      const ea = extractMonthAndYearFromDoc(a);
      const eb = extractMonthAndYearFromDoc(b);
      const weightMonth = (e: ReturnType<typeof extractMonthAndYearFromDoc>) =>
        e.month === 13 || e.specialTag === 'Tredicesima'
          ? 12.5
          : e.month === 14 || e.specialTag === 'Quattordicesima'
            ? 6.5
            : (e.month ?? 0);
      const yma = (ea.year ?? 0) * 100 + weightMonth(ea);
      const ymb = (eb.year ?? 0) * 100 + weightMonth(eb);
      if (ymb !== yma) return ymb - yma;
      if (eb.sortMs !== ea.sortMs) return eb.sortMs - ea.sortMs;
      const tsDiff = extractDocCreationMs(b) - extractDocCreationMs(a);
      if (tsDiff !== 0) return tsDiff;
      return b.title.localeCompare(a.title, 'it');
    });

    const latestDoc = list[0] || null;
    if (!latestDoc) {
      return {
        template,
        matchedDocs: [],
        latestDoc: null,
        latestYear: null,
        latestMonth: null,
        state: template.cadence === 'richiesta' ? 'opzionale' : 'mancante',
        statusLabel: template.cadence === 'richiesta' ? 'Su richiesta' : 'Nessun file salvato',
      };
    }

    const {
      year: latestYear,
      month: latestMonth,
      specialTag: latestSpecialTag,
    } = extractMonthAndYearFromDoc(latestDoc);

    if (template.cadence === 'mensile') {
      const docYmIndex =
        latestYear && latestMonth ? latestYear * 12 + Math.min(12, latestMonth) : null;
      const shortBadge =
        latestSpecialTag === 'Tredicesima' || latestMonth === 13
          ? '13ª'
          : latestSpecialTag === 'Quattordicesima' || latestMonth === 14
            ? '14ª'
            : latestMonth && latestMonth >= 1 && latestMonth <= 12
              ? ITALIAN_MONTHS_SHORT[latestMonth - 1]
              : null;
      const monthTag =
        latestYear && shortBadge
          ? `${shortBadge} ${latestYear}`
          : latestDoc.issueDate || (latestYear ? String(latestYear) : 'salvato');
      if (docYmIndex !== null && currentYmIndex - docYmIndex <= 1) {
        return {
          template,
          matchedDocs: list,
          latestDoc,
          latestYear,
          latestMonth,
          state: 'aggiornato',
          statusLabel: `Aggiornato · ${monthTag}`,
        };
      }
      return {
        template,
        matchedDocs: list,
        latestDoc,
        latestYear,
        latestMonth,
        state: 'da_produrre',
        statusLabel: `Ultimo: ${monthTag} · Da aggiornare`,
      };
    }

    if (template.cadence === 'annuale') {
      // CU and Modello 730 issued in year N certify income from year N - 1
      const isPreviousIncomeYearDecl = template.id === 'cu_cud' || template.id === 'modello_730';
      const expectedYear = isPreviousIncomeYearDecl ? currentYear - 1 : currentYear;
      if (latestYear && latestYear >= expectedYear) {
        return {
          template,
          matchedDocs: list,
          latestDoc,
          latestYear,
          latestMonth,
          state: 'aggiornato',
          statusLabel: `Aggiornato · ${latestYear}`,
        };
      }
      return {
        template,
        matchedDocs: list,
        latestDoc,
        latestYear,
        latestMonth,
        state: 'da_produrre',
        statusLabel: latestYear
          ? `Ultimo ${latestYear} · Manca ${expectedYear}`
          : `Da rinnovare ${expectedYear}`,
      };
    }

    // Su richiesta
    return {
      template,
      matchedDocs: list,
      latestDoc,
      latestYear,
      latestMonth,
      state: 'opzionale',
      statusLabel: `Ultimo · ${latestDoc.issueDate || latestYear || 'salvato'}`,
    };
  });
}

function formatItalianDateSlash(dt: Date): string {
  const d = String(dt.getDate()).padStart(2, '0');
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  return `${d}/${m}/${dt.getFullYear()}`;
}

export function buildUploadPrefillForRecurringTemplate(
  template: ResolvedRecurringTemplate,
  now = new Date(),
  holder?: CedolinoHolder | null
): {
  title: string;
  category: HomeDocumentCategory;
  provider: string;
  issueDate: string;
  expiryDate: string;
  referenceCode: string;
  notes: string;
  pinned: boolean;
} {
  const year = now.getFullYear();
  const monthName = ITALIAN_MONTHS[now.getMonth()];
  const todayIt = formatItalianDateSlash(now);

  let title = `${template.shortLabel} ${year}`;
  if (template.id === 'giacenza_poste') {
    title = `Giacenza Media Poste ${year}`;
  } else if (template.id === 'isee_inps') {
    title = `Attestazione ISEE ${year}`;
  } else if (template.id === 'giacenza_banca') {
    title = `Giacenza Media ${template.provider !== 'Banca / Home Banking' ? template.provider : 'Banca'} ${year}`;
  } else if (template.id === 'cedolino') {
    title = formatCedolinoTitle({ month: now.getMonth() + 1, year, holder });
  } else if (template.id === 'inps_estratto') {
    title = `Estratto Conto INPS ${year}`;
  } else if (template.id === 'fondo_pensione') {
    title = `Prospetto Fondo Pensione ${year}`;
  } else if (template.id === 'cu_cud') {
    title = `Certificazione Unica (CU) ${year}`;
  } else if (template.id === 'modello_730') {
    title = `Modello 730 / Redditi ${year}`;
  } else if (template.id === 'anpr_certificati') {
    title = `Certificato Anagrafico ANPR ${year}`;
  } else if (template.cadence === 'mensile') {
    title = `${template.title} · ${monthName} ${year}`;
  } else if (template.cadence === 'annuale') {
    title = `${template.title} ${year}`;
  }

  let expiryDate = '';
  if (template.defaultExpiryPolicy === 'end_of_year') {
    expiryDate = `31/12/${year}`;
  } else if (template.defaultExpiryPolicy === 'six_months') {
    const plus6 = new Date(now.getTime());
    plus6.setMonth(plus6.getMonth() + 6);
    expiryDate = formatItalianDateSlash(plus6);
  }

  return {
    title: title.slice(0, 80),
    category: template.category || 'Identità & Fisco',
    provider: template.provider,
    issueDate: todayIt,
    expiryDate,
    referenceCode: buildRecurringDocumentRef(template.id, holder),
    notes: '',
    pinned: template.id === 'isee_inps',
  };
}
