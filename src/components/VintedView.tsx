import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Euro,
  FileSpreadsheet,
  Loader2,
  PackageCheck,
  Pencil,
  Plus,
  Search,
  Tag,
  Trash2,
  TrendingUp,
  Upload,
  X,
} from 'lucide-react';
import {
  VintedItemCategory,
  VintedSaleRecord,
  VintedSaleStatus,
} from '../types/home';
import {
  parseVintedSalesCsv,
  VINTED_CATEGORIES,
  VINTED_STATUS_META,
  VintedCsvParseResult,
  vintedSaleDedupeKey,
} from '../utils/vintedStore';
import {
  getAppSettings,
  subscribeAppSettings,
  updateAppSettings,
} from '../utils/appSettings';
import { AccessUnlockBanner } from './AccessUnlockBanner';
import { SplitSortControl, SplitSortDirection, SplitSortOption } from './SplitSortControl';
import { SwipeableSheet } from './SwipeableSheet';
import { VintedMobileView } from './VintedMobileView';

interface VintedViewProps {
  sales: VintedSaleRecord[];
  readOnly?: boolean;
  onSignIn?: () => void;
  onAddSale: (sale: Omit<VintedSaleRecord, 'id'>) => Promise<void>;
  onBatchAddSales?: (sales: Omit<VintedSaleRecord, 'id'>[]) => Promise<number>;
  onUpdateSale: (id: string, sale: Omit<VintedSaleRecord, 'id'>) => Promise<void>;
  onDeleteSale: (id: string) => Promise<void>;
}

type SortField = 'date' | 'profit' | 'price';

const VINTED_SORT_OPTIONS: readonly SplitSortOption<SortField>[] = [
  {
    key: 'date',
    label: 'Data vendita',
    shortLabel: 'Data',
    defaultDir: 'desc',
    ascLabel: 'Meno recenti prima',
    descLabel: 'Più recenti prima',
  },
  {
    key: 'profit',
    label: 'Profitto netto',
    shortLabel: 'Profitto',
    defaultDir: 'desc',
    ascLabel: 'Profitto più basso',
    descLabel: 'Profitto più alto',
  },
  {
    key: 'price',
    label: 'Prezzo vendita',
    shortLabel: 'Prezzo',
    defaultDir: 'desc',
    ascLabel: 'Prezzo più basso',
    descLabel: 'Prezzo più alto',
  },
];

const STATUS_SHORT_LABELS: Record<VintedSaleStatus, string> = {
  venduto: 'Da spedire',
  spedito: 'In transito',
  completato: 'Completato',
};

const STATUS_TEXT_TONES: Record<VintedSaleStatus, string> = {
  venduto: 'text-amber-700 dark:text-amber-300',
  spedito: 'text-sky-700 dark:text-sky-300',
  completato: 'text-emerald-700 dark:text-emerald-300',
};

function parseItDateTs(raw: string): number {
  const m = raw.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return 0;
  return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])).getTime();
}

function getSaleYear(raw: string): string {
  const m = raw.trim().match(/(\d{4})$/);
  return m ? m[1] : 'Altro';
}

function formatEur(val: number): string {
  return `${val.toFixed(2).replace('.', ',')} €`;
}

