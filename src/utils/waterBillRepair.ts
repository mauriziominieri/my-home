import { BillRecord, TariBillRecord, WaterBillRecord } from '../types/home';
import {
  analyzeElectricityBillPdfText,
  analyzeTariBillPdfText,
  analyzeWaterBillPdfText,
  extractPdfTextFromBytes,
  isUnhashedSyntheticBillId,
  isValidBillIdentifierToken,
} from './billImporter';
import {
  isGenericOrFallbackBillPeriod,
  parseItalianDateParts,
} from './billNaming';
import {
  getElectricityBillFileKey,
  getTariBillFileKey,
  getVaultFile,
  getWaterBillFileKey,
  isOctopusContractRecord,
} from './documentVault';

const CHECKED_CACHE_PREFIX = 'myhome_water_pdf_checked_v1_';
const CHECK_PARSER_VERSION = 'v5';
const TARI_CHECKED_CACHE_PREFIX = 'myhome_tari_pdf_checked_v1_';
const TARI_CHECK_PARSER_VERSION = 'v4';
const ELEC_CHECKED_CACHE_PREFIX = 'myhome_elec_pdf_checked_v1_';
const ELEC_CHECK_PARSER_VERSION = 'v1';

const REPARSE_MIGRATION_PREFIX = 'myhome_bills_reparse_v2026_12_10_';

export type ReparseCollectionKind = 'luce' | 'acqua' | 'tari';

export function hasCompletedBillsCollectionReparse(
  uid: string,
  kind: ReparseCollectionKind
): boolean {
  if (typeof window === 'undefined' || !uid) return true;
  try {
    return window.localStorage.getItem(`${REPARSE_MIGRATION_PREFIX}${uid}_${kind}`) === '1';
  } catch {
    return false;
  }
}

export function markBillsCollectionReparseDone(
  uid: string,
  kind: ReparseCollectionKind
): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    window.localStorage.setItem(`${REPARSE_MIGRATION_PREFIX}${uid}_${kind}`, '1');
  } catch {
    // ignore storage errors
  }
}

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
  if (!bill.invoiceNumber?.trim() || !isValidBillIdentifierToken(bill.invoiceNumber)) return true;
  if (isUnhashedSyntheticBillId(bill.invoiceNumber)) return true;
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
        updated.invoiceNumber.length >= 1 &&
        updated.invoiceNumber.length <= 40 &&
        updated.issueDate.length >= 8 &&
        updated.issueDate.length <= 20 &&
        updated.period.length >= 1 &&
        updated.period.length <= 80 &&
        updated.year >= 2020 &&
        updated.year <= 2100 &&
        updated.cubicMeters >= 0 &&
        updated.cubicMeters <= 10000 &&
        updated.fixedCostEur >= 0 &&
        updated.fixedCostEur <= 5000 &&
        updated.totalPaid >= 0 &&
        updated.totalPaid <= 50000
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
      console.warn(`Analisi PDF bolletta acqua ${bill.invoiceNumber} non riuscita:`, err);
    }
  }

  return {
    inspectedCount,
    updatedCount,
    skippedNoPdfCount,
  };
}

function buildElectricityCheckSignature(bill: BillRecord): string {
  return `${ELEC_CHECK_PARSER_VERSION}|${bill.invoiceNumber}|${bill.issueDate}|${bill.sortKey}|${bill.period}|${bill.year}|${bill.kwh}|${bill.totalPaid}`;
}

export function needsElectricityBillRepair(bill: BillRecord): boolean {
  if (isOctopusContractRecord(bill)) return false;
  if (!bill.invoiceNumber?.trim() || !isValidBillIdentifierToken(bill.invoiceNumber)) return true;
  if (isUnhashedSyntheticBillId(bill.invoiceNumber)) return true;
  if (isGenericOrFallbackBillPeriod(bill.period)) return true;
  if (!/^[0-9]{4}-[0-9]{2}$/.test(bill.sortKey || '')) return true;
  if (bill.totalPaid <= 0 || bill.kwh <= 0) return true;
  return false;
}

function isElectricityAlreadyChecked(bill: BillRecord): boolean {
  if (typeof window === 'undefined') return false;
  const key = bill.pdfFileKey || bill.invoiceNumber;
  if (!key) return false;
  try {
    return (
      window.localStorage.getItem(`${ELEC_CHECKED_CACHE_PREFIX}${key}`) ===
      buildElectricityCheckSignature(bill)
    );
  } catch {
    return false;
  }
}

