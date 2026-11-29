import { TariBillRecord, WaterBillRecord } from '../types/home';
import {
  analyzeTariBillPdfText,
  analyzeWaterBillPdfText,
  extractPdfTextFromBytes,
} from './billImporter';
import {
  isGenericOrFallbackBillPeriod,
  parseItalianDateParts,
} from './billNaming';
import { getTariBillFileKey, getVaultFile, getWaterBillFileKey } from './documentVault';

const CHECKED_CACHE_PREFIX = 'myhome_water_pdf_checked_v1_';
const CHECK_PARSER_VERSION = 'v4';
const TARI_CHECKED_CACHE_PREFIX = 'myhome_tari_pdf_checked_v1_';
const TARI_CHECK_PARSER_VERSION = 'v3';

const REPAIR_IT_MONTH_MAP: Record<string, number> = {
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
  sett: 9,
  settembre: 9,
  ott: 10,
  ottobre: 10,
  nov: 11,
  novembre: 11,
  dic: 12,
  dicembre: 12,
};

function extractEndYmFromPeriod(period?: string): number | null {
  const s = (period || '').trim();
  if (!s) return null;
  const matches = [
    ...s.matchAll(
      /\b(gen(?:naio)?|feb(?:braio)?|mar(?:zo)?|apr(?:ile)?|mag(?:gio)?|giu(?:gno)?|lug(?:lio)?|ago(?:sto)?|set(?:tembre|t)?|ott(?:obre)?|nov(?:embre)?|dic(?:embre)?)\b(?:\s+(20\d{2}))?/gi
    ),
  ];
  if (matches.length === 0) return null;
  const last = matches[matches.length - 1];
  const month = REPAIR_IT_MONTH_MAP[last[1].toLowerCase()];
  if (!month) return null;
  const yearMatch = last[2] || s.match(/\b(20\d{2})\b/)?.[1];
  if (!yearMatch) return null;
  const year = Number(yearMatch);
  return year * 12 + month;
}

export function isWaterPeriodInconsistentWithIssueDate(
  period?: string,
  issueDate?: string
): boolean {
  const cleanPeriod = (period || '').trim();
  if (!cleanPeriod) return true;
  // Acqua bills are multi-month; single-month labels (e.g. "Ago 2026") should be re-verified
  if (!/[–-]/.test(cleanPeriod)) return true;

  const parsedIssue = parseItalianDateParts(issueDate);
  if (!parsedIssue) return false;
  const endYm = extractEndYmFromPeriod(cleanPeriod);
  if (endYm === null) return true;
  const issueYm = parsedIssue.year * 12 + parsedIssue.month;
  return endYm > issueYm + 1 || endYm < issueYm - 2;
}

function buildBillCheckSignature(bill: WaterBillRecord): string {
  return `${CHECK_PARSER_VERSION}|${bill.invoiceNumber}|${bill.issueDate}|${bill.period}|${bill.year}|${bill.cubicMeters}`;
}

export function needsWaterBillPeriodRepair(bill: WaterBillRecord): boolean {
  if (isGenericOrFallbackBillPeriod(bill.period)) return true;
  if (bill.cubicMeters <= 0 || bill.cubicMeters === 4) return true;
  if (isWaterPeriodInconsistentWithIssueDate(bill.period, bill.issueDate)) return true;
  return false;
}

function isBillAlreadyChecked(bill: WaterBillRecord): boolean {
  if (typeof window === 'undefined' || !bill.id) return false;
  try {
    return (
      window.localStorage.getItem(`${CHECKED_CACHE_PREFIX}${bill.id}`) ===
      buildBillCheckSignature(bill)
    );
  } catch {
    return false;
  }
}

function markBillChecked(bill: WaterBillRecord): void {
  if (typeof window === 'undefined' || !bill.id) return;
  try {
    window.localStorage.setItem(
      `${CHECKED_CACHE_PREFIX}${bill.id}`,
      buildBillCheckSignature(bill)
    );
  } catch {
    // ignore storage errors
  }
}

export interface WaterBillRepairSummary {
  inspectedCount: number;
  updatedCount: number;
  skippedNoPdfCount: number;
}

