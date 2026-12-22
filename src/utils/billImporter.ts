import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { BillRecord, TariBillRecord, WaterBillRecord } from '../types/home';
import {
  formatMonthRangeLabel,
  formatMonthYearFromDate,
  inferBillDateHintFromFileName,
  normalizeCleanPeriodLabel,
  parseItalianDateParts,
} from './billNaming';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export type ImportedBillDraft =
  | {
      id: string;
      kind: 'luce';
      fileName: string;
      sourceFile?: File;
      sourceFileFingerprint?: string;
      confidence: 'alta' | 'media' | 'manuale';
      rawPreview: string;
      data: BillRecord;
    }
  | {
      id: string;
      kind: 'acqua';
      fileName: string;
      sourceFile?: File;
      sourceFileFingerprint?: string;
      confidence: 'alta' | 'media' | 'manuale';
      rawPreview: string;
      data: Omit<WaterBillRecord, 'id'>;
    }
  | {
      id: string;
      kind: 'tari';
      fileName: string;
      sourceFile?: File;
      sourceFileFingerprint?: string;
      confidence: 'alta' | 'media' | 'manuale';
      rawPreview: string;
      data: Omit<TariBillRecord, 'id'>;
    };

export class DuplicateBillError extends Error {
  constructor(message = 'Bolletta già presente in archivio: importazione ignorata.') {
    super(message);
    this.name = 'DuplicateBillError';
  }
}

export type BillImportIdentityCandidate =
  | { kind: 'luce'; data: BillRecord; sourceFileFingerprint?: string }
  | { kind: 'acqua'; data: Omit<WaterBillRecord, 'id'>; sourceFileFingerprint?: string }
  | { kind: 'tari'; data: Omit<TariBillRecord, 'id'>; sourceFileFingerprint?: string };

function normalizeBillIdentity(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function stripLeadingZerosIfNumeric(value: string): string {
  if (/^\d+$/.test(value)) {
    return value.replace(/^0+(?=\d)/, '');
  }
  return value;
}

function amountIdentity(value: number): string {
  return (Number.isFinite(value) ? value : 0).toFixed(2);
}

function quantityIdentity(value: number, decimals = 2): string {
  return (Number.isFinite(value) ? value : 0).toFixed(decimals);
}

function normalizeDateIdentity(raw: string | undefined): string {
  if (!raw) return '';
  const parsed = parseItalianDateParts(raw.trim());
  if (parsed) {
    return `${parsed.year}${String(parsed.month).padStart(2, '0')}${String(parsed.day).padStart(2, '0')}`;
  }
  const iso = raw.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) {
    return `${iso[1]}${iso[2]}${iso[3]}`;
  }
  return '';
}

