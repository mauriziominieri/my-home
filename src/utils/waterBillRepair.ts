import { WaterBillRecord } from '../types/home';
import { analyzeWaterBillPdfText, extractPdfTextFromBytes } from './billImporter';
import { isGenericOrFallbackBillPeriod } from './billNaming';
import { getVaultFile, getWaterBillFileKey } from './documentVault';

const CHECKED_CACHE_PREFIX = 'myhome_water_pdf_checked_v1_';
const CHECK_PARSER_VERSION = 'v2';

function buildBillCheckSignature(bill: WaterBillRecord): string {
  return `${CHECK_PARSER_VERSION}|${bill.invoiceNumber}|${bill.issueDate}|${bill.period}|${bill.year}`;
}

export function needsWaterBillPeriodRepair(bill: WaterBillRecord): boolean {
  if (isGenericOrFallbackBillPeriod(bill.period)) return true;
  if (bill.issueDate === '24/11/2026' && !bill.period.includes('–') && !bill.period.includes('-')) {
    return true;
  }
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