function markElectricityChecked(bill: BillRecord): void {
  if (typeof window === 'undefined') return;
  const key = bill.pdfFileKey || bill.invoiceNumber;
  if (!key) return;
  try {
    window.localStorage.setItem(
      `${ELEC_CHECKED_CACHE_PREFIX}${key}`,
      buildElectricityCheckSignature(bill)
    );
  } catch {
    // ignore storage errors
  }
}

export async function repairElectricityBillsFromVault({
  bills,
  onUpdateElectricityBill,
  forceAll = false,
  ownerUid,
}: {
  bills: BillRecord[];
  onUpdateElectricityBill: (currentInvoiceNumber: string, bill: BillRecord) => Promise<void>;
  forceAll?: boolean;
  ownerUid?: string;
}): Promise<WaterBillRepairSummary> {
  let inspectedCount = 0;
  let updatedCount = 0;
  let skippedNoPdfCount = 0;

  for (const bill of bills) {
    if (isOctopusContractRecord(bill)) continue;
    if (!forceAll && (!needsElectricityBillRepair(bill) || isElectricityAlreadyChecked(bill))) {
      continue;
    }

    const primaryKey = bill.pdfFileKey || getElectricityBillFileKey(bill.invoiceNumber);
    const fallbackKey = getElectricityBillFileKey(bill.invoiceNumber);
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
      const text = await extractPdfTextFromBytes(pdfBytes, 10);
      if (!text.trim()) {
        markElectricityChecked(bill);
        continue;
      }

      const { changed, updated } = analyzeElectricityBillPdfText(text, stored.fileName, bill);
      if (
        changed &&
        updated.invoiceNumber.length >= 1 &&
        updated.invoiceNumber.length <= 40 &&
        updated.issueDate.length >= 8 &&
        updated.issueDate.length <= 20 &&
        /^[0-9]{4}-[0-9]{2}$/.test(updated.sortKey) &&
        updated.year >= 2020 &&
        updated.year <= 2100 &&
        updated.period.length >= 1 &&
        updated.period.length <= 80 &&
        updated.supplier.length >= 1 &&
        updated.supplier.length <= 80 &&
        updated.offerName.length >= 1 &&
        updated.offerName.length <= 100 &&
        updated.kwh >= 0 &&
        updated.kwh <= 100000 &&
        updated.variableCostPerKwh >= 0 &&
        updated.variableCostPerKwh <= 10 &&
        updated.canoneTv >= 0 &&
        updated.canoneTv <= 500 &&
        updated.electricityOnly >= 0 &&
        updated.electricityOnly <= 50000 &&
        updated.totalPaid >= 0 &&
        updated.totalPaid <= 50000
      ) {
        await onUpdateElectricityBill(bill.invoiceNumber, updated);
        updatedCount++;
        markElectricityChecked(updated);
      } else {
        markElectricityChecked(bill);
      }
    } catch (err) {
      console.warn(`Analisi PDF bolletta luce ${bill.invoiceNumber} non riuscita:`, err);
    }
  }

  return {
    inspectedCount,
    updatedCount,
    skippedNoPdfCount,
  };
}

function buildTariCheckSignature(bill: TariBillRecord): string {
  return `${TARI_CHECK_PARSER_VERSION}|${bill.noticeNumber}|${bill.issueDate}|${bill.dueDate}|${bill.period}|${bill.totalPaid}|${bill.year}`;
}

export function needsTariBillRepair(bill: TariBillRecord): boolean {
  if (!bill.noticeNumber?.trim() || !isValidBillIdentifierToken(bill.noticeNumber)) return true;
  if (isUnhashedSyntheticBillId(bill.noticeNumber)) return true;
  if (bill.totalPaid <= 0 || bill.totalPaid < 15) return true;
  if (bill.dueDate === '—' || bill.issueDate === '—') return true;
  if (isGenericOrFallbackBillPeriod(bill.period)) return true;
  if (/avviso\s+di\s+pagamento/i.test(bill.period)) return true;
  if (/^(?:avviso\s+)?tari(?:\s+\d{4})?\s*$/i.test(bill.period)) return true;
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
        updated.noticeNumber.length >= 1 &&
        updated.noticeNumber.length <= 50 &&
        updated.issueDate.length >= 1 &&
        updated.issueDate.length <= 20 &&
        updated.dueDate.length >= 1 &&
        updated.dueDate.length <= 20 &&
        updated.period.length >= 1 &&
        updated.period.length <= 80 &&
        updated.supplier.length >= 1 &&
        updated.supplier.length <= 80 &&
        updated.year >= 2020 &&
        updated.year <= 2100 &&
        updated.totalPaid >= 0 &&
        updated.totalPaid <= 50000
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
