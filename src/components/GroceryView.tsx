import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Check,
  CheckCircle2,
  Copy,
  Pencil,
  Plus,
  Search,
  ShoppingBasket,
  ShoppingCart,
  Sparkles,
  Store,
  Trash2,
  TrendingDown,
  X,
} from 'lucide-react';
import { GroceryProduct, SupermarketId } from '../types/home';
import {
  compareSortValues,
  SortableTh,
  SortState,
  toggleSort,
} from './SortableHeader';
import { AccessUnlockBanner } from './AccessUnlockBanner';

interface GroceryViewProps {
  products: GroceryProduct[];
  readOnly?: boolean;
  onSignIn?: () => void;
  onAddProduct: (product: Omit<GroceryProduct, 'id'>) => Promise<void>;
  onUpdateProduct: (id: string, product: Omit<GroceryProduct, 'id'>) => Promise<void>;
  onDeleteProduct: (id: string) => Promise<void>;
}

const GROCERY_CATEGORIES = [
  'Latticini & Uova',
  'Pasta, Riso & Pane',
  'Carne & Pesce',
  'Frutta & Verdura',
  'Condimenti & Dispensa',
  'Colazione & Dolci',
  'Bevande & Acqua',
  'Surgelati',
  'Casa & Altro',
];

const SUPERMARKET_META: Record<
  SupermarketId,
  {
    label: string;
    colorClass: string;
    badgeClass: string;
    cardBorderActiveClass: string;
    cardTintActiveClass: string;
    bannerAccentClass: string;
  }
> = {
  ins: {
    label: "IN'S",
    colorClass: 'text-amber-700 dark:text-amber-300',
    badgeClass:
      'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/35',
    cardBorderActiveClass:
      'border-amber-500 dark:border-amber-400 ring-2 ring-amber-500/25 dark:ring-amber-400/25',
    cardTintActiveClass: 'bg-amber-50/70 dark:bg-amber-950/30',
    bannerAccentClass:
      'border-amber-300 dark:border-amber-500/45 bg-amber-50/60 dark:bg-amber-950/20',
  },
  md: {
    label: 'MD',
    colorClass: 'text-sky-700 dark:text-sky-300',
    badgeClass:
      'bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-500/35',
    cardBorderActiveClass:
      'border-sky-500 dark:border-sky-400 ring-2 ring-sky-500/25 dark:ring-sky-400/25',
    cardTintActiveClass: 'bg-sky-50/70 dark:bg-sky-950/30',
    bannerAccentClass:
      'border-sky-300 dark:border-sky-500/45 bg-sky-50/60 dark:bg-sky-950/20',
  },
  conad: {
    label: 'CONAD',
    colorClass: 'text-rose-700 dark:text-rose-300',
    badgeClass:
      'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/35',
    cardBorderActiveClass:
      'border-rose-500 dark:border-rose-400 ring-2 ring-rose-500/25 dark:ring-rose-400/25',
    cardTintActiveClass: 'bg-rose-50/70 dark:bg-rose-950/30',
    bannerAccentClass:
      'border-rose-300 dark:border-rose-500/45 bg-rose-50/60 dark:bg-rose-950/20',
  },
};

function parseOptionalPrice(raw: string): number | null {
  const cleaned = raw.trim().replace(/[€\s]/g, '').replace(',', '.');
  if (!cleaned) return null;
  const val = Number.parseFloat(cleaned);
  return Number.isFinite(val) && val >= 0 ? Math.round(val * 100) / 100 : null;
}

