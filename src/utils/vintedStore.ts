import {
  HomeArticleRecord,
  VintedItemCategory,
  VintedSaleRecord,
  VintedSaleStatus,
} from '../types/home';

export const SYSTEM_ROOM_VINTED = '__vinted__';

export const VINTED_CATEGORIES: VintedItemCategory[] = [
  'Abbigliamento',
  'Scarpe',
  'Accessori',
  'Elettronica',
  'Casa & Arredo',
  'Libri & Giochi',
  'Altro',
];

export const VINTED_STATUS_META: Record<
  VintedSaleStatus,
  { label: string; badgeClass: string }
> = {
  venduto: {
    label: 'Venduto (da spedire)',
    badgeClass:
      'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/30',
  },
  spedito: {
    label: 'Spedito (in transito)',
    badgeClass:
      'bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-500/30',
  },
  completato: {
    label: 'Completato (saldo incassato)',
    badgeClass:
      'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30',
  },
};

function sanitizeMoney(val: unknown): number | undefined {
  if (typeof val !== 'number' || !Number.isFinite(val)) return undefined;
  return Math.round(val * 100) / 100;
}

export function articleToVintedSale(article: HomeArticleRecord): VintedSaleRecord {
  if (article.manualExtractText) {
    try {
      const parsed = JSON.parse(article.manualExtractText) as Partial<VintedSaleRecord>;
      const salePriceEur = sanitizeMoney(parsed.salePriceEur) ?? article.purchasePriceEur ?? 0;
      const originalCostEur = sanitizeMoney(parsed.originalCostEur);
      const extraCostsEur = sanitizeMoney(parsed.extraCostsEur);
      const computedNet =
        Math.round(
          (salePriceEur - (originalCostEur || 0) - (extraCostsEur || 0)) * 100
        ) / 100;
      const netProfitEur = sanitizeMoney(parsed.netProfitEur) ?? computedNet;
      return {
        id: article.id,
        title: parsed.title || article.name,
        category: (parsed.category as VintedItemCategory) || 'Abbigliamento',
        brand: parsed.brand || (article.brand !== 'Vinted' ? article.brand : undefined),
        size: parsed.size || (article.model !== '-' ? article.model : undefined),
        saleDate: parsed.saleDate || article.purchaseDate || '',
        salePriceEur,
        originalCostEur,
        extraCostsEur,
        netProfitEur,
        status: (parsed.status as VintedSaleStatus) || 'completato',
        buyerName: parsed.buyerName || article.serialNumber || undefined,
        notes: parsed.notes || article.notes || undefined,
      };
    } catch {
      // fall through
    }
  }

  const salePriceEur = article.purchasePriceEur ?? 0;
  return {
    id: article.id,
    title: article.name,
    category: 'Abbigliamento',
    brand: article.brand !== 'Vinted' ? article.brand : undefined,
    size: article.model !== '-' ? article.model : undefined,
    saleDate: article.purchaseDate || '',
    salePriceEur,
    netProfitEur: salePriceEur,
    status: 'completato',
    buyerName: article.serialNumber || undefined,
    notes: article.notes || undefined,
  };
}

export function vintedSaleToArticlePayload(
  sale: Omit<VintedSaleRecord, 'id'>
): Omit<HomeArticleRecord, 'id'> {
  const salePrice = Math.max(0, sanitizeMoney(sale.salePriceEur) ?? 0);
  const origCost = sanitizeMoney(sale.originalCostEur);
  const extraCost = sanitizeMoney(sale.extraCostsEur);
  const netProfit =
    sanitizeMoney(sale.netProfitEur) ??
    Math.round((salePrice - (origCost || 0) - (extraCost || 0)) * 100) / 100;

  const cleanPayload: Omit<VintedSaleRecord, 'id'> = {
    title: sale.title.trim().slice(0, 140),
    category: sale.category || 'Abbigliamento',
    brand: sale.brand?.trim().slice(0, 60) || undefined,
    size: sale.size?.trim().slice(0, 30) || undefined,
    saleDate: sale.saleDate.trim().slice(0, 20),
    salePriceEur: salePrice,
    originalCostEur: origCost,
    extraCostsEur: extraCost,
    netProfitEur: netProfit,
    status: sale.status || 'completato',
    buyerName: sale.buyerName?.trim().slice(0, 60) || undefined,
    notes: sale.notes?.trim().slice(0, 240) || undefined,
  };

  return {
    name: cleanPayload.title.slice(0, 80) || 'Articolo Vinted',
    brand: (cleanPayload.brand || cleanPayload.category).slice(0, 60),
    model: (cleanPayload.size || cleanPayload.category).slice(0, 80),
    category: 'altro',
    room: SYSTEM_ROOM_VINTED,
    familyWarranty: cleanPayload.status === 'completato',
    purchaseDate: cleanPayload.saleDate || undefined,
    purchasePriceEur: salePrice,
    serialNumber: cleanPayload.buyerName?.slice(0, 80) || undefined,
    specs: `CAT:${cleanPayload.category}|ST:${cleanPayload.status}|NET:${netProfit.toFixed(2)}`.slice(
      0,
      240
    ),
    notes: cleanPayload.notes,
    manualExtractText: JSON.stringify(cleanPayload).slice(0, 12_000),
  };
}