function extractMonthRangeParts(
  raw: string | undefined,
  fallbackYear?: number
): { startMm: string; endMm: string; endYear: string; isMultiMonth: boolean; key: string } | null {
  const source = (raw || '').trim();
  if (!source) return null;

  // 1. Numeric full date range: e.g. "01/10/2026 - 30/11/2026", "01.10.26 – 30.11.26"
  const numDateRange = source.match(
    /(\d{1,2}\s*[./-]\s*\d{1,2}\s*[./-]\s*(?:20)?\d{2})\s*(?:fino\s+al|al|a|[-–—/])\s*(\d{1,2}\s*[./-]\s*\d{1,2}\s*[./-]\s*(?:20)?\d{2})/i
  );
  if (numDateRange) {
    const d1 = parseItalianDateParts(numDateRange[1].replace(/\s*([./-])\s*/g, '$1'));
    const d2 = parseItalianDateParts(numDateRange[2].replace(/\s*([./-])\s*/g, '$1'));
    if (d1 && d2) {
      const startMm = String(d1.month).padStart(2, '0');
      const endMm = String(d2.month).padStart(2, '0');
      const endYear = String(d2.year);
      const isMultiMonth = d1.year !== d2.year || d1.month !== d2.month;
      return {
        startMm,
        endMm,
        endYear,
        isMultiMonth,
        key: isMultiMonth ? `${startMm}-${endMm}-${endYear}` : `${endMm}-${endYear}`,
      };
    }
  }

  // 2. ISO / numeric month range: e.g. "2026-10 / 2026-11" or "10/2026 - 11/2026"
  const isoMonthRange = source.match(
    /\b(20\d{2})[-/](0?[1-9]|1[0-2])\s*(?:[-–—/,]|al?|e)\s*(20\d{2})[-/](0?[1-9]|1[0-2])\b/i
  );
  if (isoMonthRange) {
    const startMm = isoMonthRange[2].padStart(2, '0');
    const endMm = isoMonthRange[4].padStart(2, '0');
    const endYear = isoMonthRange[3];
    const isMultiMonth = isoMonthRange[1] !== isoMonthRange[3] || startMm !== endMm;
    return {
      startMm,
      endMm,
      endYear,
      isMultiMonth,
      key: isMultiMonth ? `${startMm}-${endMm}-${endYear}` : `${endMm}-${endYear}`,
    };
  }
  const mmYyyyRange = source.match(
    /\b(0?[1-9]|1[0-2])\/(20\d{2})\s*(?:[-–—/,]|al?|e)\s*(0?[1-9]|1[0-2])\/(20\d{2})\b/i
  );
  if (mmYyyyRange) {
    const startMm = mmYyyyRange[1].padStart(2, '0');
    const endMm = mmYyyyRange[3].padStart(2, '0');
    const endYear = mmYyyyRange[4];
    const isMultiMonth = mmYyyyRange[2] !== mmYyyyRange[4] || startMm !== endMm;
    return {
      startMm,
      endMm,
      endYear,
      isMultiMonth,
      key: isMultiMonth ? `${startMm}-${endMm}-${endYear}` : `${endMm}-${endYear}`,
    };
  }

  // 3. Textual Italian month names (also handles compact "OTT-NOV2026", "Ott/Nov '26", "Ottobre Novembre 2026")
  const clean = source
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/['’](\d{2})\b/g, ' 20$1')
    .replace(/([A-Z])(\d{4})\b/g, '$1 $2');
  const monthMatches: string[] = [];
  const monthRe =
    /\b(GENNAIO|FEBBRAIO|MARZO|APRILE|MAGGIO|GIUGNO|LUGLIO|AGOSTO|SETTEMBRE|OTTOBRE|NOVEMBRE|DICEMBRE|GEN|FEB|MAR|APR|MAG|GIU|LUG|AGO|SETT|SET|OTT|NOV|DIC)\b/g;
  let m: RegExpExecArray | null;
  while ((m = monthRe.exec(clean)) !== null) {
    const code = IT_MONTHS_SHORT[m[1] === 'SETT' ? 'SET' : m[1]];
    if (code) monthMatches.push(code);
  }
  const yearMatches = clean.match(/\b(20\d{2})\b/g) || [];
  const endYear =
    yearMatches.length > 0
      ? yearMatches[yearMatches.length - 1]
      : fallbackYear && fallbackYear >= 2000
        ? String(fallbackYear)
        : '';

  if (monthMatches.length >= 2 && endYear) {
    const startMm = monthMatches[0];
    const endMm = monthMatches[monthMatches.length - 1];
    const startYear = yearMatches.length >= 2 ? yearMatches[0] : endYear;
    const isMultiMonth = startYear !== endYear || startMm !== endMm;
    return {
      startMm,
      endMm,
      endYear,
      isMultiMonth,
      key: isMultiMonth ? `${startMm}-${endMm}-${endYear}` : `${endMm}-${endYear}`,
    };
  }
  if (monthMatches.length === 1 && endYear) {
    return {
      startMm: monthMatches[0],
      endMm: monthMatches[0],
      endYear,
      isMultiMonth: false,
      key: `${monthMatches[0]}-${endYear}`,
    };
  }
  return null;
}

function normalizePeriodIdentity(raw: string | undefined, fallbackYear?: number, fallbackSortKey?: string): string {
  const parts = extractMonthRangeParts(raw, fallbackYear);
  if (parts) return parts.key;
  if (fallbackSortKey && /^\d{4}-\d{2}$/.test(fallbackSortKey.trim())) {
    return fallbackSortKey.trim();
  }
  const normalized = normalizeBillIdentity((raw || '').trim());
  if (normalized) return normalized;
  return fallbackYear && fallbackYear >= 2000 ? String(fallbackYear) : '';
}

function canonicalElectricitySupplierKey(raw: string | undefined): string {
  const s = (raw || '').toLowerCase();
  if (!s.trim()) return 'generic';
  if (s.includes('edison')) return 'edison';
  if (s.includes('octopus')) return 'octopus';
  if (s.includes('plenitude') || /\beni\b/.test(s)) return 'plenitude';
  if (s.includes('enel')) return 'enel';
  if (s.includes('engie')) return 'engie';
  if (s.includes('sorgenia')) return 'sorgenia';
  if (/\bnen\b/.test(s)) return 'nen';
  if (s.includes('a2a')) return 'a2a';
  if (s.includes('hera')) return 'hera';
  if (s.includes('acea')) return 'acea';
  if (s.includes('illumia')) return 'illumia';
  const norm = normalizeBillIdentity(s);
  if (!norm || norm === 'fornitoreluce' || norm === 'luce' || norm === 'energia') {
    return 'generic';
  }
  return norm;
}

function isContractLikeElectricityBill(data: BillRecord): boolean {
  const hay = `${data.invoiceNumber || ''} ${data.offerName || ''} ${data.period || ''}`.toLowerCase();
  return /\bcontratto\b/.test(hay);
}

export function isUnhashedSyntheticBillId(value: string): boolean {
  const trimmed = value.trim();
  return (
    /^(?:tari|luce|imp|h2o|acqua|edison)(?:_|$)/i.test(trimmed) &&
    !/_[0-9a-f]{8}$/i.test(trimmed)
  );
}

export function isSyntheticBillId(value: string): boolean {
  const trimmed = value.trim();
  return /^(?:tari|luce|imp|h2o|acqua|edison)(?:_|$)/i.test(trimmed);
}

export function getBillImportIdentityKeys(candidate: BillImportIdentityCandidate): string[] {
  const keys = new Set<string>();
  const { kind, data, sourceFileFingerprint } = candidate;
  if (sourceFileFingerprint) keys.add(`file:${sourceFileFingerprint}`);

  if (kind === 'luce') {
    const supplier = normalizeBillIdentity(data.supplier) || 'luce';
    const supplierCanon = canonicalElectricitySupplierKey(data.supplier);
    const isContract = isContractLikeElectricityBill(data);
    const rawInvoice = (data.invoiceNumber || '').trim();
    const invoice = normalizeBillIdentity(rawInvoice);
    const invoiceNoZeros = stripLeadingZerosIfNumeric(invoice);
    const synthetic = !rawInvoice || isSyntheticBillId(rawInvoice);

    if (invoice) {
      keys.add(`luce:invoice:${supplier}:${invoice}`);
      if (supplierCanon !== supplier) {
        keys.add(`luce:invoice:${supplierCanon}:${invoice}`);
      }
      if (invoiceNoZeros !== invoice) {
        keys.add(`luce:invoice:${supplier}:${invoiceNoZeros}`);
        if (supplierCanon !== supplier) {
          keys.add(`luce:invoice:${supplierCanon}:${invoiceNoZeros}`);
        }
      }
      if (!synthetic && invoice.length >= 4) {
        keys.add(`luce:invnum:${invoice}`);
        if (invoiceNoZeros.length >= 4) {
          keys.add(`luce:invnum:${invoiceNoZeros}`);
        }
      }
    }

    const issueNorm = normalizeDateIdentity(data.issueDate);
    const rangeParts = extractMonthRangeParts(data.period, data.year);
    const periodNorm = normalizePeriodIdentity(data.period, data.year, data.sortKey);
    const kwhVal = Number(data.kwh) || 0;
    const totalVal = Number(data.totalPaid) || 0;

    if (issueNorm && kwhVal > 0 && totalVal > 0) {
      keys.add(`luce:date_kwh_tot:${issueNorm}:${Math.round(kwhVal)}:${amountIdentity(totalVal)}`);
    }
    if (periodNorm && kwhVal > 0 && totalVal > 0) {
      keys.add(`luce:period_kwh_tot:${periodNorm}:${Math.round(kwhVal)}:${amountIdentity(totalVal)}`);
    }
    if (!isContract) {
      if (periodNorm && totalVal > 0) {
        keys.add(`luce:period_tot:${periodNorm}:${amountIdentity(totalVal)}`);
      }
      if (issueNorm && totalVal > 0) {
        keys.add(`luce:date_tot:${issueNorm}:${amountIdentity(totalVal)}`);
      }
      if (rangeParts?.isMultiMonth) {
        keys.add(`luce:range:${supplierCanon}:${rangeParts.key}`);
        keys.add(`luce:range_any:${rangeParts.key}`);
      }
    }
  } else if (kind === 'acqua') {
    const rawInvoice = (data.invoiceNumber || '').trim();
    const invoice = normalizeBillIdentity(rawInvoice);
    const invoiceNoZeros = stripLeadingZerosIfNumeric(invoice);

    if (invoice) {
      keys.add(`acqua:invoice:${invoice}`);
      if (invoiceNoZeros !== invoice && invoiceNoZeros.length >= 4) {
        keys.add(`acqua:invoice:${invoiceNoZeros}`);
      }
    }

    const issueNorm = normalizeDateIdentity(data.issueDate);
    const rangeParts = extractMonthRangeParts(data.period, data.year);
    const periodNorm = normalizePeriodIdentity(data.period, data.year);
    const mcVal = Number(data.cubicMeters) || 0;
    const totalVal = Number(data.totalPaid) || 0;

    if (issueNorm && mcVal > 0 && totalVal > 0) {
      keys.add(`acqua:date_mc_tot:${issueNorm}:${quantityIdentity(mcVal, 2)}:${amountIdentity(totalVal)}`);
    }
    if (periodNorm && mcVal > 0 && totalVal > 0) {
      keys.add(`acqua:period_mc_tot:${periodNorm}:${quantityIdentity(mcVal, 2)}:${amountIdentity(totalVal)}`);
    }
    if (periodNorm && totalVal > 0) {
      keys.add(`acqua:period_tot:${periodNorm}:${amountIdentity(totalVal)}`);
    }
    if (issueNorm && totalVal > 0) {
      keys.add(`acqua:date_tot:${issueNorm}:${amountIdentity(totalVal)}`);
    }
    if (rangeParts?.isMultiMonth) {
      keys.add(`acqua:range:${rangeParts.key}`);
    }
  } else {
    const supplier = normalizeBillIdentity(data.supplier) || 'tari';
    const rawNotice = (data.noticeNumber || '').trim();
    const notice = normalizeBillIdentity(rawNotice);
    const noticeNoZeros = stripLeadingZerosIfNumeric(notice);
    const synthetic = !rawNotice || isSyntheticBillId(rawNotice);

    if (notice) {
      keys.add(`tari:notice:${supplier}:${notice}`);
      if (noticeNoZeros !== notice) {
        keys.add(`tari:notice:${supplier}:${noticeNoZeros}`);
      }
      if (!synthetic && notice.length >= 4) {
        keys.add(`tari:notnum:${notice}`);
        if (noticeNoZeros.length >= 4) {
          keys.add(`tari:notnum:${noticeNoZeros}`);
        }
      }
    }

    const dueNorm = normalizeDateIdentity(data.dueDate);
    const issueNorm = normalizeDateIdentity(data.issueDate);
    const periodNorm = normalizePeriodIdentity(data.period, data.year);
    const totalVal = Number(data.totalPaid) || 0;

    if (dueNorm && periodNorm && totalVal > 0) {
      keys.add(`tari:due_period_tot:${dueNorm}:${periodNorm}:${amountIdentity(totalVal)}`);
    }
    if (dueNorm && issueNorm && totalVal > 0) {
      keys.add(`tari:due_issue_tot:${dueNorm}:${issueNorm}:${amountIdentity(totalVal)}`);
    }
    if (dueNorm && totalVal > 0) {
      keys.add(`tari:due_tot:${dueNorm}:${amountIdentity(totalVal)}`);
    }
    if (periodNorm && totalVal > 0 && !/^\d{4}$/.test(periodNorm)) {
      keys.add(`tari:period_tot:${periodNorm}:${amountIdentity(totalVal)}`);
    }
  }

  return Array.from(keys);
}

export function buildBillIdentityKeySet(candidates: BillImportIdentityCandidate[]): Set<string> {
  const keys = new Set<string>();
  for (const candidate of candidates) {
    for (const key of getBillImportIdentityKeys(candidate)) {
      keys.add(key);
    }
  }
  return keys;
}

const IT_MONTHS_SHORT: Record<string, string> = {
  GEN: '01',
  GENNAIO: '01',
  FEB: '02',
  FEBBRAIO: '02',
  MAR: '03',
  MARZO: '03',
  APR: '04',
  APRILE: '04',
  MAG: '05',
  MAGGIO: '05',
  GIU: '06',
  GIUGNO: '06',
  LUG: '07',
  LUGLIO: '07',
  AGO: '08',
  AGOSTO: '08',
  SET: '09',
  SETTEMBRE: '09',
  OTT: '10',
  OTTOBRE: '10',
  NOV: '11',
  NOVEMBRE: '11',
  DIC: '12',
  DICEMBRE: '12',
};

export function parseItNumber(raw: string | undefined): number {
  if (!raw) return 0;
  let cleaned = raw.trim().replace(/[€"\s]/g, '');
  // Handle European formatting like 1.234,56 vs 123.45
  if (cleaned.includes(',') && cleaned.includes('.')) {
    if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (cleaned.includes(',')) {
    cleaned = cleaned.replace(',', '.');
  }
  const val = Number.parseFloat(cleaned);
  return Number.isFinite(val) && val >= 0 ? val : 0;
}

interface PdfTextChunkItem {
  str: string;
  x: number;
  y: number;
  width: number;
  fontSize: number;
}

export interface PdfLayoutChunk {
  str: string;
  x: number;
  xEnd: number;
  y: number;
  page: number;
}

export interface PdfExtractedInspection {
  text: string;
  denseText: string;
  layoutText?: string;
  layoutRows?: PdfLayoutChunk[][];
  metadataText: string;
  pdfDate: Date | null;
}

function parsePdfDateString(raw: unknown): Date | null {
  if (typeof raw !== 'string') return null;
  const m = raw.trim().match(/^(?:D:)?(20[1-3]\d)(\d{2})(\d{2})?/i);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = m[3] ? Number(m[3]) : 1;
  if (year < 2015 || year > 2039 || month < 1 || month > 12) return null;
  const safeDay = day >= 1 && day <= 31 ? day : 1;
  return new Date(year, month - 1, safeDay);
}

export async function extractPdfTextAndMetadataFromBytes(
  pdfBytes: Uint8Array,
  maxPages = 10
): Promise<PdfExtractedInspection> {
  // Clone bytes because pdfjs transfers the underlying ArrayBuffer to its worker (detaching it).
  const loadingTask = pdfjsLib.getDocument({ data: pdfBytes.slice() });
  const pdf = await loadingTask.promise;
  try {
    const pageLimit = Math.min(maxPages, pdf.numPages);
    const pageTexts: string[] = [];
    const pageDenseTexts: string[] = [];

    for (let p = 1; p <= pageLimit; p++) {
      const page = await pdf.getPage(p);
      const content = await page.getTextContent();
      const chunks: PdfTextChunkItem[] = [];
      for (const item of content.items) {
        if (!('str' in item)) continue;
        const rawStr = item.str || '';
        const str = rawStr.replace(/\s+/g, ' ').trim();
        if (!str) continue;
        const tr = item.transform || [1, 0, 0, 1, 0, 0];
        const width = Number((item as { width?: number }).width || 0);
        const fontSize = Math.max(Math.abs(Number(tr[0] || 0)), Math.abs(Number(tr[3] || 0)), 8);
        chunks.push({
          str,
          x: Number(tr[4] || 0),
          y: Number(tr[5] || 0),
          width: Number.isFinite(width) ? width : 0,
          fontSize,
        });
      }

      // Group chunks sharing the same horizontal baseline (within 4.5pt) so multi-column tables stay aligned.
      chunks.sort((a, b) => b.y - a.y || a.x - b.x);
      const rows: PdfTextChunkItem[][] = [];
      for (const chunk of chunks) {
        const existingRow = rows.find((r) => Math.abs(r[0].y - chunk.y) <= 4.5);
        if (existingRow) {
          existingRow.push(chunk);
        } else {
          rows.push([chunk]);
        }
      }

      const lines: string[] = [];
      const denseLines: string[] = [];
      for (const row of rows) {
        row.sort((a, b) => a.x - b.x);
        const stdLine = row.map((r) => r.str).join(' ').replace(/\s+/g, ' ').trim();
        if (stdLine) lines.push(stdLine);

        // Reconstruct split glyphs (e.g. "F" "e" "b" "b" "r" "a" "i" "o") without breaking spaced columns
        let denseLine = '';
        for (let i = 0; i < row.length; i++) {
          const cur = row[i];
          if (i === 0) {
            denseLine = cur.str;
            continue;
          }
          const prev = row[i - 1];
          const prevEnd = prev.x + (prev.width > 0 ? prev.width : prev.str.length * prev.fontSize * 0.45);
          const gap = cur.x - prevEnd;
          const tightThreshold = Math.max(1.8, Math.min(prev.fontSize, cur.fontSize) * 0.24);
          if (gap <= tightThreshold) {
            denseLine += cur.str;
          } else {
            denseLine += ` ${cur.str}`;
          }
        }
        const cleanedDense = denseLine.replace(/\s+/g, ' ').trim();
        if (cleanedDense) denseLines.push(cleanedDense);
      }

      if (lines.length > 0) pageTexts.push(lines.join('\n'));
      if (denseLines.length > 0) pageDenseTexts.push(denseLines.join('\n'));
    }

    let metadataText = '';
    let pdfDate: Date | null = null;
    try {
      const meta = await pdf.getMetadata();
      const info = (meta?.info || {}) as Record<string, unknown>;
      const metaParts = [info.Title, info.Subject, info.Keywords, info.Author]
        .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
        .map((v) => v.trim());
      metadataText = metaParts.join(' · ');
      pdfDate = parsePdfDateString(info.CreationDate) || parsePdfDateString(info.ModDate);
    } catch {
      metadataText = '';
      pdfDate = null;
    }

    return {
      text: pageTexts.join('\n'),
      denseText: pageDenseTexts.join('\n'),
      metadataText,
      pdfDate,
    };
  } finally {
    await loadingTask.destroy();
  }
}

export async function extractPdfTextFromBytes(
  pdfBytes: Uint8Array,
  maxPages = 10
): Promise<string> {
  const res = await extractPdfTextAndMetadataFromBytes(pdfBytes, maxPages);
  return res.text;
}

interface MoneyCandidate {
  value: number;
  score: number;
  index: number;
}

function isDisqualifiedAmountContext(
  segment: string,
  matchStart: number,
  matchEnd: number,
  isBareInteger: boolean,
  val: number
): boolean {
  const before = segment.slice(Math.max(0, matchStart - 28), matchStart).toLowerCase();
  const after = segment.slice(matchEnd, Math.min(segment.length, matchEnd + 28)).toLowerCase();

  if (/^\s*\/(?:kwh|smc|mc|m3|m³|mese|anno|giorn)/i.test(after)) return true;
  if (/^\s*(?:€\/kwh|€\/smc|€\/mc|€\/m3|€\/m³)/i.test(after)) return true;
  if (/^\s*(?:%|kwh|smc|m³|m3|mq|m²|m2)\b/i.test(after)) return true;
  if (/^\s*[./-]\s*\d{2,4}\b/.test(after) || /\b\d{1,2}\s*[./-]\s*$/.test(before)) return true;

  if (isBareInteger) {
    if (val >= 2015 && val <= 2099) return true;
    if (
      /\b(?:pag\.?|pagina|rate|rata|n\.?|n°|nr\.?|cod\.?|codice|avviso|art\.?|comma|componenti|occupanti|persone|anno|dal|al)\s*[:.]?\s*$/.test(
        before
      )
    ) {
      return true;
    }
    if (
      /^\s*(?:rate|rata|componenti|occupanti|persone|mq|m2|m³|mc|kwh|gg|giorni|mesi|anni|°|º|ª|di\s+\d+)\b/.test(
        after
      )
    ) {
      return true;
    }
  }
  return false;
}

function collectMoneyCandidates(
  segment: string,
  allowBareInteger: boolean,
  baseScore: number
): MoneyCandidate[] {
  const out: MoneyCandidate[] = [];
  const seenOffsets = new Set<string>();

  const pushCandidate = (
    rawNum: string,
    startIdx: number,
    endIdx: number,
    bonus: number,
    isBareInteger: boolean
  ) => {
    const val = Math.round(parseItNumber(rawNum) * 100) / 100;
    if (!(val > 0 && val < 50000)) return;
    if (isDisqualifiedAmountContext(segment, startIdx, endIdx, isBareInteger, val)) return;
    const key = `${startIdx}:${val}`;
    if (seenOffsets.has(key)) return;
    seenOffsets.add(key);
    out.push({ value: val, score: baseScore + bonus, index: startIdx });
  };

  // 1. Prefix currency symbol: € 260,00 or EUR 260
  for (const m of segment.matchAll(
    /(?:€|eur)\s*(\d{1,4}(?:\.\d{3})*(?:,\d{1,2})?|\d{1,4}(?:\.\d{2})?)(?!\d)/gi
  )) {
    const idx = m.index ?? 0;
    const hasDecimals = /[.,]\d{2}$/.test(m[1]);
    pushCandidate(m[1], idx, idx + m[0].length, hasDecimals ? 45 : 35, false);
  }

  // 2. Italian decimal format (e.g. 260,00 or 1.260,00) optionally followed by €
  for (const m of segment.matchAll(/(\d{1,4}(?:\.\d{3})*,\d{2})(?:\s*(?:€|eur))?(?!\d)/gi)) {
    const idx = m.index ?? 0;
    const hasEur = /€|eur/i.test(m[0]);
    pushCandidate(m[1], idx, idx + m[0].length, hasEur ? 45 : 30, false);
  }

  // 3. Explicit trailing currency symbol on integer/dot amount (e.g. 260 €)
  for (const m of segment.matchAll(/(\d{1,4}(?:\.\d{3})*(?:[.,]\d{1,2})?)\s*(?:€|eur)\b/gi)) {
    const idx = m.index ?? 0;
    const hasDecimals = /[.,]\d{2}$/.test(m[1]);
    pushCandidate(m[1], idx, idx + m[0].length, hasDecimals ? 42 : 34, false);
  }

  // 4. Bare integers ONLY on strict summary lines when no currency/decimal match exists
  if (allowBareInteger && out.length === 0) {
    for (const m of segment.matchAll(/\b(\d{1,5})\b/g)) {
      const idx = m.index ?? 0;
      pushCandidate(m[1], idx, idx + m[0].length, 8, true);
    }
  }

  return out;
}

function isExcludedTotalLine(line: string): boolean {
  const hasStrongTotalHeader =
    /\b(?:totale\s+(?:complessivo\s+)?da\s+pagare|importo\s+(?:totale\s+)?da\s+pagare|totale\s+avviso|totale\s+dovuto|totale\s+fattura|totale\s+bolletta|netto\s+a\s+pagare|importototaledocumento)\b/i.test(
      line
    );
  if (hasStrongTotalHeader) return false;
  return /\b(?:bollo|marca\s+da\s+bollo|imposta\s+di\s+bollo|spese\s+(?:di\s+)?(?:spedizione|postali|notifica|incasso)|arrotondament|canone\s+(?:tv|rai)|addebito\s+canone|quota\s+fissa|quota\s+variabile|1[°ºª]?\s*rata|2[°ºª]?\s*rata|3[°ºª]?\s*rata|4[°ºª]?\s*rata|rata\s+[1-4]|prima\s+rata|seconda\s+rata)\b/i.test(
    line
  );
}

export function extractBillMonetaryAmount(
  text: string,
  options?: { allowSmallAmounts?: boolean }
): number {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  if (lines.length === 0) return 0;

  const tier1Regex =
    /\b(?:totale\s+(?:complessivo\s+)?da\s+pagare|importo\s+(?:totale\s+)?da\s+pagare|totale\s+avviso|totale\s+dovuto|totale\s+fattura|totale\s+bolletta|netto\s+a\s+pagare|importototaledocumento)\b/i;
  const tier2Regex =
    /\b(?:importo\s+totale|totale\s+documento|totale\s+addebito|totale\s+utenza|importo\s+avviso|da\s+pagare(?:\s+entro)?|saldo\s+da\s+pagare|unica\s+soluzione)\b/i;
  const tier3Regex = /\b(?:importo|totale|dovuto|pagare)\b/i;

  const tier1Candidates: MoneyCandidate[] = [];
  const tier2Candidates: MoneyCandidate[] = [];
  const tier3Candidates: MoneyCandidate[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const t1Match = line.match(tier1Regex);
    if (t1Match) {
      const matchStart = t1Match.index ?? 0;
      const afterLabel = line.slice(matchStart + t1Match[0].length);
      const isRataContext = /\b(?:rata\s+[1-4]|1[°ºª]?\s*rata|2[°ºª]?\s*rata)\b/i.test(
        `${lines[i - 1] || ''} ${line}`
      );
      const rataPenalty = isRataContext ? -18 : 0;

      // Prefer values immediately after the label on the same line, then anywhere on the same line
      const afterCands = collectMoneyCandidates(afterLabel, true, 120 + rataPenalty);
      const sameLineCands =
        afterCands.length > 0 ? afterCands : collectMoneyCandidates(line, true, 105 + rataPenalty);
      if (sameLineCands.length > 0) {
        tier1Candidates.push(...sameLineCands);
      } else {
        // Boxed layout where the label sits above the amount on the next 1-2 visual lines
        for (let offset = 1; offset <= 2 && i + offset < lines.length; offset++) {
          const nextLine = lines[i + offset];
          if (isExcludedTotalLine(nextLine)) break;
          const nextCands = collectMoneyCandidates(nextLine, offset === 1, 100 - offset * 5 + rataPenalty);
          if (nextCands.length > 0) {
            tier1Candidates.push(...nextCands);
            break;
          }
        }
      }
      continue;
    }

    if (isExcludedTotalLine(line)) continue;

    const t2Match = line.match(tier2Regex);
    if (t2Match) {
      const matchStart = t2Match.index ?? 0;
      const afterLabel = line.slice(matchStart + t2Match[0].length);
      const cands =
        collectMoneyCandidates(afterLabel, false, 80).length > 0
          ? collectMoneyCandidates(afterLabel, false, 80)
          : collectMoneyCandidates(line, false, 70);
      if (cands.length > 0) {
        tier2Candidates.push(...cands);
      } else if (i + 1 < lines.length && !isExcludedTotalLine(lines[i + 1])) {
        tier2Candidates.push(...collectMoneyCandidates(lines[i + 1], false, 64));
      }
      continue;
    }

    if (tier3Regex.test(line)) {
      const cands = collectMoneyCandidates(line, false, 45).filter(
        (c) => options?.allowSmallAmounts || c.value >= 3
      );
      tier3Candidates.push(...cands);
    }
  }

  const pickBest = (list: MoneyCandidate[]): number => {
    if (list.length === 0) return 0;
    const sorted = [...list].sort((a, b) => b.score - a.score || b.value - a.value);
    return sorted[0].value;
  };

  const t1 = pickBest(tier1Candidates);
  if (t1 > 0) return t1;
  const t2 = pickBest(tier2Candidates);
  if (t2 > 0) return t2;
  const t3 = pickBest(tier3Candidates);
  if (t3 > 0) return t3;

  // Last resort: explicit € / EUR decimal amount >= 5€ on a non-excluded line
  const fallbackCandidates: MoneyCandidate[] = [];
  for (const line of lines) {
    if (isExcludedTotalLine(line)) continue;
    for (const c of collectMoneyCandidates(line, false, 20)) {
      if (options?.allowSmallAmounts || c.value >= 5) {
        fallbackCandidates.push(c);
      }
    }
  }
  return pickBest(fallbackCandidates);
}

export function extractPodCodeFromText(text: string): string | null {
  if (!text) return null;
  const normalized = text.replace(/\s+/g, ' ').toUpperCase();
  const labeled = normalized.match(/\bPOD\b[^A-Z0-9]{0,20}(IT\d{3}E[A-Z0-9]{6,12})\b/);
  if (labeled?.[1]) return labeled[1];
  const generic = normalized.match(/\b(IT00[12]E[A-Z0-9]{6,12})\b/);
  return generic?.[1] || null;
}

function parseItDateSortable(raw: string): number {
  const m = raw.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return 0;
  return Number(`${m[3]}${m[2]}${m[1]}`);
}

export interface DerivedPlantParamsFromBills {
  latestBill: BillRecord | null;
  tariffEurPerKwh: number | null;
  variableRateEurPerKwh: number | null;
}

export function derivePlantParamsFromBills(
  bills: BillRecord[]
): DerivedPlantParamsFromBills {
  const realBills = bills.filter((b) => {
    const invLower = (b.invoiceNumber || '').toLowerCase();
    const offerLower = (b.offerName || '').toLowerCase();
    if (invLower.includes('contratto') || offerLower.includes('contratto')) {
      return false;
    }
    return b.kwh > 0 || b.electricityOnly > 0 || b.variableCostPerKwh > 0;
  });

  if (realBills.length === 0) {
    return { latestBill: null, tariffEurPerKwh: null, variableRateEurPerKwh: null };
  }

  const sorted = [...realBills].sort((a, b) => {
    const keyCmp = (b.sortKey || '').localeCompare(a.sortKey || '');
    if (keyCmp !== 0) return keyCmp;
    return parseItDateSortable(b.issueDate) - parseItDateSortable(a.issueDate);
  });

  const latest = sorted[0];
  let tariffEurPerKwh: number | null = null;
  if (latest.kwh > 0 && latest.electricityOnly > 0) {
    const effective = Math.round((latest.electricityOnly / latest.kwh) * 1000) / 1000;
    if (effective >= 0.05 && effective <= 2.5) {
      tariffEurPerKwh = effective;
    }
  }
  if (tariffEurPerKwh === null && latest.variableCostPerKwh > 0 && latest.variableCostPerKwh <= 2.5) {
    tariffEurPerKwh = Math.round(latest.variableCostPerKwh * 1000) / 1000;
  }

  const variableRateEurPerKwh =
    latest.variableCostPerKwh > 0
      ? Math.round(latest.variableCostPerKwh * 1000) / 1000
      : null;

  return {
    latestBill: latest,
    tariffEurPerKwh,
    variableRateEurPerKwh,
  };
}

const IT_MONTH_NAME_PATTERN =
  'gen(?:naio)?|feb(?:braio)?|mar(?:zo)?|apr(?:ile)?|mag(?:gio)?|giu(?:gno)?|lug(?:lio)?|ago(?:sto)?|set(?:tembre|t)?|ott(?:obre)?|nov(?:embre)?|dic(?:embre)?';

function normalizeCompactDateString(raw: string): string {
  return raw.replace(/\s*([./-])\s*/g, '$1').trim();
}

function extractNormalizedDatesFromText(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const push = (raw: string) => {
    const parsed = parseItalianDateParts(normalizeCompactDateString(raw));
    if (parsed && !seen.has(parsed.formatted)) {
      seen.add(parsed.formatted);
      out.push(parsed.formatted);
    }
  };
  for (const m of text.matchAll(/\b(\d{1,2}\s*[./-]\s*\d{1,2}\s*[./-]\s*(?:20)?\d{2})\b/g)) {
    push(m[1]);
  }
  for (const m of text.matchAll(/\b(20\d{2}[-/]\d{1,2}[-/]\d{1,2})\b/g)) {
    push(m[1]);
  }
  const textDateRegex = new RegExp(`\\b(\\d{1,2}\\s+(?:${IT_MONTH_NAME_PATTERN})\\s+20\\d{2})\\b`, 'gi');
  for (const m of text.matchAll(textDateRegex)) {
    push(m[1]);
  }
  return out;
}

function extractPreferredIssueDateInfo(
  text: string,
  fileName = ''
): { formatted: string; isExplicit: boolean } {
  const labeledPatterns = [
    /(?:data\s+(?:di\s+)?emissione|data\s+fattura|data\s+documento|data\s+bolletta|emess[ao]\s+il)\s*[:.]?\s*(\d{1,2}\s*[./-]\s*\d{1,2}\s*[./-]\s*(?:20)?\d{2})/i,
    /(?:data\s+(?:di\s+)?emissione|data\s+fattura|data\s+documento|data\s+bolletta|emess[ao]\s+il)\s*[:.]?\s*(20\d{2}[-/]\d{1,2}[-/]\d{1,2})/i,
    /(?:fattura|bolletta|documento)\s*(?:elettronica)?\s*(?:n\.?|numero|n°)?\s*[A-Z0-9/_-]{2,35}\s+del\s+(\d{1,2}\s*[./-]\s*\d{1,2}\s*[./-]\s*(?:20)?\d{2})/i,
    new RegExp(
      `(?:data\\s+(?:di\\s+)?emissione|data\\s+fattura|data\\s+documento|emess[ao]\\s+il)\\s*[:.]?\\s*(\\d{1,2}\\s+(?:${IT_MONTH_NAME_PATTERN})\\s+20\\d{2})`,
      'i'
    ),
  ];
  for (const pat of labeledPatterns) {
    const m = text.match(pat);
    if (m?.[1]) {
      const parsed = parseItalianDateParts(normalizeCompactDateString(m[1]));
      if (parsed) return { formatted: parsed.formatted, isExplicit: true };
    }
  }
  const filteredLines = text
    .split(/\r?\n/)
    .filter(
      (ln) =>
        !/\b(scadenz|autolettura|prossima\s+(?:fattura|bolletta|lettura)|attivazione|stipulato|nascita|decorrenz|validit[àa]|delibera|arera|bonus|tariff|andamento|storico)\b/i.test(
          ln
        )
    )
    .join('\n');
  const preferredDates = extractNormalizedDatesFromText(filteredLines);
  if (preferredDates.length > 0) return { formatted: preferredDates[0], isExplicit: false };
  const allDates = extractNormalizedDatesFromText(text);
  if (allDates.length > 0) return { formatted: allDates[0], isExplicit: false };
  const fileHint = inferBillDateHintFromFileName(fileName);
  if (fileHint.issueDate) return { formatted: fileHint.issueDate, isExplicit: false };
  return { formatted: new Date().toLocaleDateString('it-IT'), isExplicit: false };
}

function extractPreferredIssueDate(text: string, fileName = ''): string {
  return extractPreferredIssueDateInfo(text, fileName).formatted;
}

export function parseEdisonPdfText(text: string, fileName = ''): BillRecord | null {
  if (!text.trim()) return null;

  let invMatch = text.match(
    /(?:Bolletta|Fattura)\s+(?:n\.?|N°|numero)?\s*[:#]?\s*([A-Z0-9/_-]{4,35})\s+del\s+(\d{1,2}\s*[./-]\s*\d{1,2}\s*[./-]\s*(?:20)?\d{2})/i
  );
  if (!invMatch) {
    invMatch = text.match(
      /(?:N°|Numero)\s+(?:Bolletta|Fattura)\s*[:#]?\s*([A-Z0-9/_-]{4,35})\s+del\s+(\d{1,2}\s*[./-]\s*\d{1,2}\s*[./-]\s*(?:20)?\d{2})/i
    );
  }
  const hasInvDigits = Boolean(invMatch && isValidBillIdentifierToken(invMatch[1]));

  const docNumberMatch = !hasInvDigits
    ? text.match(
        /(?:Bolletta|Fattura(?:\s+elettronica)?|Documento)\s*(?:n\.?|numero|n°)?\s*[:#]?\s*([A-Z0-9/_-]{4,35})/i
      )
    : null;
  const fallbackDocNum =
    docNumberMatch && isValidBillIdentifierToken(docNumberMatch[1])
      ? docNumberMatch[1].trim()
      : '';

  const issueDate =
    (invMatch && parseItalianDateParts(normalizeCompactDateString(invMatch[2]))?.formatted) ||
    extractPreferredIssueDate(text, fileName);

  const periodMatch = text.match(
    new RegExp(
      `Periodo(?:\\s+di\\s+(?:fatturazione|competenza|riferimento))?\\s*[:\\-]?\\s*((?:${IT_MONTH_NAME_PATTERN})\\s+20\\d{2}\\s*[-–]\\s*(?:${IT_MONTH_NAME_PATTERN})\\s+20\\d{2})`,
      'i'
    )
  );
  const { year: fallbackYear, sortKey: fallbackSortKey, period: extractedPeriod } =
    extractSortKeyAndYear(text, issueDate, fileName, 'luce');
  const rawPeriod = periodMatch ? periodMatch[1].trim() : extractedPeriod;

  let year = fallbackYear;
  let sortKey = fallbackSortKey;
  const endMatch = rawPeriod.match(
    new RegExp(`[-–]\\s*(${IT_MONTH_NAME_PATTERN})\\s+(20\\d{2})`, 'i')
  );
  if (endMatch) {
    year = Number(endMatch[2]);
    const mm = IT_MONTHS_SHORT[endMatch[1].toUpperCase()] || '01';
    sortKey = `${year}-${mm}`;
  }

  let kwhMatch = text.match(/(\d+(?:\.\d+)?)\s*kWh\s+0,\d+\s*€\/kWh/);
  if (!kwhMatch) {
    kwhMatch = text.match(/TOTALI\s+(\d+(?:\.\d+)?)\s*kWh/i);
  }
  if (!kwhMatch) {
    kwhMatch = text.match(
      /(?:consumo\s+(?:fatturato|totale|rilevato|stimato|nel\s+periodo)|energia\s+(?:attiva\s+)?fatturata|totale\s+kwh|quantit[aà]\s+fatturata)[^\n\r]{0,35}?([\d]{1,5}(?:[.,]\d+)?)\s*kWh/i
    );
  }
  if (!kwhMatch) {
    kwhMatch = text.match(/\b([\d]{1,5}(?:\.\d{3})*(?:,\d+)?)\s*kWh\b/i);
  }
  const kwhCandidate = kwhMatch ? Math.round(parseItNumber(kwhMatch[1])) : 0;
  const kwh = kwhCandidate > 0 && kwhCandidate < 50_000 ? kwhCandidate : 0;

  const varMatch = text.match(/\d+\s*kWh\s+(0,\d+)\s*€\/kWh/);
  const varNet = varMatch ? parseItNumber(varMatch[1]) : 0;

  const totPatterns: RegExp[] = [
    /TOTALE\s+(?:COMPLESSIVO\s+)?DA\s+PAGARE\s*[:€\s\n]*(?:€|EUR)?\s*([\d]{1,4}(?:\.\d{3})*,\d{2}|[\d.,]+)/i,
    /(?:IMPORTO\s+(?:TOTALE\s+)?DA\s+PAGARE|TOTALE\s+FATTURA|TOTALE\s+BOLLETTA)\s*[:€\s\n]*(?:€|EUR)?\s*([\d]{1,4}(?:\.\d{3})*,\d{2}|[\d.,]+)/i,
    /(?:totale\s+da\s+pagare|importo\s+da\s+pagare|totale\s+bolletta|totale\s+fattura)[^\n\r]{0,35}?(?:€|EUR)\s*([\d.,]+)/i,
    /(?:totale\s+da\s+pagare|importo\s+da\s+pagare|totale\s+bolletta|totale\s+fattura)[^\n\r]{0,35}?([\d.,]+)\s*(?:€|EUR)/i,
  ];
  let totalPaid = 0;
  for (const pat of totPatterns) {
    const m = text.match(pat);
    if (m?.[1]) {
      const cand = Math.round(parseItNumber(m[1]) * 100) / 100;
      if (cand > 0 && cand < 20_000) {
        totalPaid = cand;
        break;
      }
    }
  }
  if (totalPaid <= 0) {
    totalPaid = extractBillMonetaryAmount(text);
  }
  if (totalPaid <= 0) return null;

  const tvMatch = text.match(
    /Canone(?:\s+di\s+abbonamento)?(?:\s+alla)?\s*(?:televisione|TV|RAI)[^\n\r]{0,70}?([\d]{1,3}[.,]\d{2})\s*€?/i
  );
  const canoneTv = tvMatch ? Math.round(parseItNumber(tvMatch[1]) * 100) / 100 : 0;

  const elecMatch = text.match(
    /TOTALE\s+BOLLETTA\s*[:€\s]*(?:€|EUR)?\s*([\d]{1,4}(?:\.\d{3})*,\d{2}|[\d.,]+)\s*€?/i
  );
  const elecCand = elecMatch ? Math.round(parseItNumber(elecMatch[1]) * 100) / 100 : 0;
  const electricityOnly =
    elecCand > 0 && elecCand <= totalPaid + 0.05
      ? elecCand
      : Math.round(Math.max(0, totalPaid - canoneTv) * 100) / 100;

  let variableCostPerKwh =
    varNet > 0 ? Math.round((varNet + 0.0227) * 1.1 * 1000) / 1000 : 0;
  if (variableCostPerKwh <= 0) {
    const explicitVar = text.match(/(0[.,]\d{3,5})\s*€\s*\/\s*kWh/i);
    if (explicitVar?.[1]) {
      variableCostPerKwh = Math.round(parseItNumber(explicitVar[1]) * 1000) / 1000;
    } else if (kwh > 0 && electricityOnly > 0) {
      variableCostPerKwh = Math.round((electricityOnly / kwh) * 1000) / 1000;
    }
  }

  const punMatches = [...text.matchAll(/\d{2}\/\d{4}\s+(0,\d{4,6})/g)];
  const punVals = punMatches
    .slice(0, 2)
    .map((m) => parseItNumber(m[1]).toFixed(3).replace('.', ','));
  const punText = punVals.length > 0 ? `${punVals.join(' / ')} €` : '—';

  const offerMatch = text.match(/(?:Nome\s+Offerta|Offerta)\s*[:\-]\s*([^\n]{3,80})/i);
  const offerName = offerMatch ? offerMatch[1].trim().slice(0, 100) : 'EDISON DYNAMIC LUCE';

  const invoiceNumber = (
    (hasInvDigits ? invMatch![1].trim() : fallbackDocNum) ||
    `EDISON_${sortKey.replace('-', '')}_${Math.round(totalPaid * 100)}_${hashNormalizedBillText(text)}`
  ).slice(0, 40);

  const formattedPeriod = normalizeCleanPeriodLabel(rawPeriod, issueDate, year).slice(0, 80);

  return {
    invoiceNumber,
    issueDate: issueDate.slice(0, 20),
    sortKey,
    year,
    period: formattedPeriod,
    supplier: 'Edison Energia',
    offerName,
    kwh,
    punText: punText.slice(0, 60),
    variableCostPerKwh,
    canoneTv,
    electricityOnly,
    totalPaid,
  };
}

function hashNormalizedBillText(text: string): string {
  const normalized = text.replace(/\s+/g, ' ').trim().toLowerCase();
  let hash = 0x811c9dc5;
  for (let i = 0; i < normalized.length; i++) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function isValidBillIdentifierToken(raw: string): boolean {
  const cleaned = raw.trim().replace(/\s+/g, '');
  if (!cleaned || cleaned.length < 4 || cleaned.length > 36) return false;
  if (!/\d/.test(cleaned)) return false;
  if (/^20\d{2}$/.test(cleaned)) return false;
  if (/^\d{1,2}[./-]\d{1,2}[./-](?:20)?\d{2}$/.test(cleaned)) return false;
  if (/^[A-Z]{6}\d{2}[A-Z]\d{2}[A-Z]\d{3}[A-Z]$/i.test(cleaned)) return false;
  if (
    /^(?:tari20\d{2}|luce20\d{2}|acqua20\d{2}|pag(?:ina)?\d+(?:di\d+)?|modello?f24|f24|pagopa\d*|rata\d+|allegato\d*|unica|fattura\d*|bolletta\d*)$/i.test(
      cleaned
    )
  ) {
    return false;
  }
  return true;
}

export function isValidTariNoticeToken(raw: string): boolean {
  return isValidBillIdentifierToken(raw);
}

export function parseTariPdfText(
  text: string,
  msgSubject = '',
  msgDate = '',
  fileName = ''
): Omit<TariBillRecord, 'id'> | null {
  if (!text.trim()) return null;

  const noticePatterns = [
    /(?:Codice\s+Avviso(?:\s+(?:PagoPA|IUV))?|Numero\s+Avviso(?:\s+TARI)?|Avviso(?:\s+di\s+pagamento)?(?:\s+TARI)?|Documento(?:\s+TARI)?|Fattura(?:\s+TARI)?)[ \t]*(?:\([^)\n]{1,20}\))?[ \t]*(?:(?:n\.?|nr\.?|numero|n°)[ \t]*[:#]?|[:#])[ \t]*([A-Z0-9][A-Z0-9/-]{3,35})/i,
    /\b(?:N°?|Nr\.?|Numero)[ \t]*(?:Avviso|Documento)[ \t]*[:#]?[ \t]*([A-Z0-9][A-Z0-9/-]{3,35})/i,
    /\b(?:IUV|Codice\s+IUV)[ \t]*[:#]?[ \t]*([A-Z0-9]{8,35})/i,
    /(?:Codice\s+Avviso(?:\s+(?:PagoPA|IUV))?|Numero\s+Avviso|Avviso\s+di\s+pagamento(?:\s+TARI)?(?:[ \t]+(?:n\.?|nr\.?|numero|n°))?)[ \t]*[:#]?\r?\n[ \t]*([A-Z0-9][A-Z0-9/-]{4,35})/i,
  ];
  let matchedNotice = '';
  for (const pat of noticePatterns) {
    const m = text.match(pat);
    if (m?.[1]) {
      const candidate = m[1].trim().replace(/\s+/g, '');
      if (isValidTariNoticeToken(candidate)) {
        matchedNotice = candidate;
        break;
      }
    }
  }

  const issueMatch = text.match(
    /(?:data\s+(?:di\s+)?emissione|emess[ao]\s+il|data\s+documento|del)\s*[:.]?\s*(\d{1,2}\s*[./-]\s*\d{1,2}\s*[./-]\s*(?:20)?\d{2})/i
  );
  const dueMatch = text.match(
    /(?:data\s+(?:di\s+)?scadenza|scadenza(?:\s+(?:unica|\d+[°ºª]?\s*rata|rata\s*\d*))?|scad\.?|pagare\s+entro(?:\s+il(?:\s+giorno)?)?|entro\s+il(?:\s+giorno)?)\s*[:.]?\s*(\d{1,2}\s*[./-]\s*\d{1,2}\s*[./-]\s*(?:20)?\d{2})/i
  );
  const allDates = extractNormalizedDatesFromText(text);
  const issueDate =
    (issueMatch?.[1] && parseItalianDateParts(normalizeCompactDateString(issueMatch[1]))?.formatted) ||
    allDates[0] ||
    '—';
  const dueDate =
    (dueMatch?.[1] && parseItalianDateParts(normalizeCompactDateString(dueMatch[1]))?.formatted) ||
    allDates[allDates.length - 1] ||
    issueDate;

  const periodInfo = extractSortKeyAndYear(
    text,
    issueDate !== '—' ? issueDate : dueDate,
    fileName,
    'tari'
  );

  let yearMatch = `${text} ${msgSubject}`.match(/TARI\s+(20\d{2})/i);
  if (!yearMatch) {
    yearMatch = text.match(/Anno(?:\s+d['’]imposta)?\s*[:.]?\s*(20\d{2})/i);
  }
  const parsedDueYear = parseItalianDateParts(dueDate)?.year;
  const year = yearMatch
    ? Number(yearMatch[1])
    : periodInfo.hasExplicitRange
      ? periodInfo.year
      : parsedDueYear || new Date().getFullYear();

  const totalPaid = extractBillMonetaryAmount(text);

  if (totalPaid <= 0 && !matchedNotice) return null;

  const cleanDue = dueDate.replace(/\D/g, '');
  const textHash = hashNormalizedBillText(text);
  const noticeNumber =
    matchedNotice || `TARI_${year}_${cleanDue || Math.round(totalPaid * 100)}_${textHash}`;

  const rataSource = `${fileName} ${msgSubject}`;
  const rataRegex =
    /\b((?:[1-4][°ºª]?\s*rata|rata\s*[1-4]|prima\s+rata|seconda\s+rata|terza\s+rata|quarta\s+rata|rata\s+unica|unica\s+soluzione|saldo|acconto|sollecito|ravvedimento))\b/i;
  const rataMatch = rataSource.match(rataRegex) || text.match(rataRegex);
  const rataLabel = rataMatch
    ? rataMatch[1].toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())
    : dueDate !== '—'
      ? `Scad. ${dueDate}`
      : 'Avviso di pagamento';

  const period = periodInfo.hasExplicitRange
    ? normalizeCleanPeriodLabel(periodInfo.period, issueDate, periodInfo.year, fileName)
    : `TARI ${year} – ${rataLabel}`;

  const lowerHay = `${text}\n${msgSubject}\n${fileName}`.toLowerCase();
  const supplier = lowerHay.includes('acegas')
    ? 'AcegasApsAmga (TARI)'
    : lowerHay.includes('comune di padova')
      ? 'Comune di Padova (TARI)'
      : 'Ente / TARI';

  return {
    noticeNumber: noticeNumber.slice(0, 50),
    issueDate: issueDate.slice(0, 20),
    dueDate: dueDate.slice(0, 20),
    year,
    period: period.slice(0, 80),
    supplier,
    totalPaid,
    paid: false,
    source: msgDate ? 'gmail-pdf' : 'manuale',
    note: msgDate
      ? `Estratto da Gmail (${msgDate.slice(0, 16)})`.slice(0, 240)
      : undefined,
  };
}

function detectElectricitySupplier(text: string, fileName: string): {
  supplier: string;
  defaultOffer: string;
} {
  const hay = `${text}\n${fileName}`.toLowerCase();
  if (hay.includes('octopus')) {
    return { supplier: 'Octopus Energy', defaultOffer: 'Octopus Fissa 24M' };
  }
  if (hay.includes('edison')) {
    return { supplier: 'Edison Energia', defaultOffer: 'Edison Dynamic Luce' };
  }
  if (hay.includes('enel')) {
    return { supplier: 'Enel Energia', defaultOffer: 'Offerta Enel Luce' };
  }
  if (hay.includes('plenitude') || hay.includes('eni ')) {
    return { supplier: 'Eni Plenitude', defaultOffer: 'Fixa / Trend Luce' };
  }
  if (hay.includes('engie')) {
    return { supplier: 'ENGIE', defaultOffer: 'Energia PuntoFisso' };
  }
  if (hay.includes('sorgenia')) {
    return { supplier: 'Sorgenia', defaultOffer: 'Next Energy Luce' };
  }
  if (hay.includes('nen')) {
    return { supplier: 'NeN', defaultOffer: 'Luce Prezzo Bloccato' };
  }
  if (hay.includes('a2a')) {
    return { supplier: 'A2A Energia', defaultOffer: 'A2A Luce' };
  }
  if (hay.includes('hera')) {
    return { supplier: 'Hera Comm', defaultOffer: 'Hera Luce' };
  }
  if (hay.includes('acea')) {
    return { supplier: 'Acea Energia', defaultOffer: 'Acea Luce' };
  }
  if (hay.includes('illumia')) {
    return { supplier: 'Illumia', defaultOffer: 'Illumia Luce' };
  }
  return { supplier: 'Fornitore Luce', defaultOffer: 'Offerta Energia Elettrica' };
}

function isPlausibleBillingSpan(
  d1: ReturnType<typeof parseItalianDateParts>,
  d2: ReturnType<typeof parseItalianDateParts>
): boolean {
  if (!d1 || !d2) return false;
  const ms1 = new Date(d1.year, d1.month - 1, d1.day).getTime();
  const ms2 = new Date(d2.year, d2.month - 1, d2.day).getTime();
  const diffDays = (ms2 - ms1) / (1000 * 60 * 60 * 24);
  return diffDays >= 15 && diffDays <= 410;
}

interface PeriodCandidate {
  year: number;
  sortKey: string;
  period: string;
  startMs: number;
  endMs: number;
  score: number;
  isSummaryTier: boolean;
  isWaterServiceNeutralOrEst: boolean;
}

function extractSortKeyAndYear(
  text: string,
  issueDate: string,
  fileName = '',
  utilityKind: 'luce' | 'acqua' | 'tari' = 'luce'
): { year: number; sortKey: string; period: string; hasExplicitRange: boolean } {
  const parsedIssue = parseItalianDateParts(issueDate);
  const year = parsedIssue?.year || new Date().getFullYear();
  const month = parsedIssue
    ? String(parsedIssue.month).padStart(2, '0')
    : String(new Date().getMonth() + 1).padStart(2, '0');
  const issueMs = parsedIssue
    ? new Date(parsedIssue.year, parsedIssue.month - 1, parsedIssue.day).getTime()
    : null;

  const lines = text
    .split(/\r?\n/)
    .map((ln) => ln.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const explicitPeriodLabelRegex =
    /\b(?:periodo(?:\s+(?:di\s+)?(?:fatturazione|competenza|riferimento|consumi|erogazione|bolletta|addebito|stima))?|periodo\s+fatturato|periodo\s+contabilizzato|periodo\s+addebitato|consumi\s+fatturati|fattura\s+relativa\s+al\s+periodo|bolletta\s+relativa\s+al\s+periodo)\b/i;
  const estimatedWaterLabelRegex =
    /\b(?:consum[oi]\s+stimat[oi]|stima(?:\s+(?:dei\s+)?consumi)?|lettur[ae]\s+stimat[ae]|fatturazion[ae]\s+stimat[ae]|stimat[oaie]|in\s+acconto|acconto\s+consumi)\b/i;
  const measuredWaterLabelRegex =
    /\b(?:consum[oi]\s+rilevat[oi]|consum[oi]\s+effettiv[oi]|lettur[ae]\s+rilevat[ae]|lettur[ae]\s+effettiv[ae]|lettura\s+reale|consumo\s+reale|rilevat[oaie]|effettiv[oaie]|conguaglio|ricalcolo)\b/i;
  const serviceLabelRegex =
    /\b(?:servizio\s+idrico|acquedotto|fognatura|depurazione|quota\s+fissa|energia\s+attiva|materia\s+energia|trasporto|consum[oi]|lettur[ae]|competenza|riferimento)\b/i;
  const noiseLineRegex =
    /\b(?:autolettura|comunicazione\s+lettura|prossima\s+(?:fattura|bolletta|lettura|rilevazione|emissione)|passaggio\s+letturista|orario\s+sportello|sportello\s+aperto|rateizzazion|piano\s+di\s+rientro|domiciliazione|mandato\s+sepa|sdd|delibera|arera|bonus\s+(?:sociale|idrico|elettrico)|agevolazion|scaglione|fascia|deposito\s+cauzionale|stipul[ao]|attivazione|decorrenza|subentro|voltura|andamento\s+(?:dei\s+)?consumi|storico\s+consumi|ultimi\s+12\s+mesi|consumo\s+annuo|media\s+consumi|confronto\s+consumi|informativa|privacy|verifica\s+contatore|scadenza(?:\s+unica)?|pagare\s+entro)\b/i;

  const candidates: PeriodCandidate[] = [];

  const isTemporallyPlausible = (
    endMs: number,
    startMonth: number,
    endMonth: number,
    endYear: number,
    hasExplicitLabel: boolean
  ): { ok: boolean; bonus: number } => {
    if (issueMs === null) return { ok: true, bonus: 0 };
    const daysAfterIssue = (endMs - issueMs) / 86400000;
    const isAnnualSameYear =
      startMonth === 1 && endMonth === 12 && parsedIssue?.year === endYear;

    if (utilityKind === 'tari' || (isAnnualSameYear && hasExplicitLabel)) {
      if (daysAfterIssue > 370) return { ok: false, bonus: 0 };
      return { ok: true, bonus: daysAfterIssue >= -60 ? 25 : 0 };
    }

    // Metered bills (acqua / luce) cannot bill a consumption period ending months after issueDate
    if (daysAfterIssue > 35) return { ok: false, bonus: 0 };
    if (daysAfterIssue >= -75) return { ok: true, bonus: 42 };
    if (daysAfterIssue >= -140) return { ok: true, bonus: 15 };
    if (daysAfterIssue >= -210) return { ok: true, bonus: -25 };
    return { ok: true, bonus: -70 };
  };

  const pushCandidate = (params: {
    startMs: number;
    endMs: number;
    startMonth: number;
    startYear: number;
    endMonth: number;
    endYear: number;
    baseScore: number;
    contextText: string;
    lineIdx: number;
    isSummaryTier: boolean;
    isServiceDateRange: boolean;
  }) => {
    const {
      startMs,
      endMs,
      startMonth,
      startYear,
      endMonth,
      endYear,
      baseScore,
      contextText,
      lineIdx,
      isSummaryTier,
      isServiceDateRange,
    } = params;

    const hasExplicitLabel = explicitPeriodLabelRegex.test(contextText);
    const hasNoise = noiseLineRegex.test(contextText) && !hasExplicitLabel;
    const isEstimated = estimatedWaterLabelRegex.test(contextText);
    const isMeasured = measuredWaterLabelRegex.test(contextText);

    const temporal = isTemporallyPlausible(
      endMs,
      startMonth,
      endMonth,
      endYear,
      hasExplicitLabel
    );
    if (!temporal.ok) return;

    let score = baseScore + temporal.bonus;
    if (lineIdx < 35) score += 25;
    else if (lineIdx < 80) score += 10;

    if (hasNoise) score -= 120;

    if (utilityKind === 'acqua') {
      if (isEstimated) score += 75;
      if (isMeasured && !isEstimated) score -= 95;
    }

    const spanDays = (endMs - startMs) / 86400000;
    if (spanDays >= 20 && spanDays <= 165 && !hasExplicitLabel) {
      score += 10;
    }

    const period = formatMonthRangeLabel(startMonth, startYear, endMonth, endYear);
    candidates.push({
      year: endYear,
      sortKey: `${endYear}-${String(endMonth).padStart(2, '0')}`,
      period,
      startMs,
      endMs,
      score,
      isSummaryTier: isSummaryTier || (utilityKind === 'acqua' && isEstimated),
      isWaterServiceNeutralOrEst:
        isServiceDateRange && !hasNoise && (!isMeasured || isEstimated),
    });
  };

  const monthWordPattern = `(?:${IT_MONTH_NAME_PATTERN})`;
  const twoYearMonthRangeRegex = new RegExp(
    `\\b(?:dal?\\s+)?(?:\\d{1,2}\\s+)?(${monthWordPattern})\\b\\s+(20\\d{2})\\s*(?:al?|fino\\s+al?|e|[-–—/,])\\s*(?:\\d{1,2}\\s+)?\\b(${monthWordPattern})\\b\\s+(20\\d{2})\\b`,
    'gi'
  );
  const singleYearMonthRangeRegex = new RegExp(
    `\\b(?:dal?\\s+)?(?:\\d{1,2}\\s+)?(${monthWordPattern})\\b\\s*(?:ad?|al|fino\\s+al?|e|[-–—/,])\\s*(?:\\d{1,2}\\s+)?\\b(${monthWordPattern})\\b\\s+(20\\d{2})\\b`,
    'gi'
  );
  const numericDateRangeRegex =
    /(?:dal|da)?\s*(\d{1,2}\s*[./-]\s*\d{1,2}\s*[./-]\s*(?:20)?\d{2})\s*(?:fino\s+al|al|a|-|–)\s*(\d{1,2}\s*[./-]\s*\d{1,2}\s*[./-]\s*(?:20)?\d{2})/gi;
  const quarterLineRegex =
    /\b([1-4]|primo|secondo|terzo|quarto)[°ºª]?\s*(trimestre|quadrimestre|bimestre|semestre)\s*(?:anno\s*)?(20\d{2})\b/gi;
  const numericMonthRegex = new RegExp(
    `(?:mese\\s+di|competenza|periodo|riferimento)\\s*[:.]?\\s*(0?[1-9]|1[0-2])[./-](20\\d{2})\\b`,
    'gi'
  );
  const singleMonthRegex = new RegExp(
    `(?:mese\\s+di|competenza|periodo|riferimento)\\s*[:.]?\\s*\\b(${monthWordPattern})\\b\\s+(20\\d{2})\\b`,
    'gi'
  );
  const isoMonthRegex =
    /(?:mese\s+di|competenza|periodo)\s*[:.]?\s*(20\d{2})[-/](0?[1-9]|1[0-2])\b/gi;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const prevLine = i > 0 ? lines[i - 1] : '';
    const lineHasNoDates = !/\d{1,2}[./-]\d{1,2}[./-](?:20)?\d{2}/.test(prevLine);
    const context = lineHasNoDates ? `${prevLine} ${line}` : line;

    const isExplicit = explicitPeriodLabelRegex.test(context);
    const isService = serviceLabelRegex.test(context);

    // 1. Numeric date ranges (highest structural precision when labeled)
    for (const m of line.matchAll(numericDateRangeRegex)) {
      const d1 = parseItalianDateParts(normalizeCompactDateString(m[1]));
      const d2 = parseItalianDateParts(normalizeCompactDateString(m[2]));
      if (!d1 || !d2 || !isPlausibleBillingSpan(d1, d2)) continue;
      const startMs = new Date(d1.year, d1.month - 1, d1.day).getTime();
      const endMs = new Date(d2.year, d2.month - 1, d2.day).getTime();
      const baseScore = isExplicit ? 135 : isService ? 88 : 42;
      pushCandidate({
        startMs,
        endMs,
        startMonth: d1.month,
        startYear: d1.year,
        endMonth: d2.month,
        endYear: d2.year,
        baseScore,
        contextText: context,
        lineIdx: i,
        isSummaryTier: isExplicit,
        isServiceDateRange: isExplicit || isService,
      });
    }

    // 2. Two-year textual month ranges
    for (const m of line.matchAll(twoYearMonthRangeRegex)) {
      const startMm = Number(IT_MONTHS_SHORT[m[1].toUpperCase()] || month);
      const startYr = Number(m[2]);
      const endMm = Number(IT_MONTHS_SHORT[m[3].toUpperCase()] || month);
      const endYr = Number(m[4]);
      const startMs = new Date(startYr, startMm - 1, 1).getTime();
      const endMs = new Date(endYr, endMm, 0).getTime();
      if (endMs < startMs) continue;
      const baseScore = isExplicit ? 132 : isService ? 85 : 62;
      pushCandidate({
        startMs,
        endMs,
        startMonth: startMm,
        startYear: startYr,
        endMonth: endMm,
        endYear: endYr,
        baseScore,
        contextText: context,
        lineIdx: i,
        isSummaryTier: isExplicit,
        isServiceDateRange: isExplicit || isService,
      });
    }

    // 3. Single-year textual month ranges
    for (const m of line.matchAll(singleYearMonthRangeRegex)) {
      const startMm = Number(IT_MONTHS_SHORT[m[1].toUpperCase()] || month);
      const endMm = Number(IT_MONTHS_SHORT[m[2].toUpperCase()] || month);
      const rangeYear = Number(m[3]);
      const startYr = startMm > endMm ? rangeYear - 1 : rangeYear;
      const startMs = new Date(startYr, startMm - 1, 1).getTime();
      const endMs = new Date(rangeYear, endMm, 0).getTime();
      const baseScore = isExplicit ? 132 : isService ? 85 : 62;
      pushCandidate({
        startMs,
        endMs,
        startMonth: startMm,
        startYear: startYr,
        endMonth: endMm,
        endYear: rangeYear,
        baseScore,
        contextText: context,
        lineIdx: i,
        isSummaryTier: isExplicit,
        isServiceDateRange: isExplicit || isService,
      });
    }

    // 4. Quarter / Quadrimestre / Bimestre / Semestre
    for (const m of line.matchAll(quarterLineRegex)) {
      const wordToNum: Record<string, number> = { primo: 1, secondo: 2, terzo: 3, quarto: 4 };
      const n = wordToNum[m[1].toLowerCase()] || Number(m[1]);
      const unit = m[2].toLowerCase();
      const qYear = Number(m[3]);
      const span =
        unit === 'bimestre' ? 2 : unit === 'trimestre' ? 3 : unit === 'quadrimestre' ? 4 : 6;
      const startMm = Math.min(12, Math.max(1, (n - 1) * span + 1));
      const endMm = Math.min(12, Math.max(1, n * span));
      const startMs = new Date(qYear, startMm - 1, 1).getTime();
      const endMs = new Date(qYear, endMm, 0).getTime();
      pushCandidate({
        startMs,
        endMs,
        startMonth: startMm,
        startYear: qYear,
        endMonth: endMm,
        endYear: qYear,
        baseScore: isExplicit ? 120 : 75,
        contextText: context,
        lineIdx: i,
        isSummaryTier: isExplicit,
        isServiceDateRange: false,
      });
    }

    // 5. Single-month expressions (lowest priority fallback, never beats a valid range)
    for (const m of line.matchAll(numericMonthRegex)) {
      const nMm = Number(m[1]);
      const nYr = Number(m[2]);
      pushCandidate({
        startMs: new Date(nYr, nMm - 1, 1).getTime(),
        endMs: new Date(nYr, nMm, 0).getTime(),
        startMonth: nMm,
        startYear: nYr,
        endMonth: nMm,
        endYear: nYr,
        baseScore: isExplicit ? 45 : 22,
        contextText: context,
        lineIdx: i,
        isSummaryTier: false,
        isServiceDateRange: false,
      });
    }
    for (const m of line.matchAll(singleMonthRegex)) {
      const sMm = Number(IT_MONTHS_SHORT[m[1].toUpperCase()] || month);
      const sYr = Number(m[2]);
      pushCandidate({
        startMs: new Date(sYr, sMm - 1, 1).getTime(),
        endMs: new Date(sYr, sMm, 0).getTime(),
        startMonth: sMm,
        startYear: sYr,
        endMonth: sMm,
        endYear: sYr,
        baseScore: isExplicit ? 45 : 22,
        contextText: context,
        lineIdx: i,
        isSummaryTier: false,
        isServiceDateRange: false,
      });
    }
    for (const m of line.matchAll(isoMonthRegex)) {
      const iYr = Number(m[1]);
      const iMm = Number(m[2]);
      pushCandidate({
        startMs: new Date(iYr, iMm - 1, 1).getTime(),
        endMs: new Date(iYr, iMm, 0).getTime(),
        startMonth: iMm,
        startYear: iYr,
        endMonth: iMm,
        endYear: iYr,
        baseScore: isExplicit ? 45 : 22,
        contextText: context,
        lineIdx: i,
        isSummaryTier: false,
        isServiceDateRange: false,
      });
    }
  }

  // 6. Meter reading pairs ("Lettura precedente ... <date>" + "Lettura attuale/stimata/rilevata ... <date>" within 18 lines)
  const prevReadingRegex =
    /lettura\s+(?:precedente|iniziale)[^\n\r]{0,70}?(\d{1,2}\s*[./-]\s*\d{1,2}\s*[./-]\s*(?:20)?\d{2})/i;
  const currReadingRegex =
    /lettura\s+(?:attuale|finale|stimata|rilevata|nuova)[^\n\r]{0,70}?(\d{1,2}\s*[./-]\s*\d{1,2}\s*[./-]\s*(?:20)?\d{2})/i;

  for (let i = 0; i < lines.length; i++) {
    const pm = lines[i].match(prevReadingRegex);
    if (!pm?.[1]) continue;
    const d1 = parseItalianDateParts(normalizeCompactDateString(pm[1]));
    if (!d1) continue;

    for (let j = i; j < Math.min(lines.length, i + 18); j++) {
      const cm = lines[j].match(currReadingRegex);
      if (!cm?.[1]) continue;
      const d2 = parseItalianDateParts(normalizeCompactDateString(cm[1]));
      if (!d2 || !isPlausibleBillingSpan(d1, d2)) continue;
      const pairContext = `${lines[i]} ${lines[j]}`;
      const startMs = new Date(d1.year, d1.month - 1, d1.day).getTime();
      const endMs = new Date(d2.year, d2.month - 1, d2.day).getTime();
      const pairIsEst = estimatedWaterLabelRegex.test(pairContext);
      const pairIsMeas = measuredWaterLabelRegex.test(pairContext);
      pushCandidate({
        startMs,
        endMs,
        startMonth: d1.month,
        startYear: d1.year,
        endMonth: d2.month,
        endYear: d2.year,
        baseScore: pairIsEst ? 115 : pairIsMeas ? 30 : 58,
        contextText: pairContext,
        lineIdx: i,
        isSummaryTier: pairIsEst,
        isServiceDateRange: !pairIsMeas || pairIsEst,
      });
    }
  }

  // Merge split tariff sub-periods on water bills when no Tier-S summary period exists
  const hasTierSSummary = candidates.some((c) => c.isSummaryTier && c.score >= 120);
  if (utilityKind === 'acqua' && !hasTierSSummary) {
    const serviceRanges = candidates.filter(
      (c) =>
        c.isWaterServiceNeutralOrEst &&
        c.score >= 40 &&
        (issueMs === null || (c.endMs - issueMs) / 86400000 >= -160)
    );
    if (serviceRanges.length >= 2) {
      const minStart = Math.min(...serviceRanges.map((c) => c.startMs));
      const maxEnd = Math.max(...serviceRanges.map((c) => c.endMs));
      const mergedDays = (maxEnd - minStart) / 86400000;
      if (mergedDays >= 20 && mergedDays <= 195) {
        const sDate = new Date(minStart);
        const eDate = new Date(maxEnd);
        const sMm = sDate.getMonth() + 1;
        const sYr = sDate.getFullYear();
        const eMm = eDate.getMonth() + 1;
        const eYr = eDate.getFullYear();
        const mergedLabel = formatMonthRangeLabel(sMm, sYr, eMm, eYr);
        if (mergedLabel !== serviceRanges[0].period) {
          return {
            year: eYr,
            sortKey: `${eYr}-${String(eMm).padStart(2, '0')}`,
            period: mergedLabel,
            hasExplicitRange: true,
          };
        }
      }
    }
  }

  if (candidates.length > 0) {
    candidates.sort((a, b) => b.score - a.score || b.endMs - a.endMs);
    const best = candidates[0];
    if (best.score > 0) {
      return {
        year: best.year,
        sortKey: best.sortKey,
        period: best.period,
        hasExplicitRange: true,
      };
    }
  }

  const fileHint = inferBillDateHintFromFileName(fileName);
  const cleanMonthYear =
    formatMonthYearFromDate(parsedIssue?.formatted, year) ||
    fileHint.monthYear ||
    String(fileHint.year || year);

  return {
    year: parsedIssue?.year || fileHint.year || year,
    sortKey: parsedIssue?.sortKey || `${fileHint.year || year}-${month}`,
    period: cleanMonthYear,
    hasExplicitRange: false,
  };
}

export function parseGenericElectricityPdfText(
  text: string,
  fileName: string
): { bill: BillRecord; confidence: 'alta' | 'media' | 'manuale' } {
  const edison = parseEdisonPdfText(text, fileName);
  if (edison) {
    return { bill: edison, confidence: 'alta' };
  }

  const { supplier, defaultOffer } = detectElectricitySupplier(text, fileName);

  const invPatterns = [
    /(?:fattura|bolletta|documento)\s*(?:elettronica)?\s*(?:n\.?|numero|n°)\s*[:#]?\s*([A-Z0-9/_-]{4,35})/i,
    /n°?\s*fattura\s*[:#]?\s*([A-Z0-9/_-]{4,35})/i,
    /codice\s+fattura\s*[:#]?\s*([A-Z0-9/_-]{4,35})/i,
  ];
  let invoiceNumber = '';
  for (const pat of invPatterns) {
    const m = text.match(pat);
    if (m?.[1] && isValidBillIdentifierToken(m[1])) {
      invoiceNumber = m[1].trim();
      break;
    }
  }

  const issueDate = extractPreferredIssueDate(text, fileName);
  const { year, sortKey, period } = extractSortKeyAndYear(text, issueDate, fileName, 'luce');

  const totalPaid = extractBillMonetaryAmount(text);

  if (!invoiceNumber) {
    invoiceNumber = `LUCE_${sortKey.replace('-', '')}_${Math.round(totalPaid * 100)}_${hashNormalizedBillText(text)}`.slice(0, 40);
  }

  // Canone TV
  const tvMatch = text.match(
    /canone(?:\s+di\s+abbonamento)?(?:\s+alla)?\s*(?:tv|rai|televisione)[^\n\r]{0,60}?([\d]{1,3}[.,]\d{2})\s*€?/i
  );
  const canoneTv = tvMatch ? Math.round(parseItNumber(tvMatch[1]) * 100) / 100 : 0;

  // kWh
  const kwhPatterns = [
    /(?:energia\s+fatturata|consumo\s+totale|consumo\s+fatturato|totale\s+kwh|energia\s+attiva)\s*[:\s]*([\d.,]+)\s*kWh/i,
    /([\d]{1,5}(?:[.,]\d+)?)\s*kWh\b/i,
  ];
  let kwh = 0;
  for (const pat of kwhPatterns) {
    const m = text.match(pat);
    if (m) {
      const cand = Math.round(parseItNumber(m[1]));
      if (cand > 0 && cand < 50000) {
        kwh = cand;
        break;
      }
    }
  }

  const electricityOnly = Math.round(Math.max(0, totalPaid - canoneTv) * 100) / 100;
  const variableMatch = text.match(/(0[.,]\d{3,5})\s*€\/kWh/i);
  const variableCostPerKwh = variableMatch
    ? Math.round(parseItNumber(variableMatch[1]) * 1000) / 1000
    : kwh > 0 && electricityOnly > 0
      ? Math.round((electricityOnly / kwh) * 1000) / 1000
      : 0.16;

  const punMatch = text.match(/\bPUN\b[^\n]{0,30}(0[.,]\d{3,5})/i);
  const punText = punMatch
    ? `${parseItNumber(punMatch[1]).toFixed(3).replace('.', ',')} €`
    : text.toLowerCase().includes('fiss')
      ? 'Fissa'
      : '—';

  const offerMatch = text.match(/(?:nome\s+offerta|offerta|tariffa)\s*[:\-]\s*([^\n]{3,60})/i);
  const offerName = offerMatch ? offerMatch[1].trim().slice(0, 100) : defaultOffer;

  const hits = [totalPaid > 0, kwh > 0, Boolean(invPatterns.some((p) => p.test(text)))].filter(
    Boolean
  ).length;

  return {
    bill: {
      invoiceNumber: invoiceNumber.slice(0, 40),
      issueDate: issueDate.slice(0, 20),
      sortKey,
      year,
      period: normalizeCleanPeriodLabel(period, issueDate, year, fileName).slice(0, 80),
      supplier: supplier.slice(0, 80),
      offerName,
      kwh,
      punText: punText.slice(0, 60),
      variableCostPerKwh,
      canoneTv,
      electricityOnly,
      totalPaid,
      note: `Importata da ${fileName}`.slice(0, 240),
    },
    confidence: hits >= 2 ? 'alta' : hits === 1 ? 'media' : 'manuale',
  };
}

export type WaterReadingType = 'reale' | 'autolettura' | 'stimata';

export function extractWaterReadingType(
  bill: Pick<WaterBillRecord, 'note'> | string | undefined
): WaterReadingType | null {
  const note = typeof bill === 'string' ? bill : bill?.note || '';
  const trimmed = note.trim();
  if (!trimmed) return null;
  if (
    /(?:^|[·|,;\s])(?:lettura\s+stimat[ae]|consum[oi]\s+stimat[oi]|stima\s*\(acconto\)|\(acconto\))/i.test(
      trimmed
    )
  ) {
    return 'stimata';
  }
  if (/(?:^|[·|,;\s])autolettura(?:\s+reale)?\b/i.test(trimmed)) {
    return 'autolettura';
  }
  if (/(?:^|[·|,;\s])(?:lettura\s+real[ei]|lettura\s+effettiv[ae]|lettura\s+rilevat[ae])\b/i.test(trimmed)) {
    return 'reale';
  }
  return null;
}

export function classifyWaterReadingFromPdf(
  text: string,
  usedEstimatedMc = false
): WaterReadingType | null {
  const rawLines = text
    .split(/\r?\n/)
    .map((ln) => ln.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const promoAutoletturaRx =
    /\b(?:prossim[ao]\s+autolettur[ae]|finestra(?:\s+utile)?\s+(?:di\s+)?autolettur[ae]|comunic(?:a|are)\s+(?:l['’]?\s*)?autolettur[ae]|puoi\s+(?:inviare|comunicare)\s+(?:l['’]?\s*)?autolettur[ae]|come\s+inviare\s+(?:l['’]?\s*)?autolettur[ae]|modalit[aà]\s+(?:di\s+)?autolettur[ae]|numero\s+verde|sportello\s+online|myacegas)\b/i;
  const historicalContextRx =
    /\b(?:storico|ultimi\s+12\s+mesi|media\s+annua|grafico\s+consumi|consumo\s+annuo)\b/i;
  const dateRx = /\b\d{1,2}[./-]\d{1,2}[./-](?:20\d{2}|\d{2})\b/;

  const explicitStimataRx =
    /\b(?:consum[oi]\s+stimat[oi]|lettur[ae]\s+stimat[ae]|consumo\s+in\s+acconto|fatturazion[ae]\s+stimat[ae]|stima\s+(?:dei\s+)?consumi|mc\s+stimati|m[³3]\s+stimati|lettura\s+presunt[ae]|consumo\s+presunto|tipo(?:logia)?\s+(?:di\s+)?lettura\s*[:\-]?\s*stimat[ao]|bolletta\s+(?:in|di)\s+acconto)\b/i;
  const explicitAutoletturaRx =
    /\b(?:tipo(?:logia)?\s+(?:di\s+)?lettura\s*[:\-]?\s*autolettura|autolettura\s+(?:del|client[ei]|accettata|validata|acquisita|rilevata|dichiarata|comunicata)|lettura\s+(?:da\s+)?autolettura|lettura\s+(?:comunicata\s+dal\s+)?client[ei])\b/i;
  const explicitRealeRx =
    /\b(?:lettur[ae]\s+(?:real[ei]|effettiv[ae]|rilevat[ae]|del\s+letturista|verificat[ae]|iniziale|di\s+subentro)|rilevazione\s+(?:diretta|telelettura)|telelettura|tipo(?:logia)?\s+(?:di\s+)?lettura\s*[:\-]?\s*(?:real[ei]|effettiv[ae]|rilevat[ae]|distributore|operatore)|consum[oi]\s+(?:effettiv[oi]|rilevat[oi]|real[ei])(?:\s+nel\s+periodo)?)\b/i;

  const datedReadingTypes: WaterReadingType[] = [];
  let hasEstimatedCurrent = false;
  let hasAutoletturaCurrent = false;
  let hasRealeCurrent = false;

  for (const ln of rawLines) {
    if (historicalContextRx.test(ln)) continue;
    const isPromoAutolettura = promoAutoletturaRx.test(ln);

    if (explicitStimataRx.test(ln)) {
      hasEstimatedCurrent = true;
    }
    if (!isPromoAutolettura && explicitAutoletturaRx.test(ln)) {
      hasAutoletturaCurrent = true;
    }
    if (explicitRealeRx.test(ln)) {
      hasRealeCurrent = true;
    }

    if (dateRx.test(ln)) {
      const hasStima = /\bstimat[aoie]\b|\bacconto\b/i.test(ln);
      const hasAuto = !isPromoAutolettura && /\bautolettur[ae]\b/i.test(ln);
      const hasReale = /\b(?:real[ei]|effettiv[ae]|rilevat[ae]|telelettura|subentro)\b/i.test(ln);
      if (hasAuto && !hasStima) {
        hasAutoletturaCurrent = true;
        datedReadingTypes.push('autolettura');
      } else if (hasStima && !hasReale) {
        hasEstimatedCurrent = true;
        datedReadingTypes.push('stimata');
      } else if (hasReale && !hasStima) {
        hasRealeCurrent = true;
        datedReadingTypes.push('reale');
      }
    }
  }

  const lastDated =
    datedReadingTypes.length > 0 ? datedReadingTypes[datedReadingTypes.length - 1] : null;
  const hasConguaglio = /\bconguaglio\b/i.test(text);

  if (usedEstimatedMc) {
    if (hasConguaglio && (lastDated === 'reale' || lastDated === 'autolettura')) {
      return lastDated;
    }
    return 'stimata';
  }
  if (lastDated) {
    return lastDated;
  }
  if (hasEstimatedCurrent && !hasConguaglio) {
    return 'stimata';
  }
  if (hasAutoletturaCurrent) {
    return 'autolettura';
  }
  if (hasRealeCurrent) {
    return 'reale';
  }
  if (hasEstimatedCurrent) {
    return 'stimata';
  }
  return null;
}

export function mergeWaterReadingIntoNote(
  existingNote: string | undefined,
  readingType: WaterReadingType | null
): string | undefined {
  const cleanedExisting = (existingNote || '')
    .replace(
      /(?:^|\s*·\s*)(?:Lettura\s+stimat[ae](?:\s*\(acconto\))?|Autolettura(?:\s+reale)?|Lettura\s+(?:real[ei]|effettiv[ae]|rilevat[ae]))(?=\s*(?:·|$))/gi,
      ''
    )
    .replace(/^[\s·]+|[\s·]+$/g, '')
    .trim();

  if (!readingType) {
    return cleanedExisting ? cleanedExisting.slice(0, 240) : undefined;
  }

  const prefix =
    readingType === 'stimata'
      ? 'Lettura stimata (acconto)'
      : readingType === 'autolettura'
        ? 'Autolettura reale'
        : 'Lettura reale';

  const combined = cleanedExisting ? `${prefix} · ${cleanedExisting}` : prefix;
  return combined.slice(0, 240);
}

function parseGenericWaterPdfTextDetailed(
  text: string,
  fileName: string,
  preferredExistingIssueDate?: string
): {
  bill: Omit<WaterBillRecord, 'id'>;
  confidence: 'alta' | 'media' | 'manuale';
  issueIsExplicit: boolean;
  usedEstimatedMc: boolean;
  readingType: WaterReadingType | null;
} {
  const invPatterns = [
    /(?:fattura|bolletta|documento)\s*(?:elettronica)?\s*(?:n\.?|numero|n°)\s*[:#]?\s*([A-Z0-9/_-]{4,35})/i,
    /(?:n\.?|numero|n°)\s*(?:fattura|bolletta|documento)\s*[:#]?\s*([A-Z0-9/_-]{4,35})/i,
    /codice\s+(?:fattura|documento)\s*[:#]?\s*([A-Z0-9/_-]{4,35})/i,
  ];
  let matchedInvoice = '';
  for (const pat of invPatterns) {
    const m = text.match(pat);
    if (m?.[1] && isValidBillIdentifierToken(m[1])) {
      matchedInvoice = m[1].trim();
      break;
    }
  }

  const issueInfo = extractPreferredIssueDateInfo(text, fileName);
  const effectiveIssueDate =
    !issueInfo.isExplicit && preferredExistingIssueDate && parseItalianDateParts(preferredExistingIssueDate)
      ? preferredExistingIssueDate
      : issueInfo.formatted;

  const { year, period } = extractSortKeyAndYear(
    text,
    effectiveIssueDate,
    fileName,
    'acqua'
  );

  const waterRateOrTierLine =
    /\b(fascia|scaglione|agevolat[ao]|fino\s+a|oltre\s+\d|pro[\s-]?capite|tariffa|prezzo|corrispettivo|aliquota|minimo\s+contrattuale|componenti)\b|€\s*\/\s*(?:mc|m3|m³)/i;
  const waterMeasuredOnlyLine =
    /\b(?:consum[oi]\s+rilevat[oi]|consum[oi]\s+effettiv[oi]|consumo\s+reale|lettur[ae]\s+rilevat[ae]|lettur[ae]\s+effettiv[ae]|lettura\s+reale|storico|annuo|ultimi\s+12\s+mesi|media)\b/i;
  const waterEstimatedLine =
    /\b(?:consum[oi]\s+stimat[oi]|stima(?:\s+(?:dei\s+)?consumi)?|lettur[ae]\s+stimat[ae]|fatturazion[ae]\s+stimat[ae]|mc\s+stimati|m[³3]\s+stimati|consumo\s+in\s+acconto|stimat[oaie])\b/i;

  const extractWaterCubicMeters = (
    rawText: string
  ): { cubicMeters: number; usedEstimatedMc: boolean } => {
    const rawLines = rawText
      .split(/\r?\n/)
      .map((ln) => ln.replace(/\s+/g, ' ').trim())
      .filter(Boolean);

    const estimatedMcRegex =
      /(?:consum[oi]\s+stimat[oi]|stima(?:\s+(?:dei\s+)?consumi)?|lettur[ae]\s+stimat[ae]|fatturazion[ae]\s+stimat[ae]|consumo\s+in\s+acconto|mc\s+stimati|m[³3]\s+stimati)\s*[:=]?\s*([\d.,]+)(?![./-]\d)\s*(?:m³|m3|mc|metri\s+cubi)?\b/i;
    const explicitNeutralRegex =
      /(?:consumo\s+fatturato|consumi\s+fatturati|consumo\s+totale|totale\s+consum[oi]|totale\s+mc|mc\s+fatturati|m[³3]\s+fatturati|acqua\s+fatturata|consumo\s+nel\s+periodo)\s*[:=]?\s*([\d.,]+)(?![./-]\d)\s*(?:m³|m3|mc|metri\s+cubi)?\b/i;
    const summaryContextRegex =
      /\b(consum[oi]|acquedotto|fognatura|depurazione|lettur[ae]|totale|fatturat[oi]|stima)\b/i;
    const unitMatchRegex = /\b([\d.,]+)\s*(?:m³|m3|mc|metri\s+cubi)\b/i;

    // 1. Prioritize ESTIMATED consumption explicitly
    for (let i = 0; i < rawLines.length; i++) {
      const ln = rawLines[i];
      if (waterRateOrTierLine.test(ln)) continue;
      const m = ln.match(estimatedMcRegex);
      if (m?.[1]) {
        const cand = Math.round(parseItNumber(m[1]) * 10) / 10;
        if (cand > 0 && cand < 10000) return { cubicMeters: cand, usedEstimatedMc: true };
      }
      if (waterEstimatedLine.test(ln) || (i > 0 && waterEstimatedLine.test(rawLines[i - 1]))) {
        const u = ln.match(unitMatchRegex);
        if (u?.[1]) {
          const cand = Math.round(parseItNumber(u[1]) * 10) / 10;
          if (cand > 0 && cand < 10000) return { cubicMeters: cand, usedEstimatedMc: true };
        }
      }
    }

    // 2. Neutral billed consumption lines (skipping measured-only / storico lines)
    for (const ln of rawLines) {
      if (waterRateOrTierLine.test(ln) || waterMeasuredOnlyLine.test(ln)) continue;
      const m = ln.match(explicitNeutralRegex);
      if (m?.[1]) {
        const cand = Math.round(parseItNumber(m[1]) * 10) / 10;
        if (cand > 0 && cand < 10000) return { cubicMeters: cand, usedEstimatedMc: false };
      }
    }

    // 3. Summary lines with m³/mc units (excluding measured-only)
    for (const ln of rawLines) {
      if (
        waterRateOrTierLine.test(ln) ||
        waterMeasuredOnlyLine.test(ln) ||
        !summaryContextRegex.test(ln)
      ) {
        continue;
      }
      const m = ln.match(unitMatchRegex);
      if (m?.[1]) {
        const cand = Math.round(parseItNumber(m[1]) * 10) / 10;
        if (cand > 0 && cand < 10000) return { cubicMeters: cand, usedEstimatedMc: false };
      }
    }

    // 4. Any non-rate, non-measured line with m³/mc units
    for (const ln of rawLines) {
      if (waterRateOrTierLine.test(ln) || waterMeasuredOnlyLine.test(ln)) continue;
      const m = ln.match(unitMatchRegex);
      if (m?.[1]) {
        const cand = Math.round(parseItNumber(m[1]) * 10) / 10;
        if (cand > 0 && cand < 10000) return { cubicMeters: cand, usedEstimatedMc: false };
      }
    }

    // 5. Last resort fallback (including measured if no estimated/neutral exists)
    for (const ln of rawLines) {
      if (waterRateOrTierLine.test(ln)) continue;
      const m = ln.match(unitMatchRegex);
      if (m?.[1]) {
        const cand = Math.round(parseItNumber(m[1]) * 10) / 10;
        if (cand > 0 && cand < 10000) return { cubicMeters: cand, usedEstimatedMc: false };
      }
    }

    const fallback = rawText.match(/\bmc\s*[:\s]*([\d.,]+)\b/i);
    if (fallback?.[1]) {
      const cand = Math.round(parseItNumber(fallback[1]) * 10) / 10;
      if (cand > 0 && cand < 10000) return { cubicMeters: cand, usedEstimatedMc: false };
    }
    return { cubicMeters: 0, usedEstimatedMc: false };
  };

  const { cubicMeters, usedEstimatedMc } = extractWaterCubicMeters(text);
  const readingType = classifyWaterReadingFromPdf(text, usedEstimatedMc);

  const fixedMatch = text.match(/quota\s+fissa[^\n\r]{0,50}?([\d.,]+)\s*€?/i);
  const fixedCostEur = fixedMatch ? Math.round(parseItNumber(fixedMatch[1]) * 100) / 100 : 0;

  const totalPaid = extractBillMonetaryAmount(text);

  const baseName = fileName.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '');
  const waterPrefix = (baseName || `H2O_${year}`).slice(0, 20);
  const invoiceNumber = matchedInvoice
    ? matchedInvoice.slice(0, 40)
    : `H2O_${waterPrefix}_${hashNormalizedBillText(text)}`.slice(0, 40);

  const hits = [totalPaid > 0, cubicMeters > 0, Boolean(matchedInvoice)].filter(Boolean).length;
  const note =
    mergeWaterReadingIntoNote(`Importata da ${fileName}`, readingType) ||
    `Importata da ${fileName}`.slice(0, 240);

  return {
    bill: {
      invoiceNumber,
      issueDate: effectiveIssueDate.slice(0, 20),
      year,
      period: normalizeCleanPeriodLabel(period, effectiveIssueDate, year, fileName).slice(0, 80),
      cubicMeters,
      fixedCostEur,
      totalPaid,
      note,
    },
    confidence: hits >= 2 ? 'alta' : hits === 1 ? 'media' : 'manuale',
    issueIsExplicit: issueInfo.isExplicit,
    usedEstimatedMc,
    readingType,
  };
}

export function parseGenericWaterPdfText(
  text: string,
  fileName: string
): { bill: Omit<WaterBillRecord, 'id'>; confidence: 'alta' | 'media' | 'manuale' } {
  const detailed = parseGenericWaterPdfTextDetailed(text, fileName);
  return { bill: detailed.bill, confidence: detailed.confidence };
}

export function analyzeWaterBillPdfText(
  text: string,
  fileName: string,
  existing: WaterBillRecord
): { changed: boolean; updated: Omit<WaterBillRecord, 'id'> } {
  const existingIssueValid = parseItalianDateParts(existing.issueDate);
  const preferredExistingIssue =
    existingIssueValid && existingIssueValid.formatted !== '24/11/2026'
      ? existingIssueValid.formatted
      : undefined;

  const parsedInfo = parseGenericWaterPdfTextDetailed(text, fileName, preferredExistingIssue);
  const parsed = parsedInfo.bill;
  const parsedIssueValid = parseItalianDateParts(parsed.issueDate);

  const useParsedIssue =
    Boolean(parsedIssueValid) &&
    (!existingIssueValid ||
      existing.issueDate === '24/11/2026' ||
      (parsedInfo.issueIsExplicit && parsed.issueDate !== new Date().toLocaleDateString('it-IT')));

  const nextIssueDate = (
    useParsedIssue && parsedIssueValid
      ? parsedIssueValid.formatted
      : existingIssueValid?.formatted || existing.issueDate || '01/01/2025'
  ).slice(0, 20);

  const nextPeriod = normalizeCleanPeriodLabel(
    parsed.period,
    nextIssueDate,
    parsed.year || existing.year,
    fileName
  ).slice(0, 80);

  const parsedIssueYear = parseItalianDateParts(nextIssueDate)?.year;
  const rawNextYear =
    parsed.year >= 2020 && parsed.year <= 2100
      ? parsed.year
      : parsedIssueYear && parsedIssueYear >= 2020 && parsedIssueYear <= 2100
        ? parsedIssueYear
        : existing.year;
  const nextYear = Math.min(2100, Math.max(2020, rawNextYear));

  const shouldUpdateCubicMeters =
    parsed.cubicMeters > 0 &&
    (existing.cubicMeters <= 0 ||
      existing.cubicMeters === 4 ||
      (parsedInfo.usedEstimatedMc && Math.abs(parsed.cubicMeters - existing.cubicMeters) > 0.09));

  const nextNote = parsedInfo.readingType
    ? mergeWaterReadingIntoNote(existing.note, parsedInfo.readingType)
    : existing.note;

  const existingWaterInvValid =
    Boolean(existing.invoiceNumber?.trim()) &&
    isValidBillIdentifierToken(existing.invoiceNumber) &&
    !isUnhashedSyntheticBillId(existing.invoiceNumber);
  const nextWaterInvoiceNumber = (
    !existingWaterInvValid && parsed.invoiceNumber
      ? parsed.invoiceNumber
      : existing.invoiceNumber || parsed.invoiceNumber
  ).slice(0, 40);

  const updated: Omit<WaterBillRecord, 'id'> = {
    invoiceNumber: nextWaterInvoiceNumber,
    pdfFileKey: existing.pdfFileKey,
    issueDate: nextIssueDate,
    year: nextYear,
    period: nextPeriod || existing.period,
    cubicMeters: shouldUpdateCubicMeters ? parsed.cubicMeters : existing.cubicMeters,
    fixedCostEur: existing.fixedCostEur > 0 ? existing.fixedCostEur : parsed.fixedCostEur,
    totalPaid: existing.totalPaid > 0 ? existing.totalPaid : parsed.totalPaid,
    note: nextNote,
  };

  const changed =
    updated.invoiceNumber !== existing.invoiceNumber ||
    updated.period !== existing.period ||
    updated.issueDate !== existing.issueDate ||
    updated.year !== existing.year ||
    updated.cubicMeters !== existing.cubicMeters ||
    (existing.fixedCostEur === 0 && updated.fixedCostEur > 0) ||
    (updated.note || '') !== (existing.note || '');

  return { changed, updated };
}

export function analyzeElectricityBillPdfText(
  text: string,
  fileName: string,
  existing: BillRecord
): { changed: boolean; updated: BillRecord } {
  const { bill: parsed } = parseGenericElectricityPdfText(text, fileName);

  const existingInvValid =
    Boolean(existing.invoiceNumber?.trim()) &&
    isValidBillIdentifierToken(existing.invoiceNumber) &&
    !isUnhashedSyntheticBillId(existing.invoiceNumber);
  const nextInvoiceNumber = (
    !existingInvValid && parsed.invoiceNumber
      ? parsed.invoiceNumber
      : existing.invoiceNumber || parsed.invoiceNumber
  ).slice(0, 40);

  const parsedIssueValid = parseItalianDateParts(parsed.issueDate);
  const existingIssueValid = parseItalianDateParts(existing.issueDate);
  const nextIssueDate = (
    !existingIssueValid && parsedIssueValid
      ? parsedIssueValid.formatted
      : existingIssueValid?.formatted || existing.issueDate || parsed.issueDate || '01/01/2025'
  ).slice(0, 20);

  const nextSortKey = /^[0-9]{4}-[0-9]{2}$/.test(parsed.sortKey)
    ? existing.sortKey && /^[0-9]{4}-[0-9]{2}$/.test(existing.sortKey) && !/bolletta/i.test(existing.period || '')
      ? existing.sortKey
      : parsed.sortKey
    : existing.sortKey;

  const nextYear =
    parsed.year >= 2020 && parsed.year <= 2100 && (!existing.year || existing.year < 2020 || /bolletta/i.test(existing.period || ''))
      ? parsed.year
      : Math.min(2100, Math.max(2020, existing.year || parsed.year || new Date().getFullYear()));

  const existingNeedsPeriod =
    !existing.period ||
    /^bolletta\b/i.test(existing.period) ||
    !/[a-z]{3}/i.test(existing.period);
  const parsedHasCleanPeriod =
    Boolean(parsed.period) && !/^bolletta\b/i.test(parsed.period);
  const nextPeriod = (
    existingNeedsPeriod && parsedHasCleanPeriod
      ? parsed.period
      : existing.period || parsed.period
  ).slice(0, 80);

  const nextTotalPaid =
    existing.totalPaid <= 0 && parsed.totalPaid > 0 ? parsed.totalPaid : existing.totalPaid;
  const nextKwh = existing.kwh <= 0 && parsed.kwh > 0 ? parsed.kwh : existing.kwh;
  const nextCanoneTv =
    existing.canoneTv <= 0 && parsed.canoneTv > 0 ? parsed.canoneTv : existing.canoneTv;
  const nextElectricityOnly =
    existing.electricityOnly <= 0 && parsed.electricityOnly > 0
      ? parsed.electricityOnly
      : existing.electricityOnly;
  const nextVarCost =
    existing.variableCostPerKwh <= 0 && parsed.variableCostPerKwh > 0
      ? parsed.variableCostPerKwh
      : existing.variableCostPerKwh;

  const updated: BillRecord = {
    ...existing,
    invoiceNumber: nextInvoiceNumber,
    pdfFileKey:
      existing.pdfFileKey ||
      `bill_elec_${existing.invoiceNumber.replace(/[^a-zA-Z0-9_-]/g, '') || 'unknown'}`,
    issueDate: nextIssueDate,
    sortKey: nextSortKey,
    year: nextYear,
    period: nextPeriod,
    supplier:
      existing.supplier && existing.supplier !== 'Fornitore Luce'
        ? existing.supplier
        : parsed.supplier,
    offerName:
      existing.offerName && existing.offerName !== 'Importata Auto'
        ? existing.offerName
        : parsed.offerName,
    kwh: nextKwh,
    punText:
      existing.punText && existing.punText !== '—' ? existing.punText : parsed.punText,
    variableCostPerKwh: nextVarCost,
    canoneTv: nextCanoneTv,
    electricityOnly: nextElectricityOnly,
    totalPaid: nextTotalPaid,
  };

  const changed =
    updated.invoiceNumber !== existing.invoiceNumber ||
    updated.period !== existing.period ||
    updated.issueDate !== existing.issueDate ||
    updated.sortKey !== existing.sortKey ||
    updated.year !== existing.year ||
    updated.supplier !== existing.supplier ||
    updated.kwh !== existing.kwh ||
    Math.abs(updated.totalPaid - existing.totalPaid) > 0.009;

  return { changed, updated };
}

export function analyzeTariBillPdfText(
  text: string,
  fileName: string,
  existing: TariBillRecord
): { changed: boolean; updated: Omit<TariBillRecord, 'id'> } {
  const parsed = parseTariPdfText(text, '', '', fileName);
  if (!parsed) {
    return {
      changed: false,
      updated: {
        noticeNumber: existing.noticeNumber,
        pdfFileKey: existing.pdfFileKey,
        issueDate: existing.issueDate,
        dueDate: existing.dueDate,
        year: existing.year,
        period: existing.period,
        supplier: existing.supplier,
        totalPaid: existing.totalPaid,
        paid: existing.paid,
        source: existing.source,
        note: existing.note,
      },
    };
  }

  const parsedHasRichPeriod =
    Boolean(parsed.period) &&
    !/avviso\s+di\s+pagamento/i.test(parsed.period) &&
    !/^TARI\s+\d{4}\s*$/i.test(parsed.period);
  const parsedHasExplicitRangeOrRata =
    parsedHasRichPeriod &&
    (!/^TARI\s+\d{4}\s*[–-]\s*Scad\./i.test(parsed.period) ||
      /^TARI\s+\d{4}\s*[–-]\s*Scad\./i.test(existing.period || ''));
  const existingNeedsPeriod =
    !existing.period ||
    /avviso\s+di\s+pagamento/i.test(existing.period) ||
    /^(?:avviso\s+)?tari(?:\s+\d{4})?\s*$/i.test(existing.period) ||
    !/[a-z]{3}/i.test(existing.period);

  const nextPeriod = (
    parsedHasRichPeriod && existingNeedsPeriod
      ? parsed.period
      : parsedHasExplicitRangeOrRata && !existing.period?.trim()
        ? parsed.period
        : existingNeedsPeriod && existing.period
          ? existing.period
          : parsedHasExplicitRangeOrRata && /^TARI\s+\d{4}\s*[–-]/i.test(existing.period || '')
            ? parsed.period
            : existing.period || parsed.period
  ).slice(0, 80);

  const nextTotalPaid =
    parsed.totalPaid > 0 &&
    (existing.totalPaid <= 0 || (existing.totalPaid < 15 && parsed.totalPaid >= 15))
      ? parsed.totalPaid
      : existing.totalPaid;

  const parsedIssueValid = parseItalianDateParts(parsed.issueDate);
  const existingIssueValid = parseItalianDateParts(existing.issueDate);
  const nextIssueDate = (
    !existingIssueValid && parsedIssueValid
      ? parsedIssueValid.formatted
      : existing.issueDate || parsed.issueDate || '—'
  ).slice(0, 20);

  const parsedDueValid = parseItalianDateParts(parsed.dueDate);
  const existingDueValid = parseItalianDateParts(existing.dueDate);
  const nextDueDate = (
    !existingDueValid && parsedDueValid
      ? parsedDueValid.formatted
      : existing.dueDate || parsed.dueDate || nextIssueDate
  ).slice(0, 20);

  const nextYear =
    parsed.year >= 2020 && parsed.year <= 2100 ? parsed.year : existing.year;

  const existingNoticeValid =
    Boolean(existing.noticeNumber?.trim()) &&
    isValidBillIdentifierToken(existing.noticeNumber) &&
    !isUnhashedSyntheticBillId(existing.noticeNumber);
  const nextNoticeNumber = (
    !existingNoticeValid && parsed.noticeNumber
      ? parsed.noticeNumber
      : existing.noticeNumber || parsed.noticeNumber
  ).slice(0, 50);

  const updated: Omit<TariBillRecord, 'id'> = {
    noticeNumber: nextNoticeNumber,
    pdfFileKey:
      existing.pdfFileKey ||
      `bill_tari_${existing.noticeNumber.replace(/[^a-zA-Z0-9_-]/g, '') || 'unknown'}`,
    issueDate: nextIssueDate,
    dueDate: nextDueDate,
    year: nextYear,
    period: nextPeriod,
    supplier:
      existing.supplier && existing.supplier !== 'Ente / TARI'
        ? existing.supplier
        : parsed.supplier,
    totalPaid: nextTotalPaid,
    paid: existing.paid,
    source: existing.source,
    note: existing.note,
  };

  const changed =
    updated.noticeNumber !== existing.noticeNumber ||
    updated.period !== existing.period ||
    Math.abs(updated.totalPaid - existing.totalPaid) > 0.009 ||
    updated.issueDate !== existing.issueDate ||
    updated.dueDate !== existing.dueDate ||
    updated.year !== existing.year ||
    updated.supplier !== existing.supplier;

  return { changed, updated };
}

function detectBillDomainSignals(text: string, fileName: string) {
  const hay = `${fileName}\n${text.slice(0, 12000)}`.toLowerCase();
  const hasTariSignal =
    /\b(tari|tassa\s+(?:sui\s+)?rifiuti|tributo\s+rifiuti|tefa|superficie\s+tassabile|rifiuti\s+urbani|servizio\s+gestione\s+rifiuti)\b/.test(
      hay
    ) ||
    (/\b(avviso\s+di\s+pagamento|pagopa)\b/.test(hay) &&
      /\b(rifiuti|tributo|comune\s+di|acegas|hera|iren|veritas|alia|ama)\b/.test(hay));

  const hasWaterSignal =
    /\b(servizio\s+idrico|acquedotto|fognatura|depurazione|acqua\s+potabile|bolletta\s+acqua|metri\s+cubi|m³|m3)\b/.test(
      hay
    ) || (/\bmc\b/.test(hay) && /\b(acqua|idrico|lettura)\b/.test(hay));

  const hasElectricitySignal =
    /\b(energia\s+elettrica|fornitura\s+(?:di\s+)?energia|fornitura\s+luce|bolletta\s+luce|kwh|pod|oneri\s+di\s+sistema|canone\s+tv|materia\s+energia|trasporto\s+e\s+gestione\s+contatore|pun|potenza\s+impegnata|octopus|edison|enel|plenitude|engie|sorgenia|illumia|acea|a2a|servizio\s+elettrico)\b/.test(
      hay
    );

  const hasBillingSignal =
    /\b(bolletta|fattura|avviso\s+di\s+pagamento|totale\s+da\s+pagare|importo\s+da\s+pagare|totale\s+avviso|totale\s+fattura|totale\s+bolletta|totale\s+dovuto|scadenza|pagopa|codice\s+avviso|n°?\s*fattura)\b/.test(
      hay
    );

  return {
    hasTariSignal,
    hasWaterSignal,
    hasElectricitySignal,
    hasBillingSignal,
  };
}

function detectUtilityKind(text: string, fileName: string): 'luce' | 'acqua' | 'tari' {
  const { hasTariSignal, hasWaterSignal } = detectBillDomainSignals(text, fileName);
  const hay = `${fileName}\n${text.slice(0, 5000)}`.toLowerCase();
  if (hasTariSignal || (hay.includes('f24') && /\b(rifiuti|tari|3944)\b/.test(hay))) {
    return 'tari';
  }
  if (hasWaterSignal || (hay.includes('acqua') && !hay.includes('kwh'))) {
    return 'acqua';
  }
  return 'luce';
}

function isContractDocument(text: string, fileName: string): boolean {
  const hay = `${fileName}\n${text.slice(0, 6000)}`.toLowerCase();
  const contractSignal =
    fileName.toLowerCase().includes('contratt') ||
    /\b(proposta\s+di\s+contratto|contratto\s+di\s+(?:fornitura|locazione|mutuo)|condizioni\s+generali\s+di\s+(?:contratto|fornitura)|modulo\s+di\s+adesione|scheda\s+di\s+confrontabilit[àa]|modulo\s+ripensamento|contract)\b/.test(
      hay
    );
  const billSignal =
    /\b(bolletta\s+n|fattura\s+n|avviso\s+di\s+pagamento|totale\s+da\s+pagare|importo\s+da\s+pagare|totale\s+avviso|totale\s+fattura|consumo\s+fatturato)\b/.test(
      hay
    );
  return contractSignal && !billSignal;
}

function detectNonBillDocumentReason(text: string, fileName: string): string | null {
  if (text.trim().length < 25) {
    return 'Il PDF non contiene testo leggibile (file vuoto o scansione immagine senza OCR): ignorato.';
  }
  if (isContractDocument(text, fileName)) {
    return 'Il documento sembra un contratto o un modulo informativo, non una bolletta: ignorato.';
  }

  const hay = `${fileName}\n${text.slice(0, 6000)}`.toLowerCase();
  const signals = detectBillDomainSignals(text, fileName);
  const hasStrongUtilityAndBill =
    signals.hasBillingSignal &&
    (signals.hasTariSignal || signals.hasWaterSignal || signals.hasElectricitySignal);

  if (!hasStrongUtilityAndBill) {
    if (
      /\b(manuale\s+d['’]?uso|istruzioni\s+per\s+l['’]?uso|libretto\s+di\s+istruzioni|user\s+manual|avvertenze\s+di\s+sicurezza|scheda\s+tecnica|installazione\s+e\s+manutenzione)\b/.test(
        hay
      )
    ) {
      return 'Il file sembra un manuale o una scheda tecnica, non una bolletta: ignorato.';
    }
    if (
      /\b(polizza\s+assicurativa|rc\s+auto|certificato\s+di\s+assicurazione|attestato\s+di\s+rischio|quietanza\s+assicurativa|sinistro)\b/.test(
        hay
      )
    ) {
      return 'Il file sembra una polizza o un documento assicurativo, non una bolletta: ignorato.';
    }
    if (
      /\b(carta\s+d['’]?identit[àa]|passaporto|patente\s+di\s+guida|estratto\s+conto|modello\s+730|certificazione\s+unica|busta\s+paga|cedolino|visura\s+catastale|atto\s+notarile|rogito|conferma\s+d['’]?ordine|lettera\s+di\s+vettura|ricevuta\s+di\s+spedizione|libretto\s+di\s+circolazione)\b/.test(
        hay
      )
    ) {
      return 'Il file non è una bolletta (documento personale, fiscale, bancario o d’acquisto): ignorato.';
    }
  }

  return null;
}

function parseCsvOrJsonText(
  content: string,
  fileName: string,
  forcedKind?: 'luce' | 'acqua' | 'tari'
): ImportedBillDraft[] {
  const trimmed = content.trim();
  if (!trimmed) return [];

  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      const list = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === 'object' && 'electricityBills' in parsed
          ? (parsed as { electricityBills?: unknown[] }).electricityBills || []
          : [parsed];

      const drafts: ImportedBillDraft[] = [];
      list.forEach((item, idx) => {
        if (!item || typeof item !== 'object') return;
        const rec = item as Record<string, unknown>;
        if ('cubicMeters' in rec) {
          drafts.push({
            id: `imp_${Date.now()}_${idx}`,
            kind: 'acqua',
            fileName,
            confidence: 'alta',
            rawPreview: JSON.stringify(rec, null, 2).slice(0, 900),
            data: {
              invoiceNumber: String(rec.invoiceNumber || `H2O_${idx + 1}`).slice(0, 40),
              issueDate: String(rec.issueDate || new Date().toLocaleDateString('it-IT')).slice(0, 20),
              year: Number(rec.year || new Date().getFullYear()),
              period: normalizeCleanPeriodLabel(
                String(rec.period || ''),
                String(rec.issueDate || ''),
                Number(rec.year || new Date().getFullYear()),
                fileName
              ).slice(0, 80),
              cubicMeters: Number(rec.cubicMeters || 0),
              fixedCostEur: Number(rec.fixedCostEur || 0),
              totalPaid: Number(rec.totalPaid || 0),
              note: rec.note ? String(rec.note).slice(0, 240) : undefined,
            },
          });
        } else if ('noticeNumber' in rec) {
          drafts.push({
            id: `imp_${Date.now()}_${idx}`,
            kind: 'tari',
            fileName,
            confidence: 'alta',
            rawPreview: JSON.stringify(rec, null, 2).slice(0, 900),
            data: {
              noticeNumber: String(rec.noticeNumber || `TARI_${idx + 1}`).slice(0, 50),
              issueDate: String(rec.issueDate || '—').slice(0, 20),
              dueDate: String(rec.dueDate || '—').slice(0, 20),
              year: Number(rec.year || new Date().getFullYear()),
              period: String(rec.period || 'TARI importata').slice(0, 80),
              supplier: String(rec.supplier || 'AcegasApsAmga / TARI').slice(0, 80),
              totalPaid: Number(rec.totalPaid || 0),
              paid: Boolean(rec.paid),
              source: 'manuale',
              note: rec.note ? String(rec.note).slice(0, 240) : undefined,
            },
          });
        } else {
          const totalPaid = Number(rec.totalPaid || 0);
          const canoneTv = Number(rec.canoneTv || 0);
          const electricityOnly = Number(
            rec.electricityOnly ?? Math.max(0, totalPaid - canoneTv)
          );
          const year = Number(rec.year || new Date().getFullYear());
          drafts.push({
            id: `imp_${Date.now()}_${idx}`,
            kind: 'luce',
            fileName,
            confidence: 'alta',
            rawPreview: JSON.stringify(rec, null, 2).slice(0, 900),
            data: {
              invoiceNumber: String(rec.invoiceNumber || `IMP_${idx + 1}`).slice(0, 40),
              issueDate: String(rec.issueDate || new Date().toLocaleDateString('it-IT')).slice(0, 20),
              sortKey: String(rec.sortKey || `${year}-01`).slice(0, 16),
              year,
              period: normalizeCleanPeriodLabel(
                String(rec.period || ''),
                String(rec.issueDate || ''),
                year,
                fileName
              ).slice(0, 80),
              supplier: String(rec.supplier || 'Fornitore Luce').slice(0, 80),
              offerName: String(rec.offerName || 'Tariffa Luce').slice(0, 100),
              kwh: Math.round(Number(rec.kwh || 0)),
              punText: String(rec.punText || '—').slice(0, 60),
              variableCostPerKwh: Number(rec.variableCostPerKwh || 0.16),
              canoneTv,
              electricityOnly,
              totalPaid,
              note: rec.note ? String(rec.note).slice(0, 240) : undefined,
            },
          });
        }
      });
      if (drafts.length > 0) return drafts;
    } catch {
      // fall through to text parsing
    }
  }

  // CSV line-by-line check
  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim());
  const sep = lines[0]?.includes(';') ? ';' : ',';
  if (lines.length >= 2 && lines[0].includes(sep)) {
    const headers = lines[0].split(sep).map((h) => h.trim().toLowerCase().replace(/"/g, ''));
    const hasBillHeader = headers.some((h) =>
      [
        'fattura',
        'invoice',
        'avviso',
        'totale',
        'total',
        'importo',
        'kwh',
        'fornitore',
        'periodo',
        'mc',
        'm3',
        'tari',
        'rifiuti',
      ].some((k) => h.includes(k))
    );
    if (hasBillHeader) {
      const idx = (keys: string[]) => headers.findIndex((h) => keys.some((k) => h.includes(k)));
      const iInv = idx(['fattura', 'invoice', 'avviso', 'numero']);
      const iDate = idx(['data', 'emissione', 'date']);
      const iPeriod = idx(['periodo', 'period']);
      const iSupp = idx(['fornitore', 'supplier', 'ente']);
      const iKwh = idx(['kwh', 'consumo']);
      const iMc = idx(['mc', 'm3', 'metri']);
      const iTot = idx(['totale', 'total', 'importo']);
      const iTv = idx(['canone', 'tv']);
      const iDue = idx(['scadenza', 'due']);
      const iYear = idx(['anno', 'year']);
      const tariColumns =
        headers.some((h) => ['tari', 'rifiuti', 'tributo'].some((k) => h.includes(k))) ||
        (headers.some((h) => h.includes('avviso')) && iDue >= 0);
      const waterColumns = headers.some((h) =>
        ['m3', 'm³', 'mc', 'metri cubi'].some((k) => h.includes(k))
      );
      const drafts: ImportedBillDraft[] = [];

      for (let r = 1; r < lines.length; r++) {
        const cols = lines[r].split(sep).map((c) => c.trim().replace(/^"|"$/g, ''));
        if (cols.every((c) => !c)) continue;
        const rowKind =
          forcedKind ||
          (tariColumns
            ? 'tari'
            : waterColumns
              ? 'acqua'
              : detectUtilityKind(lines[r], fileName));
        const issueDate = (iDate >= 0 ? cols[iDate] : '') || new Date().toLocaleDateString('it-IT');
        const dm = issueDate.match(/(\d{2})\/(\d{2})\/(\d{4})/);
        const periodValue = iPeriod >= 0 ? cols[iPeriod] : '';
        const periodInfo = extractSortKeyAndYear(
          `periodo ${periodValue}\n${lines[r]}`,
          issueDate
        );
        const yearValue = iYear >= 0 ? Number(cols[iYear]) : NaN;
        const year =
          Number.isFinite(yearValue) && yearValue > 0
            ? yearValue
            : periodValue
              ? periodInfo.year
              : dm
                ? Number(dm[3])
                : periodInfo.year;
        const sortKey = periodValue
          ? periodInfo.sortKey
          : dm
            ? `${dm[3]}-${dm[2]}`
            : periodInfo.sortKey || `${year}-01`;
        const totalPaid = iTot >= 0 ? parseItNumber(cols[iTot]) : 0;

        if (rowKind === 'tari') {
          const dueDate = (iDue >= 0 ? cols[iDue] : '') || issueDate;
          const dueYearMatch =
            dueDate.match(/\b(\d{2})\/\d{2}\/(20\d{2})\b/) ||
            dueDate.match(/\b(20\d{2})[-/]\d{2}[-/]\d{2}\b/);
          const tariYear =
            Number.isFinite(yearValue) && yearValue > 0
              ? yearValue
              : periodValue
                ? periodInfo.year
                : dueYearMatch
                  ? Number(dueYearMatch[dueYearMatch.length - 1])
                  : year;
          const noticeNumber = iInv >= 0 ? cols[iInv] : `TARI_${tariYear}_${r}`;
          drafts.push({
            id: `imp_${Date.now()}_${r}`,
            kind: 'tari',
            fileName,
            confidence: noticeNumber && totalPaid > 0 ? 'alta' : 'media',
            rawPreview: lines[r],
            data: {
              noticeNumber: noticeNumber.slice(0, 50),
              issueDate: issueDate.slice(0, 20),
              dueDate: dueDate.slice(0, 20),
              year: tariYear,
              period: (periodValue || `TARI ${tariYear}`).slice(0, 80),
              supplier: (iSupp >= 0 ? cols[iSupp] : 'Ente / TARI').slice(0, 80),
              totalPaid,
              paid: false,
              source: 'manuale',
              note: `Importata da ${fileName}`.slice(0, 240),
            },
          });
        } else if (rowKind === 'acqua' || (iMc >= 0 && cols[iMc])) {
          drafts.push({
            id: `imp_${Date.now()}_${r}`,
            kind: 'acqua',
            fileName,
            confidence: 'alta',
            rawPreview: lines[r],
            data: {
              invoiceNumber: (iInv >= 0 ? cols[iInv] : `H2O_${r}`).slice(0, 40),
              issueDate: issueDate.slice(0, 20),
              year,
              period: normalizeCleanPeriodLabel(
                periodValue || periodInfo.period,
                issueDate,
                year,
                fileName
              ).slice(0, 80),
              cubicMeters: parseItNumber(cols[iMc]),
              fixedCostEur: 0,
              totalPaid,
              note: `Importata da ${fileName}`.slice(0, 240),
            },
          });
        } else {
          const canoneTv = iTv >= 0 ? parseItNumber(cols[iTv]) : 0;
          const kwh = iKwh >= 0 ? Math.round(parseItNumber(cols[iKwh])) : 0;
          const electricityOnly = Math.round(Math.max(0, totalPaid - canoneTv) * 100) / 100;
          drafts.push({
            id: `imp_${Date.now()}_${r}`,
            kind: 'luce',
            fileName,
            confidence: 'alta',
            rawPreview: lines[r],
            data: {
              invoiceNumber: (iInv >= 0 ? cols[iInv] : `IMP_${r}`).slice(0, 40),
              issueDate: issueDate.slice(0, 20),
              sortKey,
              year,
              period: normalizeCleanPeriodLabel(
                periodValue || periodInfo.period,
                issueDate,
                year,
                fileName
              ).slice(0, 80),
              supplier: ((iSupp >= 0 ? cols[iSupp] : '') || 'Fornitore Luce').slice(0, 80),
              offerName: 'Importata CSV',
              kwh,
              punText: '—',
              variableCostPerKwh:
                kwh > 0 && electricityOnly > 0
                  ? Math.round((electricityOnly / kwh) * 1000) / 1000
                  : 0.16,
              canoneTv,
              electricityOnly,
              totalPaid,
              note: `Importata da ${fileName}`.slice(0, 240),
            },
          });
        }
      }
      if (drafts.length > 0) return drafts;
    }
  }

  return parseBillText(trimmed, fileName);
}

export interface RejectedBillFile {
  fileName: string;
  reason: string;
}

export interface ParsedBillFilesResult {
  drafts: ImportedBillDraft[];
  rejected: RejectedBillFile[];
}

export function evaluateBillText(
  text: string,
  fileName: string,
  forcedKind?: 'luce' | 'acqua' | 'tari'
): { drafts: ImportedBillDraft[]; rejectionReason?: string } {
  const nonBillReason = detectNonBillDocumentReason(text, fileName);
  if (nonBillReason) {
    return { drafts: [], rejectionReason: nonBillReason };
  }

  const signals = detectBillDomainSignals(text, fileName);
  if (!forcedKind && !signals.hasTariSignal && !signals.hasWaterSignal && !signals.hasElectricitySignal) {
    return {
      drafts: [],
      rejectionReason:
        'Il documento non è riconosciuto come bolletta Luce, Acqua o TARI: ignorato.',
    };
  }

  const kind = forcedKind || detectUtilityKind(text, fileName);
  const rawPreview = text.trim().slice(0, 1800);

  if (kind === 'tari') {
    const parsed = parseTariPdfText(text, '', '', fileName);
    const hasTariContext = signals.hasTariSignal || (Boolean(forcedKind) && signals.hasBillingSignal);
    if (!parsed || !hasTariContext || (parsed.totalPaid <= 0 && /^TARI_/.test(parsed.noticeNumber))) {
      return {
        drafts: [],
        rejectionReason:
          'Il documento non è riconosciuto come avviso TARI valido (mancano riferimenti TARI, importo o numero avviso): ignorato.',
      };
    }
    return {
      drafts: [
        {
          id: `imp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          kind: 'tari',
          fileName,
          confidence: parsed.totalPaid > 0 ? 'alta' : 'media',
          rawPreview,
          data: {
            ...parsed,
            source: 'manuale',
            note: `Importata da ${fileName}`.slice(0, 240),
          },
        },
      ],
    };
  }

  if (kind === 'acqua') {
    const { bill, confidence } = parseGenericWaterPdfText(text, fileName);
    const hasWaterContext =
      signals.hasWaterSignal || (Boolean(forcedKind) && signals.hasBillingSignal && bill.totalPaid > 0);
    if (!hasWaterContext || confidence === 'manuale' || (bill.totalPaid <= 0 && bill.cubicMeters <= 0)) {
      return {
        drafts: [],
        rejectionReason:
          'Il documento non è riconosciuto come bolletta Acqua valida (mancano consumo, importo o estremi fattura): ignorato.',
      };
    }
    return {
      drafts: [
        {
          id: `imp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          kind: 'acqua',
          fileName,
          confidence,
          rawPreview,
          data: bill,
        },
      ],
    };
  }

  const { bill, confidence } = parseGenericElectricityPdfText(text, fileName);
  const hasElectricityContext =
    signals.hasElectricitySignal || (Boolean(forcedKind) && signals.hasBillingSignal && bill.totalPaid > 0);
  if (!hasElectricityContext || confidence === 'manuale' || (bill.totalPaid <= 0 && bill.kwh <= 0)) {
    return {
      drafts: [],
      rejectionReason:
        'Il documento non è riconosciuto come bolletta Luce valida (mancano riferimenti fornitura, consumo o importo): ignorato.',
    };
  }

  return {
    drafts: [
      {
        id: `imp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        kind: 'luce',
        fileName,
        confidence,
        rawPreview,
        data: bill,
      },
    ],
  };
}

export function parseBillText(
  text: string,
  fileName: string,
  forcedKind?: 'luce' | 'acqua' | 'tari'
): ImportedBillDraft[] {
  return evaluateBillText(text, fileName, forcedKind).drafts;
}

async function fingerprintBytes(bytes: ArrayBuffer): Promise<string | undefined> {
  if (!globalThis.crypto?.subtle) return undefined;
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function fingerprintBillFile(file: File): Promise<string | undefined> {
  try {
    const buffer = await file.arrayBuffer();
    return await fingerprintBytes(buffer);
  } catch {
    return undefined;
  }
}

export async function parseImportedBillFilesDetailed(
  files: FileList | File[],
  forcedKind?: 'luce' | 'acqua' | 'tari'
): Promise<ParsedBillFilesResult> {
  const drafts: ImportedBillDraft[] = [];
  const rejected: RejectedBillFile[] = [];
  const fileArr = Array.from(files);

  for (const file of fileArr) {
    const lower = file.name.toLowerCase();
    let draftsForFile: ImportedBillDraft[] = [];
    let rejectionReason: string | undefined;
    let sourceFileFingerprint: string | undefined;

    if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
      try {
        const buffer = await file.arrayBuffer();
        sourceFileFingerprint = await fingerprintBytes(buffer);
        const text = await extractPdfTextFromBytes(new Uint8Array(buffer), 10);
        const evaluated = evaluateBillText(text, file.name, forcedKind);
        draftsForFile = evaluated.drafts;
        rejectionReason = evaluated.rejectionReason;
      } catch (err) {
        console.warn('Errore lettura PDF bolletta:', err);
        draftsForFile = [];
        rejectionReason = 'Impossibile leggere il file PDF (potrebbe essere danneggiato o protetto): ignorato.';
      }
    } else {
      const content = await file.text();
      sourceFileFingerprint = await fingerprintBytes(new TextEncoder().encode(content).buffer);
      draftsForFile = parseCsvOrJsonText(content, file.name, forcedKind);
      if (draftsForFile.length === 0) {
        rejectionReason = 'Il file non contiene dati di bolletta riconosciuti: ignorato.';
      }
    }

    if (draftsForFile.length === 0) {
      rejected.push({
        fileName: file.name,
        reason:
          rejectionReason ||
          'Il documento non è riconosciuto come una bolletta Luce, Acqua o TARI valida: ignorato.',
      });
      continue;
    }

    for (const d of draftsForFile) {
      drafts.push({ ...d, sourceFile: file, sourceFileFingerprint });
    }
  }

  return { drafts, rejected };
}

export async function parseImportedBillFiles(
  files: FileList | File[],
  forcedKind?: 'luce' | 'acqua' | 'tari'
): Promise<ImportedBillDraft[]> {
  const { drafts } = await parseImportedBillFilesDetailed(files, forcedKind);
  return drafts;
}