export async function repairWaterBillsFromVault({
  bills,
  onUpdateWaterBill,
  forceAll = false,
  ownerUid,
}: {
  bills: WaterBillRecord[];
  onUpdateWaterBill: (id: string, bill: Omit<WaterBillRecord, 'id'>) => Promise<void>;
  forceAll?: boolean;
  ownerUid?: string;
}): Promise<WaterBillRepairSummary> {
  let inspectedCount = 0;
  let updatedCount = 0;
  let skippedNoPdfCount = 0;

  for (const bill of bills) {
    if (!bill.id) continue;
    if (!forceAll && (!needsWaterBillPeriodRepair(bill) || isBillAlreadyChecked(bill))) {
      continue;
    }

    const primaryKey = bill.pdfFileKey || getWaterBillFileKey(bill.invoiceNumber);
    const fallbackKey = getWaterBillFileKey(bill.invoiceNumber);
    let stored = null;
    try {
      stored = await getVaultFile(primaryKey, ownerUid);
      if (!stored && fallbackKey && fallbackKey !== primaryKey) {
        stored = await getVaultFile(fallbackKey, ownerUid);
      }
    } catch {
      stored = null;
    }

    if (!stored) {
      skippedNoPdfCount++;
      continue;
    }

    inspectedCount++;
    try {
      const pdfBytes = new Uint8Array(await stored.blob.arrayBuffer());
      const text = await extractPdfTextFromBytes(pdfBytes, 8);
      if (!text.trim()) {
        markBillChecked(bill);
        continue;
      }

      const { changed, updated } = analyzeWaterBillPdfText(text, stored.fileName, bill);
      if (
        changed &&
        updated.issueDate.length >= 8 &&
        updated.issueDate.length <= 20 &&
        updated.period.length >= 1 &&
        updated.period.length <= 80 &&
        updated.year >= 2020 &&
        updated.year <= 2100
      ) {
        await onUpdateWaterBill(bill.id, updated);
        updatedCount++;
        markBillChecked({
          ...updated,
          id: bill.id,
        });
      } else {
        markBillChecked(bill);
      }
    } catch (err) {
      console.warn(`Analisi periodo PDF bolletta acqua ${bill.invoiceNumber} non riuscita:`, err);
    }
  }

  return {
    inspectedCount,
    updatedCount,
    skippedNoPdfCount,
  };
}

function buildTariCheckSignature(bill: TariBillRecord): string {
  return `${TARI_CHECK_PARSER_VERSION}|${bill.noticeNumber}|${bill.period}|${bill.totalPaid}|${bill.year}`;
}

export function needsTariBillRepair(bill: TariBillRecord): boolean {
  if (bill.totalPaid <= 0 || bill.totalPaid < 15) return true;
  if (isGenericOrFallbackBillPeriod(bill.period)) return true;
  if (/avviso\s+di\s+pagamento/i.test(bill.period)) return true;
  if (/^(?:avviso\s+)?tari\b/i.test(bill.period)) return true;
  if (!/[a-z]{3}/i.test(bill.period)) return true;
  return false;
}

function isTariAlreadyChecked(bill: TariBillRecord): boolean {
  if (typeof window === 'undefined' || !bill.id) return false;
  try {
    return (
      window.localStorage.getItem(`${TARI_CHECKED_CACHE_PREFIX}${bill.id}`) ===
      buildTariCheckSignature(bill)
    );
  } catch {
    return false;
  }
}

function markTariChecked(bill: TariBillRecord): void {
  if (typeof window === 'undefined' || !bill.id) return;
  try {
    window.localStorage.setItem(
      `${TARI_CHECKED_CACHE_PREFIX}${bill.id}`,
      buildTariCheckSignature(bill)
    );
  } catch {
    // ignore storage errors
  }
}

export async function repairTariBillsFromVault({
  bills,
  onUpdateTariBill,
  forceAll = false,
  ownerUid,
}: {
  bills: TariBillRecord[];
  onUpdateTariBill: (id: string, bill: Omit<TariBillRecord, 'id'>) => Promise<void>;
  forceAll?: boolean;
  ownerUid?: string;
}): Promise<WaterBillRepairSummary> {
  let inspectedCount = 0;
  let updatedCount = 0;
  let skippedNoPdfCount = 0;

  for (const bill of bills) {
    if (!bill.id) continue;
    if (!forceAll && (!needsTariBillRepair(bill) || isTariAlreadyChecked(bill))) {
      continue;
    }

    const primaryKey = bill.pdfFileKey || getTariBillFileKey(bill.noticeNumber);
    const fallbackKey = getTariBillFileKey(bill.noticeNumber);
    let stored = null;
    try {
      stored = await getVaultFile(primaryKey, ownerUid);
      if (!stored && fallbackKey && fallbackKey !== primaryKey) {
        stored = await getVaultFile(fallbackKey, ownerUid);
      }
    } catch {
      stored = null;
    }

    if (!stored) {
      skippedNoPdfCount++;
      continue;
    }

    inspectedCount++;
    try {
      const pdfBytes = new Uint8Array(await stored.blob.arrayBuffer());
      const text = await extractPdfTextFromBytes(pdfBytes, 8);
      if (!text.trim()) {
        markTariChecked(bill);
        continue;
      }

      const { changed, updated } = analyzeTariBillPdfText(text, stored.fileName, bill);
      if (
        changed &&
        updated.period.length >= 1 &&
        updated.period.length <= 80 &&
        updated.year >= 2020 &&
        updated.year <= 2100 &&
        updated.totalPaid >= 0
      ) {
        await onUpdateTariBill(bill.id, updated);
        updatedCount++;
        markTariChecked({
          ...updated,
          id: bill.id,
        });
      } else {
        markTariChecked(bill);
      }
    } catch (err) {
      console.warn(`Analisi PDF avviso TARI ${bill.noticeNumber} non riuscita:`, err);
    }
  }

  return {
    inspectedCount,
    updatedCount,
    skippedNoPdfCount,
  };
}
