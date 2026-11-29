import {
  BillRecord,
  GsePaymentRecord,
  GsePaymentType,
  TariBillRecord,
  WaterBillRecord,
} from '../types/home';

export const IT_MONTHS_SHORT_LABELS = [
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
] as const;

const IT_MONTH_NAME_TO_INDEX: Record<string, number> = {
  gen: 1,
  gennaio: 1,
  feb: 2,
  febbraio: 2,
  mar: 3,
  marzo: 3,
  apr: 4,
  aprile: 4,
  mag: 5,
  maggio: 5,
  giu: 6,
  giugno: 6,
  lug: 7,
  luglio: 7,
  ago: 8,
  agosto: 8,
  set: 9,
  settembre: 9,
  sett: 9,
  ott: 10,
  ottobre: 10,
  nov: 11,
  novembre: 11,
  dic: 12,
  dicembre: 12,
};

export interface ParsedItalianDate {
  day: number;
  month: number;
  year: number;
  formatted: string; // DD/MM/YYYY
  sortKey: string; // YYYY-MM
}

export function parseItalianDateParts(raw?: string): ParsedItalianDate | null {
  const s = (raw || '').trim();
  if (!s) return null;

  const dmy = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2}|\d{4})$/);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    const rawYear = Number(dmy[3]);
    const year = dmy[3].length === 2 ? 2000 + rawYear : rawYear;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31 && year >= 2010 && year <= 2099) {
      return {
        day,
        month,
        year,
        formatted: `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`,
        sortKey: `${year}-${String(month).padStart(2, '0')}`,
      };
    }
  }

  const iso = s.match(/^(\d{4})[./-](\d{1,2})[./-](\d{1,2})$/);
  if (iso) {
    const year = Number(iso[1]);
    const month = Number(iso[2]);
    const day = Number(iso[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31 && year >= 2010 && year <= 2099) {
      return {
        day,
        month,
        year,
        formatted: `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`,
        sortKey: `${year}-${String(month).padStart(2, '0')}`,
      };
    }
  }

  const textual = s
    .toLowerCase()
    .match(/^(\d{1,2})\s+([a-zà]+)\s+(\d{4})$/i);
  if (textual) {
    const day = Number(textual[1]);
    const month = IT_MONTH_NAME_TO_INDEX[textual[2].toLowerCase()];
    const year = Number(textual[3]);
    if (month && day >= 1 && day <= 31 && year >= 2010 && year <= 2099) {
      return {
        day,
        month,
        year,
        formatted: `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`,
        sortKey: `${year}-${String(month).padStart(2, '0')}`,
      };
    }
  }

  return null;
}

export function parseItalianDateMs(
  rawDate?: string,
  fallbackYear?: number,
  fallbackSortKey?: string
): number | null {
  const parsed = parseItalianDateParts(rawDate);
  if (parsed) {
    return new Date(parsed.year, parsed.month - 1, parsed.day).getTime();
  }
  const sk = (fallbackSortKey || '').trim();
  const ym = sk.match(/^(20\d{2})[-/](\d{1,2})$/);
  if (ym) {
    const y = Number(ym[1]);
    const m = Number(ym[2]);
    if (m >= 1 && m <= 12) {
      return new Date(y, m, 0).getTime();
    }
  }
  if (fallbackYear && fallbackYear >= 2010 && fallbackYear <= 2099) {
    return new Date(fallbackYear, 0, 1).getTime();
  }
  return null;
}

export function formatMonthYearFromDate(
  rawDate?: string,
  fallbackYear?: number,
  includeDay = false
): string {
  const parsed = parseItalianDateParts(rawDate);
  if (parsed) {
    const mLabel = IT_MONTHS_SHORT_LABELS[parsed.month - 1];
    return includeDay
      ? `${parsed.day} ${mLabel} ${parsed.year}`
      : `${mLabel} ${parsed.year}`;
  }
  return fallbackYear && fallbackYear > 2000 ? String(fallbackYear) : '';
}