export function VintedView({
  sales,
  readOnly = false,
  onSignIn,
  onAddSale,
  onBatchAddSales,
  onUpdateSale,
  onDeleteSale,
}: VintedViewProps) {
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState<'all' | VintedItemCategory>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | VintedSaleStatus>('all');
  const [filterYear, setFilterYear] = useState<string>('all');
  const [sortField, setSortField] = useState<SortField>(
    () => getAppSettings().vintedSortField
  );
  const [sortDirection, setSortDirection] = useState<SplitSortDirection>(
    () => getAppSettings().vintedSortDir
  );
  const sortFieldRef = useRef(sortField);
  sortFieldRef.current = sortField;
  const sortDirectionRef = useRef(sortDirection);
  sortDirectionRef.current = sortDirection;

  useEffect(() => {
    return subscribeAppSettings((next) => {
      if (next.vintedSortField !== sortFieldRef.current) {
        setSortField(next.vintedSortField);
      }
      if (next.vintedSortDir !== sortDirectionRef.current) {
        setSortDirection(next.vintedSortDir);
      }
    });
  }, []);

  const handleChangeSortKey = (key: SortField, defaultDir: SplitSortDirection) => {
    setSortField(key);
    setSortDirection(defaultDir);
    updateAppSettings({ vintedSortField: key, vintedSortDir: defaultDir });
  };

  const handleToggleSortDirection = () => {
    setSortDirection((prev) => {
      const nextDir = prev === 'asc' ? 'desc' : 'asc';
      updateAppSettings({ vintedSortDir: nextDir });
      return nextDir;
    });
  };

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [advancingId, setAdvancingId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<VintedSaleRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [showCsvImport, setShowCsvImport] = useState(false);
  const [csvFileName, setCsvFileName] = useState('');
  const [csvParsed, setCsvParsed] = useState<VintedCsvParseResult | null>(null);
  const [csvError, setCsvError] = useState<string | null>(null);
  const [csvImporting, setCsvImporting] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);

  // Form states
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<VintedItemCategory>('Abbigliamento');
  const [brand, setBrand] = useState('');
  const [size, setSize] = useState('');
  const [saleDate, setSaleDate] = useState(new Date().toLocaleDateString('it-IT'));
  const [salePrice, setSalePrice] = useState('');
  const [originalCost, setOriginalCost] = useState('');
  const [extraCosts, setExtraCosts] = useState('');
  const [manualProfitOverride, setManualProfitOverride] = useState(false);
  const [manualProfit, setManualProfit] = useState('');
  const [status, setStatus] = useState<VintedSaleStatus>('completato');
  const [buyerName, setBuyerName] = useState('');
  const [notes, setNotes] = useState('');

  const years = useMemo(() => {
    const set = new Set<string>();
    for (const s of sales) {
      const y = getSaleYear(s.saleDate);
      if (y !== 'Altro') set.add(y);
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [sales]);

  const statusCounts = useMemo(() => {
    const counts: Record<VintedSaleStatus, number> = {
      venduto: 0,
      spedito: 0,
      completato: 0,
    };
    for (const s of sales) {
      if (counts[s.status] !== undefined) counts[s.status] += 1;
    }
    return counts;
  }, [sales]);

  const hasActiveFilters =
    search.trim().length > 0 ||
    filterCat !== 'all' ||
    filterStatus !== 'all' ||
    filterYear !== 'all';

  function resetFilters() {
    setSearch('');
    setFilterCat('all');
    setFilterStatus('all');
    setFilterYear('all');
  }

  const filteredSales = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sales
      .filter((s) => {
        if (filterCat !== 'all' && s.category !== filterCat) return false;
        if (filterStatus !== 'all' && s.status !== filterStatus) return false;
        if (filterYear !== 'all' && getSaleYear(s.saleDate) !== filterYear) return false;
        if (q) {
          const hay =
            `${s.title} ${s.category} ${s.brand || ''} ${s.size || ''} ${s.buyerName || ''} ${s.notes || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const dir = sortDirection === 'asc' ? 1 : -1;
        if (sortField === 'profit') return (a.netProfitEur - b.netProfitEur) * dir;
        if (sortField === 'price') return (a.salePriceEur - b.salePriceEur) * dir;
        return (parseItDateTs(a.saleDate) - parseItDateTs(b.saleDate)) * dir;
      });
  }, [sales, search, filterCat, filterStatus, filterYear, sortField, sortDirection]);

  const stats = useMemo(() => {
    let grossRevenue = 0;
    let totalProfit = 0;
    let pendingBalance = 0;
    let bestSale: VintedSaleRecord | null = null;
    const byCategory = new Map<string, { count: number; profit: number }>();

    for (const s of filteredSales) {
      grossRevenue += s.salePriceEur;
      totalProfit += s.netProfitEur;
      if (s.status !== 'completato') {
        pendingBalance += s.salePriceEur;
      }
      if (!bestSale || s.netProfitEur > bestSale.netProfitEur) {
        bestSale = s;
      }
      const prev = byCategory.get(s.category) || { count: 0, profit: 0 };
      byCategory.set(s.category, {
        count: prev.count + 1,
        profit: prev.profit + s.netProfitEur,
      });
    }

    const avgProfit = filteredSales.length > 0 ? totalProfit / filteredSales.length : 0;
    const categoryBreakdown = Array.from(byCategory.entries())
      .map(([cat, v]) => ({ cat, ...v }))
      .sort((a, b) => b.profit - a.profit);

    return {
      count: filteredSales.length,
      grossRevenue,
      totalProfit,
      pendingBalance,
      avgProfit,
      bestSale,
      categoryBreakdown,
    };
  }, [filteredSales]);

  const computedPreviewProfit = useMemo(() => {
    const p = Number(salePrice.replace(',', '.')) || 0;
    const c = Number(originalCost.replace(',', '.')) || 0;
    const e = Number(extraCosts.replace(',', '.')) || 0;
    return Math.round((p - c - e) * 100) / 100;
  }, [salePrice, originalCost, extraCosts]);

  function openNewForm() {
    setEditingId(null);
    setTitle('');
    setCategory('Abbigliamento');
    setBrand('');
    setSize('');
    setSaleDate(new Date().toLocaleDateString('it-IT'));
    setSalePrice('');
    setOriginalCost('');
    setExtraCosts('');
    setManualProfitOverride(false);
    setManualProfit('');
    setStatus('completato');
    setBuyerName('');
    setNotes('');
    setShowForm(true);
  }

  function openEditForm(item: VintedSaleRecord) {
    setEditingId(item.id);
    setTitle(item.title);
    setCategory(item.category);
    setBrand(item.brand || '');
    setSize(item.size || '');
    setSaleDate(item.saleDate);
    setSalePrice(String(item.salePriceEur));
    setOriginalCost(item.originalCostEur !== undefined ? String(item.originalCostEur) : '');
    setExtraCosts(item.extraCostsEur !== undefined ? String(item.extraCostsEur) : '');
    const autoNet =
      Math.round(
        (item.salePriceEur - (item.originalCostEur || 0) - (item.extraCostsEur || 0)) * 100
      ) / 100;
    const isCustom = Math.abs(autoNet - item.netProfitEur) > 0.01;
    setManualProfitOverride(isCustom);
    setManualProfit(isCustom ? String(item.netProfitEur) : '');
    setStatus(item.status);
    setBuyerName(item.buyerName || '');
    setNotes(item.notes || '');
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
  }

  function parseMoney(raw: string): number | undefined {
    const clean = raw.trim().replace(',', '.');
    if (!clean) return undefined;
    const n = Number(clean);
    return Number.isFinite(n) ? Math.round(n * 100) / 100 : undefined;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || readOnly) return;
    const salePriceNum = Math.max(0, parseMoney(salePrice) ?? 0);
    const origNum = parseMoney(originalCost);
    const extraNum = parseMoney(extraCosts);
    const autoNet =
      Math.round((salePriceNum - (origNum || 0) - (extraNum || 0)) * 100) / 100;
    const netNum = manualProfitOverride
      ? (parseMoney(manualProfit) ?? autoNet)
      : autoNet;

    const payload: Omit<VintedSaleRecord, 'id'> = {
      title: title.trim(),
      category,
      brand: brand.trim() || undefined,
      size: size.trim() || undefined,
      saleDate: saleDate.trim() || new Date().toLocaleDateString('it-IT'),
      salePriceEur: salePriceNum,
      originalCostEur: origNum,
      extraCostsEur: extraNum,
      netProfitEur: netNum,
      status,
      buyerName: buyerName.trim() || undefined,
      notes: notes.trim() || undefined,
    };

    setSaving(true);
    try {
      if (editingId) {
        await onUpdateSale(editingId, payload);
      } else {
        await onAddSale(payload);
      }
      closeForm();
    } finally {
      setSaving(false);
    }
  }

  async function handleAdvanceStatus(sale: VintedSaleRecord) {
    if (readOnly || advancingId === sale.id) return;
    const nextStatus: VintedSaleStatus =
      sale.status === 'venduto' ? 'spedito' : 'completato';
    setAdvancingId(sale.id);
    try {
      await onUpdateSale(sale.id, {
        title: sale.title,
        category: sale.category,
        brand: sale.brand,
        size: sale.size,
        saleDate: sale.saleDate,
        salePriceEur: sale.salePriceEur,
        originalCostEur: sale.originalCostEur,
        extraCostsEur: sale.extraCostsEur,
        netProfitEur: sale.netProfitEur,
        status: nextStatus,
        buyerName: sale.buyerName,
        notes: sale.notes,
      });
    } finally {
      setAdvancingId(null);
    }
  }

  async function confirmDelete() {
    if (!pendingDelete || readOnly) return;
    setDeleting(true);
    try {
      await onDeleteSale(pendingDelete.id);
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  const csvPreviewSummary = useMemo(() => {
    if (!csvParsed) return null;
    const existingKeys = new Set(sales.map((s) => vintedSaleDedupeKey(s)));
    const uniqueToAdd: Omit<VintedSaleRecord, 'id'>[] = [];
    let duplicateCount = 0;
    for (const item of csvParsed.sales) {
      const key = vintedSaleDedupeKey(item);
      if (existingKeys.has(key)) {
        duplicateCount += 1;
        continue;
      }
      existingKeys.add(key);
      uniqueToAdd.push(item);
    }
    return {
      ...csvParsed,
      uniqueToAdd,
      duplicateCount,
    };
  }, [csvParsed, sales]);

  function openCsvImportModal() {
    setCsvFileName('');
    setCsvParsed(null);
    setCsvError(null);
    setShowCsvImport(true);
  }

  function closeCsvImportModal() {
    if (csvImporting) return;
    setShowCsvImport(false);
  }

  async function handleCsvFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvFileName(file.name);
    setCsvError(null);
    try {
      const text = await file.text();
      const parsed = parseVintedSalesCsv(text);
      if (parsed.sales.length === 0) {
        setCsvParsed(null);
        setCsvError(
          'Nessun articolo venduto o in corso trovato nel CSV. Verifica le colonne PRODOTTO e STATO.'
        );
        return;
      }
      setCsvParsed(parsed);
    } catch {
      setCsvParsed(null);
      setCsvError('Impossibile leggere il file CSV selezionato.');
    }
  }

  async function handleConfirmCsvImport() {
    if (!onBatchAddSales || !csvPreviewSummary || csvPreviewSummary.uniqueToAdd.length === 0) return;
    setCsvImporting(true);
    setCsvError(null);
    try {
      const added = await onBatchAddSales(csvPreviewSummary.uniqueToAdd);
      setShowCsvImport(false);
      setImportNotice(
        `Importazione completata: ${added} ${added === 1 ? 'articolo aggiunto' : 'articoli aggiunti'} nello storico Vinted.`
      );
    } catch {
      setCsvError('Errore durante il salvataggio delle vendite importate.');
    } finally {
      setCsvImporting(false);
    }
  }

  return (
    <>
      <VintedMobileView
        sales={sales}
        filteredSales={filteredSales}
        stats={stats}
        years={years}
        statusCounts={statusCounts}
        search={search}
        onChangeSearch={setSearch}
        filterStatus={filterStatus}
        onChangeFilterStatus={setFilterStatus}
        filterCat={filterCat}
        onChangeFilterCat={setFilterCat}
        filterYear={filterYear}
        onChangeFilterYear={setFilterYear}
        sortField={sortField}
        sortDirection={sortDirection}
        sortOptions={VINTED_SORT_OPTIONS}
        onChangeSortKey={handleChangeSortKey}
        onToggleSortDirection={handleToggleSortDirection}
        hasActiveFilters={hasActiveFilters}
        onResetFilters={resetFilters}
        readOnly={readOnly}
        onSignIn={onSignIn}
        importNotice={importNotice}
        onDismissImportNotice={() => setImportNotice(null)}
        advancingId={advancingId}
        onAdvanceStatus={handleAdvanceStatus}
        onOpenNewForm={openNewForm}
        onOpenEditForm={openEditForm}
        onRequestDelete={setPendingDelete}
        onOpenCsvImport={openCsvImportModal}
        canCsvImport={Boolean(onBatchAddSales)}
      />

      <div className="hidden md:block space-y-5 pb-4">
        {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 tracking-tight">
            <Tag className="w-5 h-5 text-teal-600 dark:text-teal-400 shrink-0" />
            <span>Vinted — Vendite &amp; Profitto</span>
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
            Articoli venduti, spedizioni, costi extra e guadagno netto sempre aggiornati.
          </p>
        </div>

        {!readOnly && (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
            {onBatchAddSales && (
              <button
                type="button"
                onClick={openCsvImportModal}
                className="w-full sm:w-auto min-h-[44px] md:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl transition-colors shrink-0 whitespace-nowrap"
              >
                <FileSpreadsheet className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                <span>Importa CSV</span>
              </button>
            )}
            <button
              type="button"
              onClick={openNewForm}
              className="w-full sm:w-auto min-h-[44px] md:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white dark:text-slate-950 bg-teal-600 hover:bg-teal-700 dark:bg-teal-400 dark:hover:bg-teal-300 rounded-xl transition-colors shrink-0 whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Aggiungi vendita Vinted</span>
            </button>
          </div>
        )}
      </div>

      {importNotice && (
        <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-500/35 text-xs text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="truncate">{importNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setImportNotice(null)}
            className="p-1 text-emerald-700 dark:text-emerald-300 hover:opacity-80 shrink-0"
            aria-label="Chiudi avviso"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <AccessUnlockBanner
        isSignedIn={!readOnly}
        onSignIn={onSignIn}
        pageName="Vendite Vinted"
        unlockedFeatures={[
          'Registra articoli venduti con prezzo di vendita, costi e profitto netto automatico',
          'Tieni traccia di stato spedizione, saldo in arrivo e statistiche per categoria',
        ]}
      />

      <section className="space-y-2">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Riepilogo Vendite
          </h2>
        </div>

              {/* KPI Summary (2x2 on mobile, 4 cols on desktop) */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
                <div className="bg-emerald-50/80 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-500/35 rounded-2xl p-3.5 sm:p-4">
                  <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                    <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                    <span>Profitto Netto</span>
                  </div>
                  <div
                    className={`text-lg sm:text-xl font-black font-mono tabular-nums mt-1 ${
                      stats.totalProfit >= 0
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {formatEur(stats.totalProfit)}
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 tabular-nums truncate">
                    Media {formatEur(stats.avgProfit)} / art.
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <Euro className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                    <span>Incasso Vendite</span>
                  </div>
                  <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                    {formatEur(stats.grossRevenue)}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums truncate">
                    {stats.pendingBalance > 0
                      ? `In attesa: ${formatEur(stats.pendingBalance)}`
                      : 'Tutto incassato'}
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <PackageCheck className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                    <span>Articoli Venduti</span>
                  </div>
                  <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                    {stats.count}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums truncate">
                    {statusCounts.completato} completati
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Vendita migliore
                  </div>
                  <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1 truncate">
                    {stats.bestSale ? formatEur(stats.bestSale.netProfitEur) : '—'}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                    {stats.bestSale ? stats.bestSale.title : 'Nessuna vendita'}
                  </div>
                </div>
              </div>
      </section>

      {stats.categoryBreakdown.length > 0 && (
        <section className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Profitto per categoria
          </div>
              <div className="flex sm:flex-wrap items-center gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden -mx-0.5 px-0.5 pb-0.5">
                {stats.categoryBreakdown.map((c) => {
                  const isActive = filterCat === c.cat;
                  return (
                    <button
                      key={c.cat}
                      type="button"
                      onClick={() =>
                        setFilterCat((prev) =>
                          prev === c.cat ? 'all' : (c.cat as VintedItemCategory)
                        )
                      }
                      className={`min-h-[40px] sm:min-h-0 px-3 py-1.5 rounded-xl border text-xs tabular-nums whitespace-nowrap shrink-0 transition-colors ${
                        isActive
                          ? 'bg-teal-600 text-white border-teal-600 dark:bg-teal-400 dark:text-slate-950 dark:border-teal-400 font-semibold'
                          : 'bg-slate-50 dark:bg-slate-950/70 border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <span>{c.cat}</span>{' '}
                      <span className={isActive ? 'opacity-80' : 'text-slate-500 dark:text-slate-400'}>
                        ({c.count})
                      </span>{' '}
                      <strong
                        className={`font-mono ${
                          isActive ? '' : 'text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {formatEur(c.profit)}
                      </strong>
                    </button>
                  );
                })}
              </div>
        </section>
      )}

      <section className="space-y-4 sm:space-y-5">
        {/* Search & Filters */}
              <div className="space-y-2.5">
        {/* Search Input with Clear Button */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Cerca articolo, brand, acquirente..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-11 sm:h-9 pl-10 pr-10 text-base sm:text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl sm:rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-teal-500"
          />
          {search && (
            <button
              type="button"
              aria-label="Svuota ricerca"
              onClick={() => setSearch('')}
              className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-xl"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Thumb-Swipeable Status Filter Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden -mx-1 px-1 py-0.5">
          <button
            type="button"
            onClick={() => setFilterStatus('all')}
            className={`min-h-[40px] md:min-h-[34px] px-3 py-1.5 text-xs font-semibold rounded-xl whitespace-nowrap shrink-0 transition-colors tabular-nums ${
              filterStatus === 'all'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
            }`}
          >
            Tutti ({sales.length})
          </button>
          {(Object.keys(VINTED_STATUS_META) as VintedSaleStatus[]).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilterStatus(st)}
              className={`min-h-[40px] md:min-h-[34px] px-3 py-1.5 text-xs font-semibold rounded-xl whitespace-nowrap shrink-0 transition-colors tabular-nums ${
                filterStatus === st
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
              }`}
            >
              {STATUS_SHORT_LABELS[st]} ({statusCounts[st]})
            </button>
          ))}
        </div>

        {/* Select Controls Grid (2x2 mobile, inline flex desktop) */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
          <select
            aria-label="Filtra per categoria"
            value={filterCat}
            onChange={(e) => setFilterCat(e.target.value as typeof filterCat)}
            className="min-h-[44px] sm:min-h-[36px] px-3 py-2 sm:py-1.5 text-base sm:text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-800 dark:text-slate-200 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-teal-500"
          >
            <option value="all">Tutte le categorie</option>
            {VINTED_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          {years.length > 0 && (
            <select
              aria-label="Filtra per anno"
              value={filterYear}
              onChange={(e) => setFilterYear(e.target.value)}
              className="min-h-[44px] sm:min-h-[36px] px-3 py-2 sm:py-1.5 text-base sm:text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-800 dark:text-slate-200 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-teal-500"
            >
              <option value="all">Tutti gli anni</option>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          )}

          <SplitSortControl
            value={sortField}
            direction={sortDirection}
            options={VINTED_SORT_OPTIONS}
            onChangeKey={handleChangeSortKey}
            onToggleDirection={handleToggleSortDirection}
            ariaLabel="Ordina vendite"
            arrowClassName="text-teal-700 dark:text-teal-300"
            className={years.length === 0 ? 'col-span-1' : 'col-span-2 sm:col-span-1'}
          />

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="col-span-2 sm:col-span-1 min-h-[40px] sm:min-h-[36px] inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-semibold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-500/10 hover:bg-teal-100 dark:hover:bg-teal-500/20 border border-teal-200 dark:border-teal-500/30 rounded-xl transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              <span>Azzera filtri</span>
            </button>
          )}
        </div>
      </div>

      {/* Sold Items List */}
      <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
            Elenco Articoli Venduti ({filteredSales.length})
          </h2>
          <span className="text-xs font-mono tabular-nums text-emerald-700 dark:text-emerald-300 font-bold">
            Netto: {formatEur(stats.totalProfit)}
          </span>
        </div>

        {filteredSales.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2.5">
            <Tag className="w-7 h-7 text-slate-400 mx-auto" />
            <p className="font-semibold text-slate-700 dark:text-slate-300">
              Nessun articolo Vinted trovato.
            </p>
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className="min-h-[44px] sm:min-h-[36px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-500/15 rounded-xl"
              >
                Mostra tutte le vendite
              </button>
            ) : (
              !readOnly && (
                <div className="space-y-2.5">
                  <p>Registra il primo articolo venduto su Vinted o importa un file CSV per calcolare incassi e profitto netto.</p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {onBatchAddSales && (
                      <button
                        type="button"
                        onClick={openCsvImportModal}
                        className="min-h-[44px] sm:min-h-[36px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl"
                      >
                        <FileSpreadsheet className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                        <span>Importa CSV</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={openNewForm}
                      className="min-h-[44px] sm:min-h-[36px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white dark:text-slate-950 bg-teal-600 hover:bg-teal-700 dark:bg-teal-400 dark:hover:bg-teal-300 rounded-xl"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Aggiungi vendita Vinted</span>
                    </button>
                  </div>
                </div>
              )
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {filteredSales.map((sale) => {
              const stTone = STATUS_TEXT_TONES[sale.status] || STATUS_TEXT_TONES.completato;
              const stLabel = STATUS_SHORT_LABELS[sale.status] || 'Completato';
              const isPendingState = sale.status !== 'completato';
              return (
                <div
                  key={sale.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/75 dark:hover:bg-slate-800/25"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug">
                      {sale.title}
                    </div>

                    <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums">
                      <span className={`font-semibold ${stTone}`}>{stLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{sale.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{sale.saleDate}</span>
                      {sale.brand && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-slate-700 dark:text-slate-300">
                            {sale.brand}
                          </span>
                        </>
                      )}
                      {sale.size && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Taglia {sale.size}</span>
                        </>
                      )}
                    </div>

                    {(sale.buyerName ||
                      sale.notes ||
                      (sale.originalCostEur !== undefined && sale.originalCostEur > 0) ||
                      (sale.extraCostsEur !== undefined && sale.extraCostsEur > 0)) && (
                      <div className="text-xs text-slate-600 dark:text-slate-400 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 tabular-nums">
                        {sale.originalCostEur !== undefined && sale.originalCostEur > 0 && (
                          <span>Acquisto: {formatEur(sale.originalCostEur)}</span>
                        )}
                        {sale.extraCostsEur !== undefined && sale.extraCostsEur > 0 && (
                          <span>Spese: {formatEur(sale.extraCostsEur)}</span>
                        )}
                        {sale.buyerName && <span>Acquirente: @{sale.buyerName}</span>}
                        {sale.notes && <span className="italic">{sale.notes}</span>}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 dark:border-slate-800/70 shrink-0">
                    <div className="sm:text-right tabular-nums">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                        Vendita {formatEur(sale.salePriceEur)}
                      </div>
                      <div
                        className={`text-sm font-black font-mono ${
                          sale.netProfitEur >= 0
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {sale.netProfitEur >= 0 ? '+' : ''}
                        {formatEur(sale.netProfitEur)} netto
                      </div>
                    </div>

                    {!readOnly && (
                      <div className="flex items-center gap-1">
                        {isPendingState && (
                          <button
                            type="button"
                            disabled={advancingId === sale.id}
                            onClick={() => void handleAdvanceStatus(sale)}
                            className="min-h-[44px] sm:min-h-[32px] inline-flex items-center gap-1 px-3 sm:px-2.5 py-1.5 text-xs sm:text-[11px] font-semibold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-500/15 hover:bg-teal-100 dark:hover:bg-teal-500/25 border border-teal-200 dark:border-teal-500/35 rounded-xl sm:rounded-lg transition-colors whitespace-nowrap"
                          >
                            {advancingId === sale.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <>
                                <span>
                                  {sale.status === 'venduto' ? 'Spedito' : 'Incassato'}
                                </span>
                                <ArrowRight className="w-3 h-3" />
                              </>
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditForm(sale)}
                          className="min-w-[44px] min-h-[44px] sm:min-w-[34px] sm:min-h-[34px] inline-flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
                          aria-label={`Modifica ${sale.title}`}
                        >
                          <Pencil className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDelete(sale)}
                          className="min-w-[44px] min-h-[44px] sm:min-w-[34px] sm:min-h-[34px] inline-flex items-center justify-center text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
                          aria-label={`Elimina ${sale.title}`}
                        >
                          <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
      </section>
      </div>

      {/* Bottom Sheet / Modal: Aggiungi o Modifica Vendita */}
      {showForm && !readOnly && (
        <SwipeableSheet
          asForm
          portal
          mobileBreakpoint="sm"
          disabled={saving}
          onSubmit={handleSubmit}
          onDismiss={closeForm}
          backdropClassName="fixed inset-0 z-[85] flex items-end sm:items-center justify-center bg-stone-950/60 backdrop-blur-[2px] sm:p-4 animate-sheet-backdrop-in"
          sheetClassName="w-full sm:max-w-2xl max-h-[min(90dvh,100%)] flex flex-col bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden animate-sheet-slide-up"
          ariaLabel={editingId ? 'Modifica vendita Vinted' : 'Registra articolo venduto'}
        >
            <div className="w-10 h-1.5 bg-slate-300 dark:bg-spesa-strong rounded-full mx-auto mt-2.5 sm:hidden shrink-0" />
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-spesa-border flex items-center justify-between gap-2 shrink-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-stone-100">
                {editingId ? 'Modifica vendita Vinted' : 'Registra articolo venduto'}
              </h3>
              <button
                type="button"
                onClick={closeForm}
                className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] inline-flex items-center justify-center text-slate-500 dark:text-stone-400 hover:text-slate-900 dark:hover:text-stone-100 rounded-xl"
                aria-label="Chiudi modale vendita"
              >
                <X className="w-5 h-5 sm:w-4 sm:h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              <label className="space-y-1 sm:col-span-2 lg:col-span-2">
                <span className="text-slate-600 dark:text-stone-400 font-medium">
                  Articolo venduto *
                </span>
                <input
                  type="text"
                  required
                  maxLength={140}
                  placeholder="Es. Giacca Zara / Scarpe Nike Air..."
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl sm:rounded-lg text-slate-900 dark:text-stone-100 focus:outline-none focus:border-emerald-500"
                />
              </label>

              <label className="space-y-1">
                <span className="text-slate-600 dark:text-stone-400 font-medium">Categoria</span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as VintedItemCategory)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl sm:rounded-lg text-slate-900 dark:text-stone-100 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-emerald-500"
                >
                  {VINTED_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3 sm:contents">
                <label className="space-y-1">
                  <span className="text-slate-600 dark:text-stone-400 font-medium">
                    Prezzo vendita (€) *
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    placeholder="25,00"
                    value={salePrice}
                    onChange={(e) => setSalePrice(e.target.value)}
                    className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-stone-100 focus:outline-none focus:border-emerald-500"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-slate-600 dark:text-stone-400 font-medium">
                    Data vendita *
                  </span>
                  <input
                    type="text"
                    required
                    placeholder="GG/MM/AAAA"
                    value={saleDate}
                    onChange={(e) => setSaleDate(e.target.value)}
                    className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-stone-100 focus:outline-none focus:border-emerald-500"
                  />
                </label>
              </div>

              <label className="space-y-1">
                <span className="text-slate-600 dark:text-stone-400 font-medium">Stato ordine</span>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as VintedSaleStatus)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl sm:rounded-lg text-slate-900 dark:text-stone-100 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-emerald-500"
                >
                  {(Object.keys(VINTED_STATUS_META) as VintedSaleStatus[]).map((st) => (
                    <option key={st} value={st}>
                      {VINTED_STATUS_META[st].label}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3 sm:contents">
                <label className="space-y-1">
                  <span className="text-slate-600 dark:text-stone-400 font-medium">
                    Costo acquisto (€ opz.)
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="0,00"
                    value={originalCost}
                    onChange={(e) => setOriginalCost(e.target.value)}
                    className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-stone-100 focus:outline-none focus:border-emerald-500"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-slate-600 dark:text-stone-400 font-medium">
                    Imballo / Boost (€ opz.)
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="0,00"
                    value={extraCosts}
                    onChange={(e) => setExtraCosts(e.target.value)}
                    className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-stone-100 focus:outline-none focus:border-emerald-500"
                  />
                </label>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-600 dark:text-stone-400 font-medium">
                    Profitto netto (€)
                  </span>
                  <label className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 cursor-pointer py-0.5">
                    <input
                      type="checkbox"
                      checked={manualProfitOverride}
                      onChange={(e) => {
                        setManualProfitOverride(e.target.checked);
                        if (e.target.checked && !manualProfit) {
                          setManualProfit(String(computedPreviewProfit));
                        }
                      }}
                      className="w-4 h-4 rounded accent-emerald-600"
                    />
                    <span>Manuale</span>
                  </label>
                </div>
                {manualProfitOverride ? (
                  <input
                    type="text"
                    inputMode="decimal"
                    value={manualProfit}
                    onChange={(e) => setManualProfit(e.target.value)}
                    className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-spesa-canvas border border-emerald-400 dark:border-emerald-500/50 rounded-xl sm:rounded-lg font-mono font-bold text-emerald-700 dark:text-emerald-300 focus:outline-none focus:border-emerald-500"
                  />
                ) : (
                  <div className="w-full min-h-[44px] sm:min-h-[34px] px-3 py-2 flex items-center bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-500/30 rounded-xl sm:rounded-lg font-mono text-sm sm:text-xs font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                    {formatEur(computedPreviewProfit)}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 sm:contents">
                <label className="space-y-1">
                  <span className="text-slate-600 dark:text-stone-400 font-medium">Brand / Marca</span>
                  <input
                    type="text"
                    maxLength={60}
                    placeholder="Es. Nike / Zara"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl sm:rounded-lg text-slate-900 dark:text-stone-100 focus:outline-none focus:border-emerald-500"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-slate-600 dark:text-stone-400 font-medium">Taglia / Misura</span>
                  <input
                    type="text"
                    maxLength={30}
                    placeholder="Es. M / 42"
                    value={size}
                    onChange={(e) => setSize(e.target.value)}
                    className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl sm:rounded-lg text-slate-900 dark:text-stone-100 focus:outline-none focus:border-emerald-500"
                  />
                </label>
              </div>

              <label className="space-y-1">
                <span className="text-slate-600 dark:text-stone-400 font-medium">
                  Acquirente Vinted (opz.)
                </span>
                <input
                  type="text"
                  maxLength={60}
                  placeholder="Username acquirente"
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl sm:rounded-lg text-slate-900 dark:text-stone-100 focus:outline-none focus:border-emerald-500"
                />
              </label>

              <label className="space-y-1 sm:col-span-2 lg:col-span-3">
                <span className="text-slate-600 dark:text-stone-400 font-medium">Note (opz.)</span>
                <input
                  type="text"
                  maxLength={240}
                  placeholder="Es. Venduto con bundle, corriere InPost..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl sm:rounded-lg text-slate-900 dark:text-stone-100 focus:outline-none focus:border-emerald-500"
                />
              </label>
            </div>

            <div className="px-4 sm:px-5 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:pb-3 border-t border-slate-200 dark:border-spesa-border bg-slate-50/80 dark:bg-spesa-canvas/60 flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={closeForm}
                className="flex-1 sm:flex-none min-h-[44px] sm:min-h-[38px] px-4 py-2 text-xs font-semibold text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-stone-100 rounded-xl"
              >
                Annulla
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 sm:flex-none min-h-[44px] sm:min-h-[38px] px-5 py-2 text-xs font-semibold text-white dark:text-stone-950 bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 rounded-xl disabled:opacity-60"
              >
                {saving ? 'Salvataggio...' : editingId ? 'Salva modifiche' : 'Salva vendita'}
              </button>
            </div>
        </SwipeableSheet>
      )}

      {/* Modal / Bottom Sheet Elimina */}
      {pendingDelete && (
        <SwipeableSheet
          portal
          mobileBreakpoint="sm"
          disabled={deleting}
          onDismiss={() => setPendingDelete(null)}
          backdropClassName="fixed inset-0 z-[85] flex items-end sm:items-center justify-center bg-stone-950/60 backdrop-blur-[2px] sm:p-4 animate-sheet-backdrop-in"
          sheetClassName="w-full sm:max-w-md bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong rounded-t-3xl sm:rounded-2xl shadow-2xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5 space-y-4 animate-sheet-slide-up"
          ariaLabel={`Eliminare ${pendingDelete.title}`}
        >
            <div className="w-10 h-1.5 bg-slate-300 dark:bg-spesa-strong rounded-full mx-auto -mt-1 sm:hidden" />
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-rose-100 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-slate-900 dark:text-stone-100">
                  Eliminare &quot;{pendingDelete.title}&quot;?
                </h3>
                <p className="text-xs text-slate-600 dark:text-stone-300">
                  La vendita verrà rimossa dallo storico Vinted su Firebase.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-spesa-border">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setPendingDelete(null)}
                className="flex-1 sm:flex-none min-h-[44px] sm:min-h-[36px] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-stone-200 bg-slate-100 dark:bg-spesa-subtle hover:bg-slate-200 dark:hover:bg-spesa-strong rounded-xl"
              >
                Annulla
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void confirmDelete()}
                className="flex-1 sm:flex-none min-h-[44px] sm:min-h-[36px] px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-xl"
              >
                {deleting ? 'Eliminazione...' : 'Elimina'}
              </button>
            </div>
        </SwipeableSheet>
      )}

      {/* Modal / Bottom Sheet Importa CSV */}
      {showCsvImport && !readOnly && onBatchAddSales && (
        <SwipeableSheet
          portal
          mobileBreakpoint="sm"
          disabled={csvImporting}
          onDismiss={closeCsvImportModal}
          backdropClassName="fixed inset-0 z-[85] flex items-end sm:items-center justify-center bg-stone-950/60 backdrop-blur-[2px] sm:p-4 animate-sheet-backdrop-in"
          sheetClassName="w-full sm:max-w-lg bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden animate-sheet-slide-up"
          ariaLabel="Importa vendite Vinted da CSV"
        >
          <div className="w-10 h-1.5 bg-slate-300 dark:bg-spesa-strong rounded-full mx-auto mt-2.5 sm:hidden" />
          <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-spesa-border flex items-center justify-between gap-2">
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-stone-100 flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Importa vendite da Excel / CSV</span>
            </h3>
            <button
              type="button"
              onClick={closeCsvImportModal}
              className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] inline-flex items-center justify-center text-slate-500 dark:text-stone-400 hover:text-slate-900 dark:hover:text-stone-100 rounded-xl"
              aria-label="Chiudi importazione CSV"
            >
              <X className="w-5 h-5 sm:w-4 sm:h-4" />
            </button>
          </div>

          <div className="p-4 sm:p-5 space-y-4 text-xs">
            <p className="text-slate-600 dark:text-stone-300 leading-relaxed">
              Carica il file <span className="font-mono font-semibold">.csv</span> esportato dal foglio Excel Vinted: vengono importati gli articoli con stato{' '}
              <strong>VENDUTO</strong> e <strong>IN CORSO</strong>, evitando automaticamente eventuali duplicati già presenti.
            </p>

            <label className="flex flex-col items-center justify-center gap-2 p-5 rounded-2xl border-2 border-dashed border-slate-300 dark:border-spesa-border-strong bg-slate-50/70 dark:bg-spesa-canvas/60 hover:border-emerald-500 cursor-pointer transition-colors">
              <Upload className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
              <span className="font-semibold text-slate-800 dark:text-stone-200 text-center">
                {csvFileName || 'Seleziona file CSV dal dispositivo'}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-stone-400">
                Formato supportato: CSV UTF-8 con colonne PRODOTTO, DATA, STATO, VENDITA...
              </span>
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => void handleCsvFileSelected(e)}
                className="sr-only"
              />
            </label>

            {csvError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-500/40 text-rose-700 dark:text-rose-300">
                {csvError}
              </div>
            )}

            {csvPreviewSummary && (
              <div className="rounded-2xl border border-slate-200 dark:border-spesa-border bg-slate-50 dark:bg-spesa-canvas/70 p-3.5 space-y-2.5">
                <div className="grid grid-cols-2 gap-2 tabular-nums">
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-stone-400">Venduti</div>
                    <div className="font-bold text-slate-900 dark:text-stone-100">
                      {csvPreviewSummary.soldCount}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-stone-400">In corso</div>
                    <div className="font-bold text-sky-700 dark:text-sky-300">
                      {csvPreviewSummary.inProgressCount}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-stone-400">Nuovi da aggiungere</div>
                    <div className="font-bold text-emerald-700 dark:text-emerald-300">
                      {csvPreviewSummary.uniqueToAdd.length}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-stone-400">Già presenti / Non venduti</div>
                    <div className="font-semibold text-slate-700 dark:text-stone-300">
                      {csvPreviewSummary.duplicateCount} / {csvPreviewSummary.unsoldSkippedCount}
                    </div>
                  </div>
                </div>
                <div className="pt-2 border-t border-slate-200 dark:border-spesa-border flex items-center justify-between text-[11px] tabular-nums">
                  <span className="text-slate-500 dark:text-stone-400">
                    Incasso CSV: <strong className="text-slate-800 dark:text-stone-200">{formatEur(csvPreviewSummary.totalRevenueEur)}</strong>
                  </span>
                  <span className="text-slate-500 dark:text-stone-400">
                    Profitto+Rec.: <strong className="text-emerald-700 dark:text-emerald-300">{formatEur(csvPreviewSummary.totalNetEur)}</strong>
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="px-4 sm:px-5 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:pb-3 border-t border-slate-200 dark:border-spesa-border bg-slate-50/80 dark:bg-spesa-canvas/60 flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={csvImporting}
              onClick={closeCsvImportModal}
              className="flex-1 sm:flex-none min-h-[44px] sm:min-h-[38px] px-4 py-2 text-xs font-semibold text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-stone-100 rounded-xl"
            >
              Annulla
            </button>
            <button
              type="button"
              disabled={
                csvImporting ||
                !csvPreviewSummary ||
                csvPreviewSummary.uniqueToAdd.length === 0
              }
              onClick={() => void handleConfirmCsvImport()}
              className="flex-1 sm:flex-none min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-5 py-2 text-xs font-semibold text-white dark:text-stone-950 bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 rounded-xl disabled:opacity-50"
            >
              {csvImporting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Importazione...</span>
                </>
              ) : (
                <span>
                  Importa {csvPreviewSummary ? csvPreviewSummary.uniqueToAdd.length : 0} articoli
                </span>
              )}
            </button>
          </div>
        </SwipeableSheet>
      )}
    </>
  );
}