export function vintedSaleDedupeKey(
  sale: Pick<VintedSaleRecord, 'title' | 'saleDate' | 'salePriceEur' | 'buyerName'>
): string {
  const normTitle = sale.title
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .slice(0, 72);
  const normDate = (sale.saleDate || '').trim();
  const priceCents = Math.round((Number(sale.salePriceEur) || 0) * 100);
  const normBuyer = (sale.buyerName || '').trim().toLowerCase();
  return `${normTitle}|${normDate}|${priceCents}|${normBuyer}`;
}

export function inferVintedCategory(title: string): VintedItemCategory {
  const t = title.trim().toLowerCase();
  if (
    /\b(edises|solokon|processi vitali|libro|libri|one piece|zoro|luffy|sanji|kinder|funko|carte)\b/.test(
      t
    )
  ) {
    return 'Libri & Giochi';
  }
  if (
    /\b(anelli|anello|collana|bracciale|orecchini|borsa|zaino|cintura|occhiali|portafoglio|orologio da polso)\b/.test(
      t
    )
  ) {
    return 'Accessori';
  }
  if (
    /\b(scarpe|sneakers|stivali|sandali|ciabatte|tacchi)\b/.test(t)
  ) {
    return 'Scarpe';
  }
  if (
    /\b(giacca|maglia|maglione|pantalone|pantaloni|jeans|vestito|cappotto|felpa|t-shirt|camicia|gonna)\b/.test(
      t
    )
  ) {
    return 'Abbigliamento';
  }
  if (
    /\b(cuffie|caricatore|smartphone|iphone|tablet|ipad|alexa|echo|monitor|tastiera|mouse|playstation|nintendo)\b/.test(
      t
    )
  ) {
    return 'Elettronica';
  }
  if (
    /\b(?:ciotol[ae]|portagio\w*|stamp[ae]|tel[ae]|vas[oi]|vasett[oi]|alzatin[ae]|taglier[ei]|vasso[io]+|zerbin[oi]|orologi[oi]?|lantern[ae]|piumin[oi]|feder[ae]|statuett[ae]|cestin[oi]|contenitor[ei]|cornic[ei]|targhett[ae]|ganc[io]|dosator[ei]|colapiatt[oi]|grattugi[ae]|spremiagrumi|annaffiatoio|barattol[oi]|tappet[oi]|bricchett[oi]|bicchier[ei]|portacandel[ae]|porta\s*rotol[oi]|set\s+da\s+bagno|ornament[oi]|cactus|quadr[oi]|portatovagliol[oi]|organizer|lumett[oi]|secchiell[oi]|scatola\s+di\s+organizzazione)\b/.test(
      t
    )
  ) {
    return 'Casa & Arredo';
  }
  return 'Altro';
}

export function inferVintedBrand(title: string): string | undefined {
  const t = title.toLowerCase();
  if (/\bikea\b/.test(t)) return 'IKEA';
  if (/maisons?\s+du\s+monde/.test(t)) return 'Maisons du Monde';
  if (/\bedises\b/.test(t)) return 'Edises';
  if (/\bkinder\b/.test(t)) return 'Kinder';
  if (/villero[yl]\s*&\s*boch/.test(t)) return 'Villeroy & Boch';
  if (/le\s+creuset/.test(t)) return 'Le Creuset';
  if (/gennaro\s+regina/.test(t)) return 'Gennaro Regina';
  return undefined;
}

export function inferVintedSize(title: string): string | undefined {
  const dim = title.match(/\b(\d{2,3}\s*x\s*\d{2,3}(?:\s*cm)?)\b/i);
  return dim ? dim[1].replace(/\s+/g, '') : undefined;
}