export function inferBillDateHintFromFileName(fileName?: string): {
  issueDate?: string;
  monthYear?: string;
  year?: number;
} {
  const clean = (fileName || '').trim();
  if (!clean) return {};

  const ymd = clean.match(/(?:^|[^0-9])(20\d{2})[-_.](\d{2})[-_.](\d{2})(?:[^0-9]|$)/);
  if (ymd) {
    const parsed = parseItalianDateParts(`${ymd[3]}/${ymd[2]}/${ymd[1]}`);
    if (parsed) {
      return {
        issueDate: parsed.formatted,
        monthYear: `${IT_MONTHS_SHORT_LABELS[parsed.month - 1]} ${parsed.year}`,
        year: parsed.year,
      };
    }
  }

  const dmy = clean.match(/(?:^|[^0-9])(\d{2})[-_.](\d{2})[-_.](20\d{2})(?:[^0-9]|$)/);
  if (dmy) {
    const parsed = parseItalianDateParts(`${dmy[1]}/${dmy[2]}/${dmy[3]}`);
    if (parsed) {
      return {
        issueDate: parsed.formatted,
        monthYear: `${IT_MONTHS_SHORT_LABELS[parsed.month - 1]} ${parsed.year}`,
        year: parsed.year,
      };
    }
  }

  const compactYmd = clean.match(/(?:^|[^0-9])(20\d{2})(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])(?:[^0-9]|$)/);
  if (compactYmd) {
    const parsed = parseItalianDateParts(`${compactYmd[3]}/${compactYmd[2]}/${compactYmd[1]}`);
    if (parsed) {
      return {
        issueDate: parsed.formatted,
        monthYear: `${IT_MONTHS_SHORT_LABELS[parsed.month - 1]} ${parsed.year}`,
        year: parsed.year,
      };
    }
  }

  const monthWord = clean.match(
    /(?:^|[^a-zà])(gen(?:naio)?|feb(?:braio)?|mar(?:zo)?|apr(?:ile)?|mag(?:gio)?|giu(?:gno)?|lug(?:lio)?|ago(?:sto)?|set(?:tembre)?|ott(?:obre)?|nov(?:embre)?|dic(?:embre)?)[_.\s-]*(20\d{2})\b/i
  );
  if (monthWord) {
    const mIdx = IT_MONTH_NAME_TO_INDEX[monthWord[1].toLowerCase()];
    const year = Number(monthWord[2]);
    if (mIdx && year >= 2010 && year <= 2099) {
      return {
        monthYear: `${IT_MONTHS_SHORT_LABELS[mIdx - 1]} ${year}`,
        year,
      };
    }
  }

  return {};
}

export function isGenericOrFallbackBillPeriod(rawPeriod?: string): boolean {
  const s = (rawPeriod || '').trim();
  if (!s) return true;
  if (/^(?:periodo|periodo\s+importato|periodo\s+da\s+verificare|bolletta|fattura|gse|bonifico\s+gse|tari)$/i.test(s)) {
    return true;
  }
  if (/^(?:fattura|bolletta)\s+\d{1,2}[./-]\d{1,2}[./-](?:20)?\d{2}$/i.test(s)) return true;
  if (/^(?:fattura|bolletta)\s+20\d{2}$/i.test(s)) return true;
  if (/^\d{1,2}[./-]\d{1,2}[./-](?:20)?\d{2}$/.test(s)) return true;
  return false;
}

function monthTokenToShort(token: string): string | null {
  const idx = IT_MONTH_NAME_TO_INDEX[token.toLowerCase()];
  return idx ? IT_MONTHS_SHORT_LABELS[idx - 1] : null;
}

export function formatMonthRangeLabel(
  startMonth: number,
  startYear: number,
  endMonth: number,
  endYear: number
): string {
  const sLabel = IT_MONTHS_SHORT_LABELS[Math.max(0, Math.min(11, startMonth - 1))];
  const eLabel = IT_MONTHS_SHORT_LABELS[Math.max(0, Math.min(11, endMonth - 1))];
  if (startYear === endYear) {
    if (startMonth === endMonth) return `${sLabel} ${endYear}`;
    return `${sLabel} – ${eLabel} ${endYear}`;
  }
  return `${sLabel} ${startYear} – ${eLabel} ${endYear}`;
}