function inferGroceryCategory(rawName: string): string | null {
  const t = rawName
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
  if (t.length < 2) return null;

  if (/(farina di cocco|burro di arachidi|burro d'arachidi|gocce di cioccolato)/.test(t)) {
    return 'Colazione & Dolci';
  }
  if (/(pasta sfoglia|pasta brise|pasta brisee)/.test(t)) {
    return 'Latticini & Uova';
  }
  if (/(pan grattato|pangrattato|pane grattugiato)/.test(t)) {
    return 'Condimenti & Dispensa';
  }
  if (/(orzo perlato)/.test(t)) {
    return 'Pasta, Riso & Pane';
  }
  if (
    /(succo|spremuta|the freddo|te freddo|acqua|birra|vino|prosecco|cola|aranciata|gassosa|tonica|limonata|bibita|aperitivo|analcolico|integratore)/.test(
      t
    )
  ) {
    return 'Bevande & Acqua';
  }
  if (/(fagiolini)/.test(t)) {
    return 'Frutta & Verdura';
  }
  if (/(surgelat|ghiacciol|bastoncini|sofficini|minestrone|patatine surgelate)/.test(t)) {
    return 'Surgelati';
  }
  if (
    /(biscott|gocciole|abbracci|oro saiwa|petit|digestive|togo|misura|macine|pan di stelle|fette biscottate|brioche|cornett|croissant|merendin|cereali|muesli|fiocchi d'avena|cioccolat|cacao|nutella|crema spalmabile|marmellat|confettur|miele|sciroppo|zucchero|vanillina|lievito|colla di pesce|caffe|orzo solubile|camomilla|tisana|granella|mandorle|nocciole|noci|pinoli|pistacchi|torta|dolce|dolci|plumcake|wafer|gelato|gelati)/.test(
      t
    )
  ) {
    return 'Colazione & Dolci';
  }
  if (
    /(latte|uov|yogurt|kefir|burro|margarina|formagg|parmigian|grana|pecorin|mozzarell|ricotta|mascarpone|philadelphia|spalmabile|crescenza|stracchino|brie|scamorza|provola|provolone|sottilett|panna|besciamella|gorgonzola|feta|asiago|emmental|fontina)/.test(
      t
    )
  ) {
    return 'Latticini & Uova';
  }
  if (
    /(pasta|spaghett|penne|fusilli|rigatoni|farfalle|maccheroni|tortell|ravioli|gnocchi|lasagn|tagliatell|riso|risotto|carnaroli|basmati|jasmin|venere|farro|cous cous|pane|panin|bauletto|pancarr|focaccia|pizza|piadina|grissini|cracker|crostini|taralli|saltimbocca|fette|gallette)/.test(
      t
    )
  ) {
    return 'Pasta, Riso & Pane';
  }
  if (
    /(carne|pollo|petto|coscia|fesa|tacchino|manzo|vitello|maiale|suino|bistecca|macinato|hamburger|svizzera|salsicc|wurstel|prosciutto|salame|speck|bresaola|pancetta|mortadella|bacon|guanciale|pesce|tonno|salmone|merluzzo|orata|branzino|gamber|calamar|acciug|alici|sgombro|surimi|trota)/.test(
      t
    )
  ) {
    return 'Carne & Pesce';
  }
  if (
    /(mela|mele|banan|aranc|mandarin|limon|pera|pere|pesca|pesche|albicocc|cilieg|fragol|uva|kiwi|ananas|anguria|melone|avocado|frutta|verdur|insalat|lattuga|rucola|spinac|zucchin|melanzan|peperon|pomodor|carot|patat|cipoll|aglio|scalogn|cavol|broccol|finocchi|sedan|zucca|asparag|funghi|carciof|basilico|salvia|rosmarino|prezzemolo|menta|cetriol|ravanell)/.test(
      t
    )
  ) {
    return 'Frutta & Verdura';
  }
  if (
    /(olio|aceto|sale|pepe|spezie|farina|amido|maizena|bicarbonato|passata|pelati|polpa|sugo|pesto|ragu|ceci|fagioli|lenticchie|piselli|legumi|mais|semi|chia|lino|maionese|ketchup|senape|salsa|dado|brodo|insalatissime|olive|capperi|sottaceti|tonno in scatola|senza glutine)/.test(
      t
    )
  ) {
    return 'Condimenti & Dispensa';
  }
  if (
    /(detersiv|sapone|shampoo|bagnoschiuma|dentifricio|spazzolin|carta igienica|scottex|rotoloni|tovaglioli|fazzoletti|spugn|sacch|spazzatura|candeggina|ammorbidente|lavastoviglie|brillantante|pellicola|alluminio|carta forno|deodorante)/.test(
      t
    )
  ) {
    return 'Casa & Altro';
  }

  return null;
}

interface BestSupermarketInfo {
  bestIds: SupermarketId[];
  minPrice: number | null;
  maxPrice: number | null;
  pricedCount: number;
  savingEur: number;
  savingVsNextEur: number;
  savingVsNextPct: number;
  nextBestStoreId: SupermarketId | null;
  nextBestPrice: number | null;
  isStrictWin: boolean;
  isTieWithAdvantage: boolean;
  isAllEqual: boolean;
  isSinglePrice: boolean;
  dealTier: number;
}

function getBestSupermarkets(item: GroceryProduct): BestSupermarketInfo {
  const entries: { id: SupermarketId; price: number }[] = [];
  if (item.priceIns !== null) entries.push({ id: 'ins', price: item.priceIns });
  if (item.priceMd !== null) entries.push({ id: 'md', price: item.priceMd });
  if (item.priceConad !== null) entries.push({ id: 'conad', price: item.priceConad });

  const pricedCount = entries.length;
  if (pricedCount === 0) {
    return {
      bestIds: [],
      minPrice: null,
      maxPrice: null,
      pricedCount: 0,
      savingEur: 0,
      savingVsNextEur: 0,
      savingVsNextPct: 0,
      nextBestStoreId: null,
      nextBestPrice: null,
      isStrictWin: false,
      isTieWithAdvantage: false,
      isAllEqual: false,
      isSinglePrice: false,
      dealTier: 0,
    };
  }

  const minPrice = Math.min(...entries.map((e) => e.price));
  const maxPrice = Math.max(...entries.map((e) => e.price));
  const bestIds = entries.filter((e) => e.price === minPrice).map((e) => e.id);
  const competitors = entries
    .filter((e) => !bestIds.includes(e.id))
    .sort((a, b) => a.price - b.price);
  const nextBest = competitors[0] ?? null;

  const savingEur = Math.max(0, Math.round((maxPrice - minPrice) * 100) / 100);
  const savingVsNextEur =
    nextBest !== null
      ? Math.max(0, Math.round((nextBest.price - minPrice) * 100) / 100)
      : 0;
  const savingVsNextPct =
    nextBest !== null && nextBest.price > 0
      ? Math.round((savingVsNextEur / nextBest.price) * 100)
      : 0;

  const isSinglePrice = pricedCount === 1;
  const isStrictWin = pricedCount >= 2 && bestIds.length === 1 && savingVsNextEur > 0;
  const isTieWithAdvantage =
    pricedCount >= 2 && bestIds.length > 1 && competitors.length > 0 && savingVsNextEur > 0;
  const isAllEqual = pricedCount >= 2 && competitors.length === 0;

  // Tier used for in-store ranking: verified sole cheapest > tie beating 3rd store > equal price > uncompared single price
  const dealTier = isStrictWin ? 3 : isTieWithAdvantage ? 2 : isAllEqual ? 1 : 0;

  return {
    bestIds,
    minPrice,
    maxPrice,
    pricedCount,
    savingEur,
    savingVsNextEur,
    savingVsNextPct,
    nextBestStoreId: nextBest?.id ?? null,
    nextBestPrice: nextBest?.price ?? null,
    isStrictWin,
    isTieWithAdvantage,
    isAllEqual,
    isSinglePrice,
    dealTier,
  };
}

function formatPriceEur(val: number): string {
  return `${val.toFixed(2).replace('.', ',')} €`;
}

export function GroceryView({
  products,
  readOnly = false,
  onSignIn,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
}: GroceryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [onlyShoppingList, setOnlyShoppingList] = useState(false);
  const [bestStoreFilter, setBestStoreFilter] = useState<'all' | SupermarketId>('all');

  type SortKey = 'name' | 'category' | 'ins' | 'md' | 'conad' | 'saving';
  const [sort, setSort] = useState<SortState<SortKey>>({ key: 'name', dir: 'asc' });

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<GroceryProduct | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [name, setName] = useState('');
  const [category, setCategory] = useState('Condimenti & Dispensa');
  const [categoryManuallyPicked, setCategoryManuallyPicked] = useState(false);
  const [categoryAutoDetected, setCategoryAutoDetected] = useState(false);
  const [unit, setUnit] = useState('1 kg');
  const [priceIns, setPriceIns] = useState('');
  const [priceMd, setPriceMd] = useState('');
  const [priceConad, setPriceConad] = useState('');
  const [inShoppingList, setInShoppingList] = useState(true);
  const [notes, setNotes] = useState('');
  const [copiedList, setCopiedList] = useState(false);

  function resetForm() {
    setEditingId(null);
    setName('');
    setCategory('Condimenti & Dispensa');
    setCategoryManuallyPicked(false);
    setCategoryAutoDetected(false);
    setUnit('1 kg');
    setPriceIns('');
    setPriceMd('');
    setPriceConad('');
    setInShoppingList(true);
    setNotes('');
  }

  function closeForm() {
    setShowForm(false);
    resetForm();
  }

  function handleNameChange(nextName: string) {
    setName(nextName);
    if (!editingId && !categoryManuallyPicked) {
      const guessed = inferGroceryCategory(nextName);
      if (guessed) {
        setCategory(guessed);
        setCategoryAutoDetected(true);
      } else {
        setCategory('Condimenti & Dispensa');
        setCategoryAutoDetected(false);
      }
    }
  }

  function openNewForm() {
    resetForm();
    setShowForm(true);
  }

  function openEditForm(item: GroceryProduct) {
    setEditingId(item.id);
    setName(item.name);
    setCategory(item.category);
    setCategoryManuallyPicked(true);
    setCategoryAutoDetected(false);
    setUnit(item.unit || '1 kg');
    setPriceIns(item.priceIns !== null ? item.priceIns.toFixed(2).replace('.', ',') : '');
    setPriceMd(item.priceMd !== null ? item.priceMd.toFixed(2).replace('.', ',') : '');
    setPriceConad(item.priceConad !== null ? item.priceConad.toFixed(2).replace('.', ',') : '');
    setInShoppingList(item.inShoppingList);
    setNotes(item.notes || '');
    setShowForm(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const inferred = inferGroceryCategory(name);
      const finalCategory = categoryManuallyPicked
        ? category.trim() || inferred || 'Condimenti & Dispensa'
        : inferred || category.trim() || 'Condimenti & Dispensa';
      const payload: Omit<GroceryProduct, 'id'> = {
        name: name.trim().slice(0, 80),
        category: finalCategory,
        unit: unit.trim() || '1 kg',
        priceIns: parseOptionalPrice(priceIns),
        priceMd: parseOptionalPrice(priceMd),
        priceConad: parseOptionalPrice(priceConad),
        inShoppingList,
        notes: notes.trim().slice(0, 240) || undefined,
      };
      if (editingId) {
        await onUpdateProduct(editingId, payload);
      } else {
        await onAddProduct(payload);
      }
      closeForm();
    } finally {
      setSaving(false);
    }
  }

  async function toggleShoppingList(item: GroceryProduct) {
    if (readOnly || togglingId === item.id) return;
    setTogglingId(item.id);
    try {
      await onUpdateProduct(item.id, {
        name: item.name,
        category: item.category,
        unit: item.unit,
        priceIns: item.priceIns,
        priceMd: item.priceMd,
        priceConad: item.priceConad,
        inShoppingList: !item.inShoppingList,
        notes: item.notes,
      });
    } finally {
      setTogglingId(null);
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await onDeleteProduct(pendingDelete.id);
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  const shoppingListItems = useMemo(
    () => products.filter((p) => p.inShoppingList),
    [products]
  );

  async function handleCopyShoppingList() {
    if (shoppingListItems.length === 0) return;
    const lines = shoppingListItems.map((item) => {
      const best = getBestSupermarkets(item);
      const bestText =
        best.bestIds.length > 0 && best.minPrice !== null
          ? ` (${best.bestIds.map((id) => SUPERMARKET_META[id].label).join('/')} ${best.minPrice.toFixed(2).replace('.', ',')} €)`
          : '';
      return `- ${item.name}${bestText}`;
    });
    const text = `Lista spesa (${shoppingListItems.length}):\n${lines.join('\n')}`;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedList(true);
    window.setTimeout(() => setCopiedList(false), 2500);
  }

  const basketSource = useMemo(() => {
    return shoppingListItems.length > 0 ? shoppingListItems : products;
  }, [shoppingListItems, products]);

  const basketSummary = useMemo(() => {
    let insTotal = 0;
    let insCount = 0;
    let mdTotal = 0;
    let mdCount = 0;
    let conadTotal = 0;
    let conadCount = 0;
    let optimalTotal = 0;
    let optimalCount = 0;

    for (const p of basketSource) {
      if (p.priceIns !== null) {
        insTotal += p.priceIns;
        insCount++;
      }
      if (p.priceMd !== null) {
        mdTotal += p.priceMd;
        mdCount++;
      }
      if (p.priceConad !== null) {
        conadTotal += p.priceConad;
        conadCount++;
      }
      const best = getBestSupermarkets(p);
      if (best.minPrice !== null) {
        optimalTotal += best.minPrice;
        optimalCount++;
      }
    }

    return {
      totalItems: basketSource.length,
      isShoppingList: products.some((p) => p.inShoppingList),
      insTotal,
      insCount,
      mdTotal,
      mdCount,
      conadTotal,
      conadCount,
      optimalTotal,
      optimalCount,
    };
  }, [basketSource, products]);

  const categoriesPresent = useMemo(() => {
    const set = new Set<string>(GROCERY_CATEGORIES);
    for (const p of products) {
      if (p.category) set.add(p.category);
    }
    return Array.from(set);
  }, [products]);

  const hasActiveFilters =
    onlyShoppingList ||
    selectedCategory !== 'all' ||
    bestStoreFilter !== 'all' ||
    searchQuery.trim().length > 0;

  function selectSupermarket(target: 'all' | SupermarketId) {
    const next = target !== 'all' && bestStoreFilter === target ? 'all' : target;
    setBestStoreFilter(next);
  }

  function resetFilters() {
    setOnlyShoppingList(false);
    setSelectedCategory('all');
    setBestStoreFilter('all');
    setSearchQuery('');
    setSort({ key: 'name', dir: 'asc' });
  }

  const inStoreStats = useMemo(() => {
    if (bestStoreFilter === 'all') return null;

    let listBuyHereCount = 0;
    let listStrictWinCount = 0;
    let listBuyHereTotal = 0;
    let listSavingVsNextTotal = 0;
    let listCheaperElsewhereCount = 0;

    let catalogBuyHereCount = 0;
    let catalogStrictWinCount = 0;
    let catalogSavingVsNextTotal = 0;

    for (const p of products) {
      const best = getBestSupermarkets(p);
      const isWinnerHere = best.bestIds.includes(bestStoreFilter);

      if (isWinnerHere) {
        catalogBuyHereCount++;
        if (best.isStrictWin || best.isTieWithAdvantage) {
          catalogStrictWinCount++;
          catalogSavingVsNextTotal += best.savingVsNextEur;
        }
      }

      if (p.inShoppingList) {
        if (isWinnerHere && best.minPrice !== null) {
          listBuyHereCount++;
          listBuyHereTotal += best.minPrice;
          if (best.isStrictWin || best.isTieWithAdvantage) {
            listStrictWinCount++;
            listSavingVsNextTotal += best.savingVsNextEur;
          }
        } else if (best.bestIds.length > 0) {
          listCheaperElsewhereCount++;
        }
      }
    }

    return {
      storeId: bestStoreFilter,
      listBuyHereCount,
      listStrictWinCount,
      listBuyHereTotal: Math.round(listBuyHereTotal * 100) / 100,
      listSavingVsNextTotal: Math.round(listSavingVsNextTotal * 100) / 100,
      listCheaperElsewhereCount,
      catalogBuyHereCount,
      catalogStrictWinCount,
      catalogSavingVsNextTotal: Math.round(catalogSavingVsNextTotal * 100) / 100,
    };
  }, [products, bestStoreFilter]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products
      .filter((p) => {
        if (onlyShoppingList && !p.inShoppingList) return false;
        if (selectedCategory !== 'all' && p.category !== selectedCategory) return false;
        if (bestStoreFilter !== 'all') {
          const best = getBestSupermarkets(p);
          if (!best.bestIds.includes(bestStoreFilter)) return false;
        }
        if (!q) return true;
        return [p.name, p.category, p.unit, p.notes]
          .filter(Boolean)
          .some((f) => String(f).toLowerCase().includes(q));
      })
      .sort((a, b) => {
        // When inside a specific supermarket, always put shopping-list items first so the user sees what to buy immediately
        if (bestStoreFilter !== 'all' && a.inShoppingList !== b.inShoppingList) {
          return a.inShoppingList ? -1 : 1;
        }

        if (sort.key === 'saving') {
          const bestA = getBestSupermarkets(a);
          const bestB = getBestSupermarkets(b);
          if (bestStoreFilter !== 'all' && bestA.dealTier !== bestB.dealTier) {
            return sort.dir === 'desc'
              ? bestB.dealTier - bestA.dealTier
              : bestA.dealTier - bestB.dealTier;
          }
          const primaryMetricA =
            bestStoreFilter !== 'all' ? bestA.savingVsNextEur : bestA.savingEur;
          const primaryMetricB =
            bestStoreFilter !== 'all' ? bestB.savingVsNextEur : bestB.savingEur;
          const diff = compareSortValues(primaryMetricA, primaryMetricB, sort.dir);
          if (diff !== 0) return diff;
          const pctDiff = compareSortValues(bestA.savingVsNextPct, bestB.savingVsNextPct, sort.dir);
          if (pctDiff !== 0) return pctDiff;
          return compareSortValues(a.name, b.name, 'asc');
        }

        switch (sort.key) {
          case 'name':
            return compareSortValues(a.name, b.name, sort.dir);
          case 'category':
            return compareSortValues(a.category, b.category, sort.dir);
          case 'ins':
            return compareSortValues(a.priceIns, b.priceIns, sort.dir);
          case 'md':
            return compareSortValues(a.priceMd, b.priceMd, sort.dir);
          case 'conad':
            return compareSortValues(a.priceConad, b.priceConad, sort.dir);
        }
      });
  }, [products, onlyShoppingList, selectedCategory, bestStoreFilter, searchQuery, sort]);

  const groupedInStoreProducts = useMemo(() => {
    if (bestStoreFilter === 'all' || onlyShoppingList) {
      return {
        inList: filteredProducts,
        extraCatalog: [] as GroceryProduct[],
        hasSplit: false,
      };
    }
    const inList = filteredProducts.filter((p) => p.inShoppingList);
    const extraCatalog = filteredProducts.filter((p) => !p.inShoppingList);
    return {
      inList,
      extraCatalog,
      hasSplit: inList.length > 0 && extraCatalog.length > 0,
    };
  }, [filteredProducts, bestStoreFilter, onlyShoppingList]);

  const sortSelectValue = `${sort.key}_${sort.dir}`;

  const activeSortLabel = (() => {
    switch (sortSelectValue) {
      case 'name_asc':
        return 'Nome (A-Z)';
      case 'name_desc':
        return 'Nome (Z-A)';
      case 'saving_desc':
        return 'Risparmio più alto';
      case 'saving_asc':
        return 'Risparmio più basso';
      case 'ins_asc':
        return "Prezzo IN'S crescente";
      case 'ins_desc':
        return "Prezzo IN'S decrescente";
      case 'md_asc':
        return 'Prezzo MD crescente';
      case 'md_desc':
        return 'Prezzo MD decrescente';
      case 'conad_asc':
        return 'Prezzo CONAD crescente';
      case 'conad_desc':
        return 'Prezzo CONAD decrescente';
      case 'category_asc':
        return 'Categoria (A-Z)';
      case 'category_desc':
        return 'Categoria (Z-A)';
      default:
        return 'Nome (A-Z)';
    }
  })();

  function handleSortSelectChange(raw: string) {
    switch (raw) {
      case 'name_asc':
        setSort({ key: 'name', dir: 'asc' });
        break;
      case 'name_desc':
        setSort({ key: 'name', dir: 'desc' });
        break;
      case 'saving_desc':
        setSort({ key: 'saving', dir: 'desc' });
        break;
      case 'saving_asc':
        setSort({ key: 'saving', dir: 'asc' });
        break;
      case 'ins_asc':
        setSort({ key: 'ins', dir: 'asc' });
        break;
      case 'ins_desc':
        setSort({ key: 'ins', dir: 'desc' });
        break;
      case 'md_asc':
        setSort({ key: 'md', dir: 'asc' });
        break;
      case 'md_desc':
        setSort({ key: 'md', dir: 'desc' });
        break;
      case 'conad_asc':
        setSort({ key: 'conad', dir: 'asc' });
        break;
      case 'conad_desc':
        setSort({ key: 'conad', dir: 'desc' });
        break;
      case 'category_asc':
        setSort({ key: 'category', dir: 'asc' });
        break;
      case 'category_desc':
        setSort({ key: 'category', dir: 'desc' });
        break;
    }
  }

  return (
    <div className="space-y-4 sm:space-y-5 pb-8 sm:pb-4">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 tracking-tight">
            <ShoppingCart className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>Spesa — IN&apos;S · MD · CONAD ({products.length})</span>
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
            Confronto prezzi tra supermercati e lista della spesa sincronizzata in tempo reale.
          </p>
        </div>

        {(shoppingListItems.length > 0 || !readOnly) && (
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0">
            {shoppingListItems.length > 0 && (
              <button
                type="button"
                onClick={() => void handleCopyShoppingList()}
                title="Copia la lista da comprare negli appunti per incollarla in Bring!, WhatsApp o Note"
                className={`min-h-[44px] md:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 bg-white hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl transition-colors whitespace-nowrap ${
                  readOnly ? 'col-span-2 sm:col-span-1' : ''
                }`}
              >
                {copiedList ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="text-emerald-700 dark:text-emerald-300">Copiata!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                    <span>Copia lista ({shoppingListItems.length})</span>
                  </>
                )}
              </button>
            )}
            {!readOnly && (
              <button
                type="button"
                onClick={openNewForm}
                className={`min-h-[44px] md:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 dark:text-slate-950 dark:bg-sky-400 dark:hover:bg-sky-300 rounded-xl transition-colors whitespace-nowrap ${
                  shoppingListItems.length === 0 ? 'col-span-2 sm:col-span-1' : ''
                }`}
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>Aggiungi prodotto</span>
              </button>
            )}
          </div>
        )}
      </div>

      <AccessUnlockBanner
        isSignedIn={!readOnly}
        onSignIn={onSignIn}
        pageName="Spesa"
        unlockedFeatures={[
          'Aggiungi nuovi prodotti alimentari e salva i prezzi di IN’S, MD e CONAD su Firestore',
          'Spunta prodotti dentro/fuori lista spesa e aggiorna i prezzi in tempo reale',
        ]}
      />

      {/* KPI Confronto Carrello 3 Supermercati — tocca un negozio per entrare in modalità spesa */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        {(
          [
            {
              id: 'ins' as SupermarketId,
              total: basketSummary.insTotal,
              count: basketSummary.insCount,
              defaultBorder: 'border-amber-200 dark:border-amber-500/30 hover:border-amber-400 dark:hover:border-amber-400/60',
            },
            {
              id: 'md' as SupermarketId,
              total: basketSummary.mdTotal,
              count: basketSummary.mdCount,
              defaultBorder: 'border-sky-200 dark:border-sky-500/30 hover:border-sky-400 dark:hover:border-sky-400/60',
            },
            {
              id: 'conad' as SupermarketId,
              total: basketSummary.conadTotal,
              count: basketSummary.conadCount,
              defaultBorder: 'border-rose-200 dark:border-rose-500/30 hover:border-rose-400 dark:hover:border-rose-400/60',
            },
          ] as const
        ).map(({ id, total, count, defaultBorder }) => {
          const meta = SUPERMARKET_META[id];
          const isSelected = bestStoreFilter === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => selectSupermarket(id)}
              aria-pressed={isSelected}
              className={`text-left rounded-2xl border p-3.5 sm:p-4 transition-all active:scale-[0.99] ${
                isSelected
                  ? `${meta.cardTintActiveClass} ${meta.cardBorderActiveClass}`
                  : `bg-white dark:bg-slate-900/80 ${defaultBorder}`
              }`}
            >
              <div
                className={`flex items-center justify-between gap-1 text-[11px] uppercase tracking-wider font-semibold ${meta.colorClass}`}
              >
                <span className="inline-flex items-center gap-1">
                  <Store className="w-3.5 h-3.5 shrink-0" />
                  <span>{meta.label}</span>
                </span>
                <span className="font-mono tabular-nums">
                  {count}/{basketSummary.totalItems}
                </span>
              </div>
              <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                {count > 0 ? formatPriceEur(total) : '—'}
              </div>
              <div className="text-[11px] mt-0.5 truncate">
                {isSelected ? (
                  <span className={`font-semibold ${meta.colorClass}`}>
                    Selezionato · tocca per uscire
                  </span>
                ) : (
                  <span className="text-slate-500 dark:text-slate-400">
                    Tocca se sei da {meta.label}
                  </span>
                )}
              </div>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => selectSupermarket('all')}
          aria-pressed={bestStoreFilter === 'all'}
          className={`text-left rounded-2xl border p-3.5 sm:p-4 transition-all active:scale-[0.99] ${
            bestStoreFilter === 'all'
              ? 'bg-emerald-50/85 dark:bg-emerald-950/30 border-emerald-400 dark:border-emerald-500/60 ring-2 ring-emerald-500/20'
              : 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-500/30 hover:border-emerald-400'
          }`}
        >
          <div className="flex items-center justify-between gap-1 text-[11px] uppercase tracking-wider text-emerald-700 dark:text-emerald-300 font-semibold">
            <span className="inline-flex items-center gap-1 truncate">
              <Award className="w-3.5 h-3.5 shrink-0" />
              <span>Ottimale</span>
            </span>
            <span className="font-mono tabular-nums">{basketSummary.optimalCount}</span>
          </div>
          <div className="text-lg sm:text-xl font-black font-mono tabular-nums text-emerald-700 dark:text-emerald-300 mt-1">
            {basketSummary.optimalCount > 0
              ? formatPriceEur(basketSummary.optimalTotal)
              : '—'}
          </div>
          <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 truncate">
            {bestStoreFilter === 'all' ? 'Tutti i prezzi a confronto' : 'Torna a tutti i negozi'}
          </div>
        </button>
      </div>

      {/* Search & Mobile-First Filter Controls */}
      <div className="space-y-2.5">
        <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
          {/* Quick Shopping List Toggle + Search */}
          <button
            type="button"
            onClick={() => setOnlyShoppingList((v) => !v)}
            className={`w-full sm:w-auto min-h-[44px] md:min-h-[38px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl border transition-colors shrink-0 ${
              onlyShoppingList
                ? 'bg-emerald-600 text-white border-emerald-600 dark:bg-emerald-500 dark:text-slate-950 dark:border-emerald-400'
                : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <ShoppingBasket className="w-4 h-4 shrink-0" />
            <span>Solo lista da comprare ({shoppingListItems.length})</span>
          </button>

          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                bestStoreFilter !== 'all'
                  ? `Cerca tra ciò che conviene da ${SUPERMARKET_META[bestStoreFilter].label}...`
                  : 'Cerca prodotto alimentare...'
              }
              className="w-full h-11 sm:h-[38px] pl-10 pr-10 text-base sm:text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl sm:rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Svuota ricerca"
                onClick={() => setSearchQuery('')}
                className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-xl"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Horizontal Thumb-Swipeable Store Filter Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden -mx-1 px-1 py-0.5">
            <button
              type="button"
              onClick={() => selectSupermarket('all')}
              className={`min-h-[40px] md:min-h-[34px] px-3 py-1.5 text-xs font-semibold rounded-xl whitespace-nowrap shrink-0 transition-colors ${
                bestStoreFilter === 'all'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
              }`}
            >
              Tutti i negozi
            </button>
            {(['ins', 'md', 'conad'] as SupermarketId[]).map((sid) => {
              const active = bestStoreFilter === sid;
              return (
                <button
                  key={sid}
                  type="button"
                  onClick={() => selectSupermarket(sid)}
                  className={`min-h-[40px] md:min-h-[34px] px-3 py-1.5 text-xs font-semibold rounded-xl whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-sky-600 text-white dark:bg-sky-400 dark:text-slate-950'
                      : `bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 ${SUPERMARKET_META[sid].colorClass}`
                  }`}
                >
                  Sono da {SUPERMARKET_META[sid].label}
                </button>
              );
            })}
          </div>

          {/* Category + Mobile Sort Selectors */}
          <div className="grid grid-cols-2 md:flex items-center gap-2 shrink-0">
            <select
              aria-label="Filtra per categoria"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="min-h-[44px] md:min-h-[34px] px-3 py-2 md:py-1.5 text-base sm:text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-800 dark:text-slate-200 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-sky-500"
            >
              <option value="all">Tutte le categorie</option>
              {categoriesPresent.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              aria-label="Ordina prodotti"
              value={sortSelectValue}
              onChange={(e) => handleSortSelectChange(e.target.value)}
              className="min-h-[44px] md:min-h-[34px] px-3 py-2 md:py-1.5 text-base sm:text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-800 dark:text-slate-200 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-sky-500"
            >
              <option value="name_asc">Ordina: Nome (A-Z)</option>
              <option value="name_desc">Ordina: Nome (Z-A)</option>
              <option value="saving_desc">Risparmio più alto (€)</option>
              <option value="saving_asc">Risparmio più basso (€)</option>
              <option value="ins_asc">Prezzo IN&apos;S crescente</option>
              <option value="ins_desc">Prezzo IN&apos;S decrescente</option>
              <option value="md_asc">Prezzo MD crescente</option>
              <option value="md_desc">Prezzo MD decrescente</option>
              <option value="conad_asc">Prezzo CONAD crescente</option>
              <option value="conad_desc">Prezzo CONAD decrescente</option>
              <option value="category_asc">Categoria (A-Z)</option>
              <option value="category_desc">Categoria (Z-A)</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="col-span-2 md:col-span-1 min-h-[40px] md:min-h-[34px] inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-semibold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-500/10 border border-sky-200 dark:border-sky-500/30 rounded-xl whitespace-nowrap"
              >
                <X className="w-3.5 h-3.5" />
                <span>Azzera filtri</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Instant In-Store Summary Banner when inside a supermarket */}
      {inStoreStats && (
        <div
          className={`rounded-2xl border p-3.5 sm:p-4 space-y-2 ${SUPERMARKET_META[inStoreStats.storeId].bannerAccentClass}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
              <Store
                className={`w-4 h-4 shrink-0 ${SUPERMARKET_META[inStoreStats.storeId].colorClass}`}
              />
              <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Sei da {SUPERMARKET_META[inStoreStats.storeId].label}
              </span>
              <span className="text-xs text-slate-600 dark:text-slate-400">
                · ordine: {activeSortLabel}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setSort(
                    sort.key === 'saving' && sort.dir === 'desc'
                      ? { key: 'name', dir: 'asc' }
                      : { key: 'saving', dir: 'desc' }
                  )
                }
                className="min-h-[36px] sm:min-h-[30px] px-3 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white/90 dark:bg-slate-900/90 border border-slate-300 dark:border-slate-700 rounded-xl whitespace-nowrap"
              >
                {sort.key === 'saving' && sort.dir === 'desc'
                  ? 'Ordina per nome (A-Z)'
                  : 'Ordina per risparmio (€)'}
              </button>
              {inStoreStats.listBuyHereCount > 0 && !onlyShoppingList && (
                <button
                  type="button"
                  onClick={() => setOnlyShoppingList(true)}
                  className="min-h-[36px] sm:min-h-[30px] px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-white/90 dark:bg-slate-900/90 border border-emerald-300 dark:border-emerald-500/40 rounded-xl whitespace-nowrap"
                >
                  Solo i {inStoreStats.listBuyHereCount} della lista
                </button>
              )}
            </div>
          </div>

          {shoppingListItems.length > 0 ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-700 dark:text-slate-300">
              <span>
                <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {inStoreStats.listBuyHereCount}
                </strong>{' '}
                {inStoreStats.listBuyHereCount === 1
                  ? 'articolo in lista conviene qui'
                  : 'articoli in lista convengono qui'}
                {inStoreStats.listBuyHereCount > 0 && (
                  <>
                    {' '}
                    · spesa stimata{' '}
                    <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {formatPriceEur(inStoreStats.listBuyHereTotal)}
                    </strong>
                  </>
                )}
              </span>

              {inStoreStats.listSavingVsNextTotal > 0 && (
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300 font-mono tabular-nums">
                  <TrendingDown className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Risparmi {formatPriceEur(inStoreStats.listSavingVsNextTotal)} vs gli altri negozi
                  </span>
                </span>
              )}

              {inStoreStats.listCheaperElsewhereCount > 0 && (
                <span className="text-slate-600 dark:text-slate-400">
                  ({inStoreStats.listCheaperElsewhereCount} altri in lista convengono altrove)
                </span>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-700 dark:text-slate-300">
              <span>
                <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {inStoreStats.catalogBuyHereCount}
                </strong>{' '}
                prodotti in catalogo hanno il miglior prezzo qui (
                <strong className="font-mono tabular-nums">
                  {inStoreStats.catalogStrictWinCount}
                </strong>{' '}
                con confronto verificato).
              </span>
              {inStoreStats.catalogSavingVsNextTotal > 0 && (
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300 font-mono tabular-nums">
                  <TrendingDown className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Risparmio cumulativo {formatPriceEur(inStoreStats.catalogSavingVsNextTotal)}
                  </span>
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {/* ==================== MOBILE PRODUCT CARDS (< 768px) ==================== */}
      <div className="md:hidden space-y-2.5">
        {filteredProducts.length === 0 ? (
          <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2.5">
            <ShoppingBasket className="w-7 h-7 text-slate-400 mx-auto" />
            <p className="font-semibold text-slate-700 dark:text-slate-300">
              Nessun prodotto trovato.
            </p>
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-500/15 rounded-xl"
              >
                Mostra tutti i prodotti
              </button>
            ) : (
              !readOnly && (
                <button
                  type="button"
                  onClick={openNewForm}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white dark:text-slate-950 bg-sky-600 hover:bg-sky-700 dark:bg-sky-400 dark:hover:bg-sky-300 rounded-xl"
                >
                  <Plus className="w-4 h-4" />
                  <span>Aggiungi prodotto</span>
                </button>
              )
            )}
          </div>
        ) : (
          (groupedInStoreProducts.hasSplit
            ? [
                {
                  key: 'in-list',
                  title: `Da prendere qui · nella tua lista (${groupedInStoreProducts.inList.length})`,
                  accent: 'text-emerald-700 dark:text-emerald-300',
                  items: groupedInStoreProducts.inList,
                },
                {
                  key: 'extra',
                  title: `Altri convenienti qui · fuori lista (${groupedInStoreProducts.extraCatalog.length})`,
                  accent: 'text-slate-600 dark:text-slate-400',
                  items: groupedInStoreProducts.extraCatalog,
                },
              ]
            : [
                {
                  key: 'all',
                  title: null as string | null,
                  accent: '',
                  items: filteredProducts,
                },
              ]
          ).map((section) => (
            <div key={section.key} className="space-y-2.5">
              {section.title && (
                <div
                  className={`flex items-center justify-between px-1 pt-2 pb-1 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider ${section.accent}`}
                >
                  <span>{section.title}</span>
                </div>
              )}

              {section.items.map((item) => {
                const best = getBestSupermarkets(item);
                const prices: Array<{ id: SupermarketId; val: number | null }> = [
                  { id: 'ins', val: item.priceIns },
                  { id: 'md', val: item.priceMd },
                  { id: 'conad', val: item.priceConad },
                ];
                const competitorSummary = (() => {
                  if (best.isStrictWin && best.nextBestStoreId && best.nextBestPrice !== null) {
                    return `Risparmi ${formatPriceEur(best.savingVsNextEur)} (-${best.savingVsNextPct}%) vs ${SUPERMARKET_META[best.nextBestStoreId].label} (${formatPriceEur(best.nextBestPrice)})`;
                  }
                  if (best.isTieWithAdvantage && best.nextBestStoreId) {
                    const otherWinners = best.bestIds
                      .filter((id) => id !== bestStoreFilter)
                      .map((id) => SUPERMARKET_META[id].label)
                      .join('/');
                    return `Pari con ${otherWinners || 'altro'} · -${formatPriceEur(best.savingVsNextEur)} vs ${SUPERMARKET_META[best.nextBestStoreId].label}`;
                  }
                  if (best.isAllEqual) {
                    return `Stesso prezzo in ${best.pricedCount} negozi`;
                  }
                  if (best.isSinglePrice) {
                    return 'Unico prezzo salvato · senza confronto';
                  }
                  return null;
                })();

                return (
                  <article
                    key={item.id}
                    className={`rounded-2xl border p-3.5 space-y-3 transition-colors ${
                      item.inShoppingList
                        ? 'bg-white dark:bg-slate-900/90 border-emerald-300/80 dark:border-emerald-500/40'
                        : best.isSinglePrice && bestStoreFilter !== 'all'
                          ? 'bg-slate-50/70 dark:bg-slate-900/50 border-slate-200/80 dark:border-slate-800/80'
                          : 'bg-white dark:bg-slate-900/75 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    {/* Top row: Shopping List Check + Title + Edit/Delete */}
                    <div className="flex items-start gap-2.5">
                      <button
                        type="button"
                        disabled={readOnly || togglingId === item.id}
                        onClick={() => void toggleShoppingList(item)}
                        aria-label={
                          item.inShoppingList
                            ? `Segna ${item.name} come preso / rimuovi dalla lista`
                            : `Aggiungi ${item.name} alla lista da comprare`
                        }
                        className={`min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl border transition-colors shrink-0 ${
                          item.inShoppingList
                            ? 'bg-emerald-50 dark:bg-emerald-500/20 border-emerald-300 dark:border-emerald-500/40 text-emerald-600 dark:text-emerald-400'
                            : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-500'
                        } ${readOnly ? 'opacity-80 cursor-default' : 'active:scale-[0.96]'}`}
                      >
                        <CheckCircle2 className="w-5 h-5" />
                      </button>

                      <div className="min-w-0 flex-1 pt-0.5">
                        <div className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug">
                          {item.name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-0.5">
                          <span className="font-medium text-slate-700 dark:text-slate-300">
                            {item.unit || '1 kg'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{item.category}</span>
                          {item.inShoppingList && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                                In lista
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      {!readOnly && (
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditForm(item)}
                            aria-label={`Modifica ${item.name}`}
                            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDelete(item)}
                            aria-label={`Elimina ${item.name}`}
                            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* 3-Column Supermarket Price Comparison Strip */}
                    <div className="grid grid-cols-3 gap-1.5">
                      {prices.map(({ id, val }) => {
                        const isBest = val !== null && best.bestIds.includes(id);
                        const isActiveStore = bestStoreFilter === id;
                        const meta = SUPERMARKET_META[id];
                        return (
                          <div
                            key={id}
                            className={`rounded-xl border px-2.5 py-2 text-center transition-colors ${
                              isBest && isActiveStore
                                ? 'bg-emerald-100/90 dark:bg-emerald-500/25 border-emerald-400 dark:border-emerald-400/70 ring-1 ring-emerald-500/30'
                                : isBest
                                  ? 'bg-emerald-50/90 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/35'
                                  : isActiveStore
                                    ? 'bg-sky-50/70 dark:bg-sky-950/30 border-sky-300 dark:border-sky-500/40'
                                    : 'bg-slate-50 dark:bg-slate-950/70 border-slate-200/80 dark:border-slate-800'
                            }`}
                          >
                            <div
                              className={`text-[10px] font-bold uppercase tracking-wider ${meta.colorClass}`}
                            >
                              {meta.label}
                            </div>
                            <div
                              className={`text-sm font-mono tabular-nums mt-0.5 inline-flex items-center justify-center gap-0.5 ${
                                val === null
                                  ? 'text-slate-400 dark:text-slate-600'
                                  : isBest
                                    ? 'font-black text-emerald-700 dark:text-emerald-300'
                                    : 'font-semibold text-slate-800 dark:text-slate-200'
                              }`}
                            >
                              {isBest && <Check className="w-3 h-3 shrink-0" />}
                              <span>{val !== null ? formatPriceEur(val) : '—'}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Savings Comparison & Notes */}
                    {(competitorSummary || item.notes) && (
                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs pt-0.5">
                        {competitorSummary && (
                          <span
                            className={`font-mono tabular-nums ${
                              best.isStrictWin || best.isTieWithAdvantage
                                ? 'font-semibold text-emerald-700 dark:text-emerald-300'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {competitorSummary}
                          </span>
                        )}
                        {item.notes && (
                          <span className="text-slate-600 dark:text-slate-400 leading-snug">
                            {item.notes}
                          </span>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          ))
        )}
      </div>

      {/* ==================== DESKTOP COMPARISON TABLE (>= 768px) ==================== */}
      <div className="hidden md:block bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-950/70 text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-3 py-2.5 font-medium w-10 text-center">Lista</th>
                <SortableTh
                  sortKey="name"
                  currentSort={sort}
                  onSort={(k) => setSort((prev) => toggleSort(prev, k, 'asc'))}
                  className="px-3 py-2.5 font-medium"
                >
                  Prodotto
                </SortableTh>
                <SortableTh
                  sortKey="category"
                  currentSort={sort}
                  onSort={(k) => setSort((prev) => toggleSort(prev, k, 'asc'))}
                  className="px-3 py-2.5 font-medium"
                >
                  Categoria
                </SortableTh>
                <SortableTh
                  sortKey="ins"
                  currentSort={sort}
                  onSort={(k) => setSort((prev) => toggleSort(prev, k, 'asc'))}
                  align="right"
                  className={`px-3 py-2.5 font-medium text-right text-amber-700 dark:text-amber-300 ${
                    bestStoreFilter === 'ins' ? 'bg-amber-50/70 dark:bg-amber-950/30' : ''
                  }`}
                >
                  IN&apos;S
                </SortableTh>
                <SortableTh
                  sortKey="md"
                  currentSort={sort}
                  onSort={(k) => setSort((prev) => toggleSort(prev, k, 'asc'))}
                  align="right"
                  className={`px-3 py-2.5 font-medium text-right text-sky-700 dark:text-sky-300 ${
                    bestStoreFilter === 'md' ? 'bg-sky-50/70 dark:bg-sky-950/30' : ''
                  }`}
                >
                  MD
                </SortableTh>
                <SortableTh
                  sortKey="conad"
                  currentSort={sort}
                  onSort={(k) => setSort((prev) => toggleSort(prev, k, 'asc'))}
                  align="right"
                  className={`px-3 py-2.5 font-medium text-right text-rose-700 dark:text-rose-300 ${
                    bestStoreFilter === 'conad' ? 'bg-rose-50/70 dark:bg-rose-950/30' : ''
                  }`}
                >
                  CONAD
                </SortableTh>
                <SortableTh
                  sortKey="saving"
                  currentSort={sort}
                  onSort={(k) => setSort((prev) => toggleSort(prev, k, 'desc'))}
                  className="px-3 py-2.5 font-medium"
                >
                  {bestStoreFilter !== 'all' ? 'Convenienza qui' : 'Migliore'}
                </SortableTh>
                {!readOnly && <th className="px-3 py-2.5 font-medium text-right">Azioni</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/70">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td
                    colSpan={readOnly ? 7 : 8}
                    className="px-4 py-8 text-center text-slate-500 dark:text-slate-400 space-y-2"
                  >
                    <p>Nessun prodotto alimentare ancora inserito o trovato.</p>
                    {!readOnly && products.length === 0 && (
                      <p className="text-[11px] text-slate-500">
                        Clicca{' '}
                        <strong className="text-sky-700 dark:text-sky-300">
                          &quot;Aggiungi prodotto&quot;
                        </strong>{' '}
                        per inserire il primo alimento con i prezzi di IN&apos;S, MD e CONAD.
                      </p>
                    )}
                  </td>
                </tr>
              ) : (
                filteredProducts.map((item, idx) => {
                  const best = getBestSupermarkets(item);
                  const showListHeader = groupedInStoreProducts.hasSplit && idx === 0;
                  const showCatalogDivider =
                    groupedInStoreProducts.hasSplit &&
                    idx > 0 &&
                    filteredProducts[idx - 1].inShoppingList &&
                    !item.inShoppingList;

                  const renderPriceCell = (sid: SupermarketId, val: number | null) => {
                    const isBest = val !== null && best.bestIds.includes(sid);
                    const isActiveCol = bestStoreFilter === sid;
                    return (
                      <td
                        className={`px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap ${
                          isActiveCol ? 'bg-slate-50/80 dark:bg-slate-800/35' : ''
                        }`}
                      >
                        {val !== null ? (
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded ${
                              isBest
                                ? 'bg-emerald-50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold border border-emerald-200 dark:border-emerald-500/35'
                                : 'text-slate-800 dark:text-slate-200'
                            }`}
                          >
                            {isBest && <Check className="w-3 h-3" />}
                            {formatPriceEur(val)}
                          </span>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-600">—</span>
                        )}
                      </td>
                    );
                  };

                  return (
                    <React.Fragment key={item.id}>
                      {showListHeader && (
                        <tr className="bg-emerald-50/60 dark:bg-emerald-950/25">
                          <td
                            colSpan={readOnly ? 7 : 8}
                            className="px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300"
                          >
                            Da prendere qui · nella tua lista ({groupedInStoreProducts.inList.length})
                          </td>
                        </tr>
                      )}
                      {showCatalogDivider && (
                        <tr className="bg-slate-100/80 dark:bg-slate-950/60">
                          <td
                            colSpan={readOnly ? 7 : 8}
                            className="px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400"
                          >
                            Altri convenienti da {bestStoreFilter !== 'all' ? SUPERMARKET_META[bestStoreFilter].label : ''} · fuori lista ({groupedInStoreProducts.extraCatalog.length})
                          </td>
                        </tr>
                      )}
                      <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                        <td className="px-3 py-2.5 text-center">
                          <button
                            type="button"
                            disabled={readOnly || togglingId === item.id}
                            onClick={() => void toggleShoppingList(item)}
                            title={
                              readOnly
                                ? 'Accedi con Google per modificare la lista'
                                : item.inShoppingList
                                  ? 'Segna come preso / rimuovi dalla lista'
                                  : 'Aggiungi alla lista da comprare'
                            }
                            className={`p-1.5 rounded-lg transition-colors ${
                              readOnly ? 'cursor-default opacity-80' : ''
                            } ${
                              item.inShoppingList
                                ? readOnly
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/15'
                                : readOnly
                                  ? 'text-slate-400 dark:text-slate-600'
                                  : 'text-slate-400 dark:text-slate-600 hover:text-slate-700 dark:hover:text-slate-300'
                            }`}
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {item.name}{' '}
                            <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                              ({item.unit})
                            </span>
                          </div>
                          {item.notes && (
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {item.notes}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-slate-600 dark:text-slate-400">
                          {item.category}
                        </td>
                        {renderPriceCell('ins', item.priceIns)}
                        {renderPriceCell('md', item.priceMd)}
                        {renderPriceCell('conad', item.priceConad)}
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          {best.bestIds.length > 0 ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {bestStoreFilter === 'all' &&
                                best.bestIds.map((id) => (
                                  <span
                                    key={id}
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${SUPERMARKET_META[id].badgeClass}`}
                                  >
                                    {SUPERMARKET_META[id].label}
                                  </span>
                                ))}
                              {best.isStrictWin && best.nextBestStoreId ? (
                                <span className="text-[11px] font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
                                  -{formatPriceEur(best.savingVsNextEur)} (-{best.savingVsNextPct}%) vs{' '}
                                  {SUPERMARKET_META[best.nextBestStoreId].label}
                                </span>
                              ) : best.isTieWithAdvantage && best.nextBestStoreId ? (
                                <span className="text-[11px] font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                                  Pari · -{formatPriceEur(best.savingVsNextEur)} vs{' '}
                                  {SUPERMARKET_META[best.nextBestStoreId].label}
                                </span>
                              ) : best.isAllEqual ? (
                                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                  Prezzo identico
                                </span>
                              ) : (
                                <span className="text-[11px] text-slate-400 dark:text-slate-500">
                                  Solo 1 prezzo
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400 dark:text-slate-600">—</span>
                          )}
                        </td>
                        {!readOnly && (
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditForm(item)}
                                aria-label={`Modifica ${item.name}`}
                                className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setPendingDelete(item)}
                                aria-label={`Elimina ${item.name}`}
                                className="p-1.5 text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ==================== BOTTOM SHEET / MODAL: AGGIUNGI O MODIFICA PRODOTTO ==================== */}
      {showForm && !readOnly && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-sm sm:p-4">
          <form
            onSubmit={handleSubmit}
            className="w-full sm:max-w-2xl max-h-[90dvh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-2.5 sm:hidden shrink-0" />
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                {editingId ? 'Modifica prodotto alimentare' : 'Nuovo prodotto alimentare'}
              </h3>
              <button
                type="button"
                onClick={closeForm}
                className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] inline-flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 rounded-xl"
                aria-label="Chiudi modale prodotto"
              >
                <X className="w-5 h-5 sm:w-4 sm:h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 sm:col-span-2">
                  <span className="text-slate-600 dark:text-slate-400 font-medium">
                    Nome prodotto *
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    placeholder="Es. Biscotti, Latte, Zucchine, Pasta..."
                    value={name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-slate-600 dark:text-slate-400 font-medium flex items-center justify-between gap-2">
                    <span>Categoria</span>
                    {categoryAutoDetected && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-300">
                        <Sparkles className="w-3 h-3" />
                        Auto
                      </span>
                    )}
                  </span>
                  <select
                    value={category}
                    onChange={(e) => {
                      setCategory(e.target.value);
                      setCategoryManuallyPicked(true);
                      setCategoryAutoDetected(false);
                    }}
                    className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-sky-500"
                  >
                    {categoriesPresent.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-slate-600 dark:text-slate-400 font-medium">
                    Formato / Quantità
                  </span>
                  <input
                    type="text"
                    maxLength={80}
                    placeholder="Es. 1 kg, 1 L, 1 pz"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                  />
                </label>
              </div>

              {/* 3-Column Supermarket Price Inputs */}
              <div className="space-y-1.5">
                <div className="text-slate-600 dark:text-slate-400 font-medium">
                  Prezzi (€{unit.trim() === '1 kg' ? '/kg' : ''}) — lascia vuoto se assente
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <label className="space-y-1">
                    <span className="block text-[11px] text-amber-700 dark:text-amber-300 font-bold">
                      IN&apos;S (€)
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="2,79"
                      value={priceIns}
                      onChange={(e) => setPriceIns(e.target.value)}
                      className="w-full min-h-[44px] sm:min-h-0 px-2.5 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-amber-300 dark:border-amber-500/35 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-500"
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="block text-[11px] text-sky-700 dark:text-sky-300 font-bold">
                      MD (€)
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="2,49"
                      value={priceMd}
                      onChange={(e) => setPriceMd(e.target.value)}
                      className="w-full min-h-[44px] sm:min-h-0 px-2.5 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-sky-300 dark:border-sky-500/35 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="block text-[11px] text-rose-700 dark:text-rose-300 font-bold">
                      CONAD (€)
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="3,45"
                      value={priceConad}
                      onChange={(e) => setPriceConad(e.target.value)}
                      className="w-full min-h-[44px] sm:min-h-0 px-2.5 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-rose-300 dark:border-rose-500/35 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-rose-500"
                    />
                  </label>
                </div>
              </div>

              <label className="block space-y-1">
                <span className="text-slate-600 dark:text-slate-400 font-medium">
                  Note / Marca preferita
                </span>
                <input
                  type="text"
                  maxLength={240}
                  placeholder="Es. Marca Granarolo, spesso in offerta..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                />
              </label>

              <label className="flex items-center gap-3 min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={inShoppingList}
                  onChange={(e) => setInShoppingList(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 accent-emerald-600 dark:accent-emerald-400"
                />
                <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                  Includi nella lista da comprare
                </span>
              </label>
            </div>

            <div className="px-4 sm:px-5 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:pb-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={closeForm}
                className="flex-1 sm:flex-none min-h-[44px] sm:min-h-[38px] px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-xl"
              >
                Annulla
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 sm:flex-none min-h-[44px] sm:min-h-[38px] px-5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 dark:text-slate-950 dark:bg-emerald-400 dark:hover:bg-emerald-300 rounded-xl disabled:opacity-60"
              >
                {saving ? 'Salvataggio...' : editingId ? 'Salva modifiche' : 'Salva prodotto'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL / BOTTOM SHEET: ELIMINA PRODOTTO ==================== */}
      {pendingDelete && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-sm sm:p-4">
          <div className="w-full sm:max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-t-3xl sm:rounded-2xl shadow-2xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5 space-y-4">
            <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto -mt-1 sm:hidden" />
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-rose-100 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Eliminare {pendingDelete.name}?
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Verrà rimosso dalla tua lista spesa su Firebase.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setPendingDelete(null)}
                className="flex-1 sm:flex-none min-h-[44px] sm:min-h-[36px] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl"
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
          </div>
        </div>
      )}
    </div>
  );
}