function parseCsvRows(csvText: string): string[][] {
  const clean = csvText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (clean[i + 1] === '\n') i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

export function parseVintedEuro(raw: string | undefined): number | undefined {
  if (!raw) return undefined;
  let cleaned = raw
    .replace(/[€\s]/g, '')
    .replace(/\u00A0/g, '')
    .trim();
  if (!cleaned || cleaned === '?' || cleaned === '-') return undefined;
  // Support European decimal comma or English dot (with optional thousands separator)
  if (/^-?\d{1,3}(\.\d{3})+,\d{1,2}$/.test(cleaned)) {
    cleaned = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (/^-?\d{1,3}(,\d{3})+\.\d{1,2}$/.test(cleaned)) {
    cleaned = cleaned.replace(/,/g, '');
  } else {
    cleaned = cleaned.replace(',', '.');
  }
  const n = Number(cleaned);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : undefined;
}

export interface VintedCsvParseResult {
  sales: Omit<VintedSaleRecord, 'id'>[];
  soldCount: number;
  inProgressCount: number;
  unsoldSkippedCount: number;
  totalRevenueEur: number;
  totalNetEur: number;
}

export function parseVintedSalesCsv(csvText: string): VintedCsvParseResult {
  const rows = parseCsvRows(csvText);
  if (rows.length < 2) {
    return {
      sales: [],
      soldCount: 0,
      inProgressCount: 0,
      unsoldSkippedCount: 0,
      totalRevenueEur: 0,
      totalNetEur: 0,
    };
  }

  const headerIdx = rows.findIndex((r) =>
    r.some((cell) => cell.trim().toUpperCase() === 'PRODOTTO')
  );
  if (headerIdx < 0) {
    return {
      sales: [],
      soldCount: 0,
      inProgressCount: 0,
      unsoldSkippedCount: 0,
      totalRevenueEur: 0,
      totalNetEur: 0,
    };
  }

  const headers = rows[headerIdx].map((h) => h.trim().toUpperCase());
  const col = (name: string, fallback: number): number => {
    const idx = headers.indexOf(name);
    return idx >= 0 ? idx : fallback;
  };

  const iTitle = col('PRODOTTO', 0);
  const iDate = col('DATA', 1);
  const iBuyer = col('ACQUIRENTE', 2);
  const iOrigin = col('ORIGINE', 3);
  const iStatus = col('STATO', 4);
  const iCost = col('COSTO', 5);
  const iSale = col('VENDITA', 6);
  const iProfit = col('PROFITTO', 7);
  const iRecovery = col('RECUPERO', 8);
  const iNote = headers.indexOf('NOTE') >= 0 ? headers.indexOf('NOTE') : 10;
  const iExtraNote = col('PROFITTO + RECUPERO', 9);

  const sales: Omit<VintedSaleRecord, 'id'>[] = [];
  let soldCount = 0;
  let inProgressCount = 0;
  let unsoldSkippedCount = 0;
  let totalRevenueEur = 0;
  let totalNetEur = 0;

  for (let r = headerIdx + 1; r < rows.length; r += 1) {
    const row = rows[r];
    const rawTitle = (row[iTitle] || '').trim();
    if (!rawTitle || rawTitle.toUpperCase() === 'TOTALE') continue;

    const rawStatus = (row[iStatus] || '').trim().toUpperCase();
    let mappedStatus: VintedSaleStatus | null = null;
    if (rawStatus === 'VENDUTO' || rawStatus === 'COMPLETATO') {
      mappedStatus = 'completato';
      soldCount += 1;
    } else if (rawStatus === 'IN CORSO' || rawStatus === 'SPEDITO') {
      mappedStatus = 'spedito';
      inProgressCount += 1;
    } else if (rawStatus === 'DA SPEDIRE') {
      mappedStatus = 'venduto';
      inProgressCount += 1;
    } else {
      unsoldSkippedCount += 1;
      continue;
    }

    const salePriceEur = Math.max(0, parseVintedEuro(row[iSale]) ?? 0);
    const rawCostCell = (row[iCost] || '').trim();
    const originalCostEur = parseVintedEuro(rawCostCell);
    const profitEur = parseVintedEuro(row[iProfit]);
    const recoveryEur = parseVintedEuro(row[iRecovery]);

    const netProfitEur =
      profitEur !== undefined
        ? profitEur
        : recoveryEur !== undefined
          ? recoveryEur
          : Math.round((salePriceEur - (originalCostEur ?? 0)) * 100) / 100;

    const noteParts: string[] = [];
    const origin = (row[iOrigin] || '').trim();
    if (origin) noteParts.push(`Origine: ${origin}`);
    if (recoveryEur !== undefined && profitEur === undefined) {
      noteParts.push(`Recupero: ${recoveryEur.toFixed(2).replace('.', ',')} €`);
    }
    if (rawCostCell === '?') {
      noteParts.push('Costo acquisto non noto');
    }
    const extra1 = (row[iExtraNote] || '').trim();
    if (extra1 && parseVintedEuro(extra1) === undefined) {
      noteParts.push(extra1);
    }
    const extra2 = iNote >= 0 && iNote < row.length ? (row[iNote] || '').trim() : '';
    if (extra2 && extra2 !== extra1) {
      noteParts.push(extra2);
    }

    const saleDate = (row[iDate] || '').trim() || new Date().toLocaleDateString('it-IT');
    const buyerName = (row[iBuyer] || '').trim() || undefined;

    totalRevenueEur += salePriceEur;
    totalNetEur += netProfitEur;

    sales.push({
      title: rawTitle.slice(0, 140),
      category: inferVintedCategory(rawTitle),
      brand: inferVintedBrand(rawTitle),
      size: inferVintedSize(rawTitle),
      saleDate,
      salePriceEur,
      originalCostEur,
      netProfitEur,
      status: mappedStatus,
      buyerName,
      notes: noteParts.length > 0 ? noteParts.join(' · ').slice(0, 240) : undefined,
    });
  }

  return {
    sales,
    soldCount,
    inProgressCount,
    unsoldSkippedCount,
    totalRevenueEur: Math.round(totalRevenueEur * 100) / 100,
    totalNetEur: Math.round(totalNetEur * 100) / 100,
  };
}