export function normalizeCleanPeriodLabel(
  rawPeriod?: string,
  issueDate?: string,
  year?: number,
  fileName?: string
): string {
  const raw = (rawPeriod || '').trim();

  if (raw && !isGenericOrFallbackBillPeriod(raw)) {
    const cleaned = raw.replace(/\s+/g, ' ').replace(/\s*[-–—]\s*/g, ' – ').trim();

    // e.g. "01 Gennaio 2025 – 30 Aprile 2025" or "Gen 2026 – Feb 2026"
    const twoYearRange = cleaned.match(
      /^(?:dal?\s+)?(?:\d{1,2}\s+)?([A-Za-zà]+)\s+(20\d{2})\s*(?:–|al?)\s*(?:\d{1,2}\s+)?([A-Za-zà]+)\s+(20\d{2})$/i
    );
    if (twoYearRange) {
      const m1 = IT_MONTH_NAME_TO_INDEX[twoYearRange[1].toLowerCase()];
      const y1 = Number(twoYearRange[2]);
      const m2 = IT_MONTH_NAME_TO_INDEX[twoYearRange[3].toLowerCase()];
      const y2 = Number(twoYearRange[4]);
      if (m1 && m2) {
        return formatMonthRangeLabel(m1, y1, m2, y2);
      }
    }

    // e.g. "Gen – Feb 2026" or "da Luglio a Settembre 2025"
    const singleYearRange = cleaned.match(
      /^(?:dal?\s+)?(?:\d{1,2}\s+)?([A-Za-zà]+)\s*(?:–|\/|ad?|al)\s*(?:\d{1,2}\s+)?([A-Za-zà]+)\s+(20\d{2})$/i
    );
    if (singleYearRange) {
      const m1 = IT_MONTH_NAME_TO_INDEX[singleYearRange[1].toLowerCase()];
      const m2 = IT_MONTH_NAME_TO_INDEX[singleYearRange[2].toLowerCase()];
      const y = Number(singleYearRange[3]);
      if (m1 && m2) {
        const startY = m1 > m2 ? y - 1 : y;
        return formatMonthRangeLabel(m1, startY, m2, y);
      }
    }

    // e.g. "1° Quadrimestre 2025" / "2 Trimestre 2025"
    const quarterMatch = cleaned.match(
      /^([1-4])[°ºª]?\s*(quadrimestre|trimestre|bimestre|semestre)\s*(?:anno\s*)?(20\d{2})$/i
    );
    if (quarterMatch) {
      const n = Number(quarterMatch[1]);
      const unit = quarterMatch[2].toLowerCase();
      const qYear = Number(quarterMatch[3]);
      const span =
        unit === 'bimestre' ? 2 : unit === 'trimestre' ? 3 : unit === 'quadrimestre' ? 4 : 6;
      const startMm = Math.min(12, Math.max(1, (n - 1) * span + 1));
      const endMm = Math.min(12, Math.max(1, n * span));
      return formatMonthRangeLabel(startMm, qYear, endMm, qYear);
    }

    // e.g. "Gennaio 2026"
    const singleMonth = cleaned.match(/^([A-Za-zà]+)\s+(20\d{2})$/i);
    if (singleMonth) {
      const mShort = monthTokenToShort(singleMonth[1]);
      if (mShort) return `${mShort} ${singleMonth[2]}`;
    }

    // e.g. "01/07/2025 – 30/09/2025" or "01.07.25 - 30.09.25"
    const dateRange = cleaned.match(
      /^(?:dal?\s+)?(\d{1,2}[./-]\d{1,2}[./-](?:20)?\d{2})\s*(?:–|al?)\s*(\d{1,2}[./-]\d{1,2}[./-](?:20)?\d{2})$/i
    );
    if (dateRange) {
      const d1 = parseItalianDateParts(dateRange[1]);
      const d2 = parseItalianDateParts(dateRange[2]);
      if (d1 && d2) {
        return formatMonthRangeLabel(d1.month, d1.year, d2.month, d2.year);
      }
    }

    return cleaned;
  }

  // Fallback for generic/broken periods (e.g., "Fattura 24/11/2026"):
  const parsedIssue = parseItalianDateParts(issueDate);
  const fileHint = inferBillDateHintFromFileName(fileName);
  if (
    parsedIssue &&
    parsedIssue.formatted !== '24/11/2026' &&
    (!year || year <= 2000 || parsedIssue.year === year)
  ) {
    return `${IT_MONTHS_SHORT_LABELS[parsedIssue.month - 1]} ${parsedIssue.year}`;
  }
  if (fileHint.monthYear) return fileHint.monthYear;
  if (parsedIssue && (!year || year <= 2000 || parsedIssue.year === year)) {
    return `${IT_MONTHS_SHORT_LABELS[parsedIssue.month - 1]} ${parsedIssue.year}`;
  }
  if (year && year > 2000) return String(year);
  const fromIssueDate = formatMonthYearFromDate(issueDate, year);
  if (fromIssueDate) return fromIssueDate;
  return 'Periodo da verificare';
}

export function formatCleanTariPeriodBody(
  rawPeriod?: string,
  issueDate?: string,
  dueDate?: string,
  year?: number
): string {
  const raw = (rawPeriod || '').trim();
  const stripped = raw
    .replace(/^avviso\s+tari\s*[-–·:]*\s*/i, '')
    .replace(/^bolletta\s+tari\s*[-–·:]*\s*/i, '')
    .replace(/^tari\s+/i, '')
    .replace(/\s*[-–—]\s*/g, ' – ')
    .trim();

  if (stripped && !isGenericOrFallbackBillPeriod(stripped)) {
    const looksLikeMonthOrDateRange =
      /(?:gen|feb|mar|apr|mag|giu|lug|ago|set|ott|nov|dic)|\d{1,2}[./-]\d{1,2}[./-](?:20)?\d{2}/i.test(
        stripped
      );
    if (looksLikeMonthOrDateRange) {
      return normalizeCleanPeriodLabel(stripped, issueDate || dueDate, year);
    }
    return stripped;
  }
  const effectiveYear =
    year && year > 2000
      ? year
      : parseItalianDateParts(dueDate)?.year || parseItalianDateParts(issueDate)?.year;
  if (effectiveYear) return String(effectiveYear);
  return formatMonthYearFromDate(issueDate || dueDate) || 'Avviso';
}

export function formatGsePaymentTypeLabel(paymentType?: GsePaymentType): string {
  if (paymentType === 'acconto') return 'Acconto GSE';
  if (paymentType === 'conguaglio') return 'Conguaglio GSE';
  return 'Bonifico GSE';
}

export function formatCleanGsePeriod(
  payment: Pick<GsePaymentRecord, 'paymentDate' | 'year' | 'paymentType' | 'period'>,
  includeDay = false
): string {
  const raw = (payment.period || '').trim();
  const strippedRaw = raw
    .replace(/^(?:Acconto|Conguaglio|Bonifico|Accredito)\s+(?:GSE\s*)?/i, '')
    .trim();

  if (includeDay) {
    const dated = formatMonthYearFromDate(payment.paymentDate, payment.year, true);
    if (dated) return dated;
  }

  if (
    strippedRaw &&
    !isGenericOrFallbackBillPeriod(strippedRaw) &&
    !/^(?:bonifico\s+gse|acconto\s+gse|conguaglio\s+gse|gse|accredito\s+gse|periodo)$/i.test(raw)
  ) {
    return normalizeCleanPeriodLabel(strippedRaw, payment.paymentDate, payment.year);
  }
  return (
    formatMonthYearFromDate(payment.paymentDate, payment.year, includeDay) ||
    String(payment.year || '')
  );
}

export function buildCanonicalGseStoredPeriod(
  paymentDate: string,
  paymentType: GsePaymentType,
  year?: number
): string {
  const mYear = formatMonthYearFromDate(paymentDate, year);
  if (paymentType === 'acconto') return mYear ? `Acconto ${mYear}` : 'Acconto GSE';
  if (paymentType === 'conguaglio') return mYear ? `Conguaglio ${mYear}` : 'Conguaglio GSE';
  return mYear ? `Bonifico ${mYear}` : 'Bonifico GSE';
}

export interface UnifiedBillDisplay {
  title: string;
  cleanPeriod: string;
  subtitleParts: string[];
  kindLabel: string;
}

export function formatElectricityBillDisplay(
  bill: BillRecord,
  isContract: boolean,
  fileName?: string,
  duplicatePeriodCount = 1
): UnifiedBillDisplay {
  if (isContract) {
    const cleanPeriod = normalizeCleanPeriodLabel(
      bill.period,
      bill.issueDate,
      bill.year,
      fileName
    );
    const title = cleanPeriod.toLowerCase().includes('contratto')
      ? cleanPeriod
      : `Contratto Luce · ${bill.supplier} ${bill.year}`;
    return {
      title,
      cleanPeriod,
      subtitleParts: [
        bill.offerName && bill.offerName !== bill.supplier ? bill.offerName : bill.supplier,
        bill.invoiceNumber ? `#${bill.invoiceNumber}` : '',
        bill.issueDate,
      ].filter(Boolean),
      kindLabel: 'Contratto Luce',
    };
  }

  let cleanPeriod = normalizeCleanPeriodLabel(
    bill.period,
    bill.issueDate,
    bill.year,
    fileName
  );
  if (duplicatePeriodCount > 1 && bill.invoiceNumber) {
    cleanPeriod = `${cleanPeriod} (#${bill.invoiceNumber})`;
  }
  return {
    title: `Luce · ${cleanPeriod}`,
    cleanPeriod,
    subtitleParts: [
      bill.supplier || 'Fornitore Luce',
      bill.invoiceNumber ? `#${bill.invoiceNumber}` : '',
      bill.kwh > 0 ? `${bill.kwh} kWh` : '',
      bill.issueDate,
    ].filter(Boolean),
    kindLabel: 'Luce',
  };
}

export function formatWaterBillDisplay(
  bill: WaterBillRecord,
  fileName?: string,
  duplicatePeriodCount = 1
): UnifiedBillDisplay {
  let cleanPeriod = normalizeCleanPeriodLabel(
    bill.period,
    bill.issueDate,
    bill.year,
    fileName
  );
  if (duplicatePeriodCount > 1 && bill.invoiceNumber) {
    cleanPeriod = `${cleanPeriod} (#${bill.invoiceNumber})`;
  }
  return {
    title: `Acqua · ${cleanPeriod}`,
    cleanPeriod,
    subtitleParts: [
      'AcegasApsAmga',
      bill.invoiceNumber ? `#${bill.invoiceNumber}` : '',
      bill.cubicMeters > 0 ? `${bill.cubicMeters.toFixed(1).replace('.', ',')} m³` : '',
      bill.issueDate,
    ].filter(Boolean),
    kindLabel: 'Acqua',
  };
}

export function formatTariBillDisplay(
  bill: TariBillRecord,
  duplicatePeriodCount = 1
): UnifiedBillDisplay {
  let cleanPeriod = formatCleanTariPeriodBody(
    bill.period,
    bill.issueDate,
    bill.dueDate,
    bill.year
  );
  if (duplicatePeriodCount > 1 && bill.noticeNumber) {
    cleanPeriod = `${cleanPeriod} (#${bill.noticeNumber})`;
  }
  const cleanSupplier = (bill.supplier || 'AcegasApsAmga')
    .replace(/\s*\(TARI\)\s*/i, '')
    .replace(/\s*\/\s*TARI\s*/i, '')
    .trim();
  return {
    title: `TARI · ${cleanPeriod}`,
    cleanPeriod,
    subtitleParts: [
      cleanSupplier || 'AcegasApsAmga',
      bill.noticeNumber ? `#${bill.noticeNumber}` : '',
      bill.issueDate || bill.dueDate,
    ].filter(Boolean),
    kindLabel: 'TARI',
  };
}

export function formatGsePaymentDisplay(
  payment: GsePaymentRecord,
  duplicateMonthCount = 1
): UnifiedBillDisplay {
  const prefix = formatGsePaymentTypeLabel(payment.paymentType);
  const rawClean = formatCleanGsePeriod(payment, duplicateMonthCount > 1);
  // Avoid repeating "Acconto Acconto ..." or "Bonifico Bonifico ..."
  let cleanPeriod =
    rawClean.replace(/^(?:Acconto|Conguaglio|Bonifico)\s+/i, '').trim() || rawClean;
  if (duplicateMonthCount > 1 && payment.reference) {
    cleanPeriod = `${cleanPeriod} (#${payment.reference})`;
  }

  return {
    title: cleanPeriod ? `${prefix} · ${cleanPeriod}` : prefix,
    cleanPeriod: cleanPeriod || prefix,
    subtitleParts: [
      'GSE Scambio sul Posto',
      payment.reference ? `#${payment.reference}` : '',
      payment.kwhInjected ? `${payment.kwhInjected} kWh immessi` : '',
      payment.paymentDate,
    ].filter(Boolean),
    kindLabel: 'GSE',
  };
}
