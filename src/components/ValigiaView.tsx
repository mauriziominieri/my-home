import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Copy,
  Layers,
  LayoutGrid,
  List,
  Luggage,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Settings,
  Snowflake,
  Sparkles,
  Sun,
  Tag,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { triggerHaptic } from '../utils/haptics';
import {
  compareValigiaCategories,
  compareValigiaSeasons,
  createValigiaItemId,
  doesItemBelongToSuitcase,
  formatValigiaChecklistText,
  guessValigiaCategory,
  guessValigiaSeason,
  INITIAL_VALIGIA_ITEMS,
  parseValigiaBulkText,
  VALIGIA_CATEGORIES,
  VALIGIA_CATEGORY_META,
  VALIGIA_SEASON_META,
  VALIGIA_SEASONS,
  ValigiaCategory,
  ValigiaItem,
  ValigiaSeason,
  ValigiaSortKey,
  ValigiaSuitcaseFilter,
} from '../utils/valigiaStore';
import { SwipeableSheet } from './SwipeableSheet';

type StatusFilter = 'all' | 'pending' | 'packed';
type ScopeFilter = 'all' | ValigiaSeason;
type ValigiaLayoutMode = 'list' | 'grid';
type SortDir = 'asc' | 'desc';

interface ValigiaPrefs {
  suitcase: ValigiaSuitcaseFilter;
  sortKey: ValigiaSortKey;
  sortDir: SortDir;
  layoutMode: ValigiaLayoutMode;
  groupByCategory: boolean;
  showSeasonBadge: boolean;
  showCategoryBadge: boolean;
  returnMode: boolean;
}

const PREFS_STORAGE_KEY = 'myhome_valigia_prefs_v1';

const DEFAULT_PREFS: ValigiaPrefs = {
  suitcase: 'estiva',
  sortKey: 'categoria',
  sortDir: 'asc',
  layoutMode: 'list',
  groupByCategory: false,
  showSeasonBadge: true,
  showCategoryBadge: true,
  returnMode: false,
};

const SORT_CRITERIA: ReadonlyArray<{
  key: ValigiaSortKey;
  label: string;
  shortLabel: string;
  defaultDir: SortDir;
  ascLabel: string;
  descLabel: string;
}> = [
  {
    key: 'categoria',
    label: 'Categoria',
    shortLabel: 'Categoria',
    defaultDir: 'asc',
    ascLabel: 'Ordine',
    descLabel: 'Inverso',
  },
  {
    key: 'titolo',
    label: 'Nome articolo',
    shortLabel: 'Nome',
    defaultDir: 'asc',
    ascLabel: 'A → Z',
    descLabel: 'Z → A',
  },
  {
    key: 'stagione',
    label: 'Stagione',
    shortLabel: 'Stagione',
    defaultDir: 'asc',
    ascLabel: 'Base prima',
    descLabel: 'Stagionali prima',
  },
  {
    key: 'ordine',
    label: 'Ordine lista',
    shortLabel: 'Originale',
    defaultDir: 'asc',
    ascLabel: 'Standard',
    descLabel: 'Inverso',
  },
];

const SUITCASE_OPTIONS: ReadonlyArray<{
  id: ValigiaSuitcaseFilter;
  title: string;
  shortTitle: string;
  subtitle: string;
}> = [
  {
    id: 'estiva',
    title: 'Valigia Estiva',
    shortTitle: 'Estiva',
    subtitle: 'Include capi estivi e tutti gli oggetti base',
  },
  {
    id: 'invernale',
    title: 'Valigia Invernale',
    shortTitle: 'Invernale',
    subtitle: 'Include capi invernali e tutti gli oggetti base',
  },
  {
    id: 'tutte',
    title: 'Tutte le valigie',
    shortTitle: 'Tutte',
    subtitle: 'Mostra base, estivi e invernali insieme',
  },
];

const PACK_SPARK_ANGLES = [0, 60, 120, 180, 240, 300];
const UNPACK_SPARK_ANGLES = [35, 145, 215, 325];

function loadValigiaPrefs(): ValigiaPrefs {
  if (typeof window === 'undefined') return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<ValigiaPrefs>;
    const suitcase: ValigiaSuitcaseFilter =
      parsed.suitcase === 'estiva' || parsed.suitcase === 'invernale' || parsed.suitcase === 'tutte'
        ? parsed.suitcase
        : DEFAULT_PREFS.suitcase;
    const sortKey: ValigiaSortKey =
      parsed.sortKey === 'categoria' ||
      parsed.sortKey === 'titolo' ||
      parsed.sortKey === 'stagione' ||
      parsed.sortKey === 'ordine'
        ? parsed.sortKey
        : DEFAULT_PREFS.sortKey;
    const sortDir: SortDir =
      parsed.sortDir === 'asc' || parsed.sortDir === 'desc' ? parsed.sortDir : DEFAULT_PREFS.sortDir;
    const layoutMode: ValigiaLayoutMode =
      parsed.layoutMode === 'list' || parsed.layoutMode === 'grid'
        ? parsed.layoutMode
        : DEFAULT_PREFS.layoutMode;
    return {
      suitcase,
      sortKey,
      sortDir,
      layoutMode,
      groupByCategory:
        typeof parsed.groupByCategory === 'boolean'
          ? parsed.groupByCategory
          : DEFAULT_PREFS.groupByCategory,
      showSeasonBadge:
        typeof parsed.showSeasonBadge === 'boolean'
          ? parsed.showSeasonBadge
          : DEFAULT_PREFS.showSeasonBadge,
      showCategoryBadge:
        typeof parsed.showCategoryBadge === 'boolean'
          ? parsed.showCategoryBadge
          : DEFAULT_PREFS.showCategoryBadge,
      returnMode:
        typeof parsed.returnMode === 'boolean' ? parsed.returnMode : DEFAULT_PREFS.returnMode,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function saveValigiaPrefs(prefs: ValigiaPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage quota errors
  }
}

function renderSeasonIcon(season: ValigiaSeason | ValigiaSuitcaseFilter, className = 'w-3.5 h-3.5') {
  if (season === 'estiva') return <Sun className={className} />;
  if (season === 'invernale') return <Snowflake className={className} />;
  if (season === 'base') return <Layers className={className} />;
  return <Luggage className={className} />;
}

interface ValigiaViewProps {
  items: ValigiaItem[];
  readOnly?: boolean;
  onSignIn?: () => void;
  onSaveItems: (nextItems: ValigiaItem[]) => Promise<void>;
}

interface EditorState {
  id: string;
  title: string;
  category: ValigiaCategory;
  season: ValigiaSeason;
  notes: string;
  packed: boolean;
}

interface ToggleAnimState {
  dir: 'pack' | 'unpack';
  seq: number;
}

export const ValigiaView: React.FC<ValigiaViewProps> = ({
  items,
  readOnly = false,
  onSignIn,
  onSaveItems,
}) => {
  // Optimistic local mirror so rapid checkbox taps never overwrite each other
  const [localItems, setLocalItems] = useState<ValigiaItem[]>(items);
  const localItemsRef = useRef<ValigiaItem[]>(items);

  useEffect(() => {
    setLocalItems(items);
    localItemsRef.current = items;
  }, [items]);

  const [prefs, setPrefs] = useState<ValigiaPrefs>(() => loadValigiaPrefs());

  function updatePrefs(patch: Partial<ValigiaPrefs>) {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      saveValigiaPrefs(next);
      return next;
    });
  }

  const [newTitle, setNewTitle] = useState('');
  const [newCategoryManual, setNewCategoryManual] = useState<ValigiaCategory | null>(null);
  const [newSeasonManual, setNewSeasonManual] = useState<ValigiaSeason | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<ValigiaCategory | 'all'>('all');
  const [pendingOpen, setPendingOpen] = useState(true);
  const [packedOpen, setPackedOpen] = useState(true);

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    kind: 'ok' | 'err' | 'pack' | 'unpack';
    text: string;
    seq: number;
  } | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);
  const feedbackSeqRef = useRef(0);

  // Expressive toggle animations + brief hold in original section so user watches the animation before it moves
  const [animMap, setAnimMap] = useState<Record<string, ToggleAnimState>>({});
  const [heldBucketMap, setHeldBucketMap] = useState<Record<string, boolean>>({});
  const animTimersRef = useRef<Record<string, number>>({});
  const holdTimersRef = useRef<Record<string, number>>({});
  const animSeqRef = useRef(0);

  const [suitcasePickerOpen, setSuitcasePickerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirmUncheckScope, setConfirmUncheckScope] = useState<'none' | 'active' | 'all'>('none');
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');

  const [editor, setEditor] = useState<EditorState | null>(null);
  const [confirmDeleteInEditor, setConfirmDeleteInEditor] = useState(false);

  useEffect(() => {
    const animTimers = animTimersRef.current;
    const holdTimers = holdTimersRef.current;
    return () => {
      if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
      Object.values(animTimers).forEach((t) => window.clearTimeout(t));
      Object.values(holdTimers).forEach((t) => window.clearTimeout(t));
    };
  }, []);

  // Reset scopeFilter if incompatible with newly chosen suitcase
  useEffect(() => {
    if (prefs.suitcase === 'estiva' && scopeFilter === 'invernale') {
      setScopeFilter('all');
    } else if (prefs.suitcase === 'invernale' && scopeFilter === 'estiva') {
      setScopeFilter('all');
    }
  }, [prefs.suitcase, scopeFilter]);

  function showFeedback(text: string, kind: 'ok' | 'err' | 'pack' | 'unpack' = 'ok', durationMs = 2400) {
    if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
    feedbackSeqRef.current += 1;
    setFeedback({ kind, text, seq: feedbackSeqRef.current });
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedback(null);
      feedbackTimerRef.current = null;
    }, durationMs);
  }

  async function commitItems(next: ValigiaItem[], okMessage?: string) {
    if (readOnly) return;
    const prev = localItemsRef.current;
    localItemsRef.current = next;
    setLocalItems(next);
    setSaving(true);
    try {
      await onSaveItems(next);
      if (okMessage) showFeedback(okMessage, 'ok');
    } catch (err) {
      localItemsRef.current = prev;
      setLocalItems(prev);
      showFeedback(
        err instanceof Error ? err.message : 'Errore nel salvataggio della valigia.',
        'err',
        3200
      );
    } finally {
      setSaving(false);
    }
  }

  const guessedNewCategory = useMemo(
    () => (newTitle.trim() ? guessValigiaCategory(newTitle) : 'altro'),
    [newTitle]
  );
  const guessedNewSeason = useMemo(() => {
    if (!newTitle.trim()) {
      return prefs.suitcase === 'tutte' ? 'base' : 'base';
    }
    const guessed = guessValigiaSeason(newTitle, newCategoryManual ?? guessedNewCategory);
    return guessed;
  }, [newTitle, newCategoryManual, guessedNewCategory, prefs.suitcase]);

  const effectiveNewCategory = newCategoryManual ?? guessedNewCategory;
  const effectiveNewSeason = newSeasonManual ?? guessedNewSeason;

  const originalIndexById = useMemo(() => {
    const map = new Map<string, number>();
    localItems.forEach((item, idx) => map.set(item.id, idx));
    return map;
  }, [localItems]);

  // Global counts per suitcase (for picker badges)
  const suitcaseCounts = useMemo(() => {
    const estivaItems = localItems.filter((i) => doesItemBelongToSuitcase(i, 'estiva'));
    const invernaleItems = localItems.filter((i) => doesItemBelongToSuitcase(i, 'invernale'));
    const baseItems = localItems.filter((i) => i.season === 'base');
    return {
      baseTotal: baseItems.length,
      estiva: {
        total: estivaItems.length,
        packed: estivaItems.filter((i) => i.packed).length,
        pending: estivaItems.filter((i) => !i.packed).length,
      },
      invernale: {
        total: invernaleItems.length,
        packed: invernaleItems.filter((i) => i.packed).length,
        pending: invernaleItems.filter((i) => !i.packed).length,
      },
      tutte: {
        total: localItems.length,
        packed: localItems.filter((i) => i.packed).length,
        pending: localItems.filter((i) => !i.packed).length,
      },
    };
  }, [localItems]);

  // Items belonging to active suitcase
  const suitcaseItems = useMemo(
    () => localItems.filter((item) => doesItemBelongToSuitcase(item, prefs.suitcase)),
    [localItems, prefs.suitcase]
  );

  const stats = useMemo(() => {
    const total = suitcaseItems.length;
    const packedCount = suitcaseItems.filter((i) => i.packed).length;
    const pendingCount = total - packedCount;
    const pct = total > 0 ? Math.round((packedCount / total) * 100) : 0;
    const returnPct = total > 0 ? Math.round((pendingCount / total) * 100) : 0;
    const byCategory = new Map<ValigiaCategory, { total: number; pending: number; packed: number }>();
    const bySeason = new Map<ValigiaSeason, { total: number; pending: number; packed: number }>();
    for (const item of suitcaseItems) {
      const currCat = byCategory.get(item.category) || { total: 0, pending: 0, packed: 0 };
      currCat.total += 1;
      if (item.packed) currCat.packed += 1;
      else currCat.pending += 1;
      byCategory.set(item.category, currCat);

      const currS = bySeason.get(item.season) || { total: 0, pending: 0, packed: 0 };
      currS.total += 1;
      if (item.packed) currS.packed += 1;
      else currS.pending += 1;
      bySeason.set(item.season, currS);
    }
    return { total, packedCount, pendingCount, pct, returnPct, byCategory, bySeason };
  }, [suitcaseItems]);

  const activeCategories = useMemo(
    () => VALIGIA_CATEGORIES.filter((cat) => (stats.byCategory.get(cat)?.total || 0) > 0),
    [stats.byCategory]
  );

  const availableScopeFilters = useMemo<ScopeFilter[]>(() => {
    if (prefs.suitcase === 'estiva') return ['all', 'base', 'estiva'];
    if (prefs.suitcase === 'invernale') return ['all', 'base', 'invernale'];
    return ['all', 'base', 'estiva', 'invernale'];
  }, [prefs.suitcase]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const sortComparator = useMemo(() => {
    const mult = prefs.sortDir === 'asc' ? 1 : -1;
    return (a: ValigiaItem, b: ValigiaItem) => {
      if (prefs.sortKey === 'titolo') {
        return a.title.localeCompare(b.title, 'it', { sensitivity: 'base' }) * mult;
      }
      if (prefs.sortKey === 'stagione') {
        const s = compareValigiaSeasons(a.season, b.season) * mult;
        if (s !== 0) return s;
        const c = compareValigiaCategories(a.category, b.category);
        return c !== 0 ? c : a.title.localeCompare(b.title, 'it', { sensitivity: 'base' });
      }
      if (prefs.sortKey === 'ordine') {
        return ((originalIndexById.get(a.id) ?? 0) - (originalIndexById.get(b.id) ?? 0)) * mult;
      }
      // categoria
      const c = compareValigiaCategories(a.category, b.category) * mult;
      return c !== 0 ? c : a.title.localeCompare(b.title, 'it', { sensitivity: 'base' });
    };
  }, [prefs.sortKey, prefs.sortDir, originalIndexById]);

  const filteredItems = useMemo(() => {
    return suitcaseItems.filter((item) => {
      const displayPacked =
        heldBucketMap[item.id] !== undefined ? heldBucketMap[item.id] : item.packed;
      if (statusFilter === 'pending' && displayPacked) return false;
      if (statusFilter === 'packed' && !displayPacked) return false;
      if (scopeFilter !== 'all' && item.season !== scopeFilter) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (normalizedQuery) {
        const catLabel = VALIGIA_CATEGORY_META[item.category].label.toLowerCase();
        const seasonLabel = VALIGIA_SEASON_META[item.season].label.toLowerCase();
        const hay = `${item.title} ${item.notes || ''} ${catLabel} ${seasonLabel}`.toLowerCase();
        if (!hay.includes(normalizedQuery)) return false;
      }
      return true;
    });
  }, [suitcaseItems, heldBucketMap, statusFilter, scopeFilter, categoryFilter, normalizedQuery]);

  const pendingList = useMemo(
    () =>
      filteredItems
        .filter((i) => (heldBucketMap[i.id] !== undefined ? !heldBucketMap[i.id] : !i.packed))
        .sort(sortComparator),
    [filteredItems, heldBucketMap, sortComparator]
  );

  const packedList = useMemo(
    () =>
      filteredItems
        .filter((i) => (heldBucketMap[i.id] !== undefined ? heldBucketMap[i.id] : i.packed))
        .sort(sortComparator),
    [filteredItems, heldBucketMap, sortComparator]
  );

  const missingInitialCount = useMemo(() => {
    const existingKeys = new Set(localItems.map((i) => i.title.trim().toLowerCase()));
    return INITIAL_VALIGIA_ITEMS.filter(
      (init) => !existingKeys.has(init.title.trim().toLowerCase())
    ).length;
  }, [localItems]);

  const activeSettingsBadgeCount =
    (categoryFilter !== 'all' ? 1 : 0) +
    (scopeFilter !== 'all' ? 1 : 0) +
    (statusFilter !== 'all' ? 1 : 0) +
    (prefs.returnMode ? 1 : 0);

  const hasCustomFiltersOrPrefs =
    categoryFilter !== 'all' ||
    scopeFilter !== 'all' ||
    statusFilter !== 'all' ||
    normalizedQuery.length > 0 ||
    prefs.sortKey !== DEFAULT_PREFS.sortKey ||
    prefs.sortDir !== DEFAULT_PREFS.sortDir ||
    prefs.groupByCategory !== DEFAULT_PREFS.groupByCategory;

  const activeSortMeta =
    SORT_CRITERIA.find((c) => c.key === prefs.sortKey) ?? SORT_CRITERIA[0];

  function handleResetFilters() {
    triggerHaptic('light');
    setSearchQuery('');
    setStatusFilter('all');
    setScopeFilter('all');
    setCategoryFilter('all');
    updatePrefs({
      sortKey: DEFAULT_PREFS.sortKey,
      sortDir: DEFAULT_PREFS.sortDir,
      groupByCategory: DEFAULT_PREFS.groupByCategory,
    });
  }

  async function handleToggleItem(id: string) {
    if (readOnly) return;
    const current = localItemsRef.current.find((i) => i.id === id);
    if (!current) return;
    const nextPacked = !current.packed;
    const dir: 'pack' | 'unpack' = nextPacked ? 'pack' : 'unpack';

    triggerHaptic(nextPacked ? 'success' : 'light');

    // Clear previous timers for this item so rapid toggles restart cleanly
    if (animTimersRef.current[id]) window.clearTimeout(animTimersRef.current[id]);
    if (holdTimersRef.current[id]) window.clearTimeout(holdTimersRef.current[id]);

    animSeqRef.current += 1;
    const seq = animSeqRef.current;

    // Hold row briefly in its current section so the user clearly enjoys the full check/uncheck animation
    const prevBucket = current.packed;
    setHeldBucketMap((prev) => ({
      ...prev,
      [id]: prev[id] !== undefined ? prev[id] : prevBucket,
    }));
    setAnimMap((prev) => ({
      ...prev,
      [id]: { dir, seq },
    }));

    animTimersRef.current[id] = window.setTimeout(() => {
      setAnimMap((prev) => {
        if (!prev[id] || prev[id].seq !== seq) return prev;
        const copy = { ...prev };
        delete copy[id];
        return copy;
      });
      delete animTimersRef.current[id];
    }, 620);

    holdTimersRef.current[id] = window.setTimeout(() => {
      setHeldBucketMap((prev) => {
        if (prev[id] === undefined) return prev;
        const copy = { ...prev };
        delete copy[id];
        return copy;
      });
      delete holdTimersRef.current[id];
    }, 430);

    if (nextPacked) {
      showFeedback(
        prefs.returnMode ? `Segnato di nuovo: ${current.title}` : `In valigia: ${current.title}`,
        'pack',
        1800
      );
    } else {
      showFeedback(
        prefs.returnMode
          ? `Controllato per il ritorno: ${current.title}`
          : `Tolto dalla valigia: ${current.title}`,
        'unpack',
        2000
      );
    }

    const next = localItemsRef.current.map((item) =>
      item.id === id ? { ...item, packed: nextPacked } : item
    );
    await commitItems(next);
  }

  async function handleAddSingle(e?: React.FormEvent) {
    e?.preventDefault();
    if (readOnly) return;
    const title = newTitle.trim().slice(0, 120);
    if (!title) return;
    triggerHaptic('medium');
    const item: ValigiaItem = {
      id: createValigiaItemId(),
      title,
      packed: false,
      category: effectiveNewCategory,
      season: effectiveNewSeason,
    };
    setNewTitle('');
    setNewCategoryManual(null);
    setNewSeasonManual(null);
    setPendingOpen(true);
    await commitItems([item, ...localItemsRef.current], `Aggiunto (${VALIGIA_SEASON_META[item.season].shortLabel})`);
  }

  function openEditItem(item: ValigiaItem) {
    triggerHaptic('light');
    setConfirmDeleteInEditor(false);
    setEditor({
      id: item.id,
      title: item.title,
      category: item.category,
      season: item.season,
      notes: item.notes || '',
      packed: item.packed,
    });
  }

  async function handleSaveEditor(e: React.FormEvent) {
    e.preventDefault();
    if (!editor || readOnly) return;
    const title = editor.title.trim().slice(0, 120);
    if (!title) return;
    const notes = editor.notes.trim().slice(0, 200) || undefined;
    const next = localItemsRef.current.map((item) =>
      item.id === editor.id
        ? {
            ...item,
            title,
            category: editor.category,
            season: editor.season,
            packed: editor.packed,
            ...(notes ? { notes } : { notes: undefined }),
          }
        : item
    );
    setEditor(null);
    setConfirmDeleteInEditor(false);
    triggerHaptic('medium');
    await commitItems(next, 'Articolo aggiornato');
  }

  async function handleDeleteEditorItem() {
    if (!editor || readOnly) return;
    const next = localItemsRef.current.filter((item) => item.id !== editor.id);
    setEditor(null);
    setConfirmDeleteInEditor(false);
    triggerHaptic('medium');
    await commitItems(next, 'Articolo rimosso');
  }

  async function handleCopyChecklist() {
    const text = formatValigiaChecklistText(localItemsRef.current, prefs.suitcase);
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        triggerHaptic('success');
        setSettingsOpen(false);
        showFeedback(
          prefs.suitcase === 'tutte'
            ? 'Elenco completo copiato'
            : `Valigia ${prefs.suitcase} copiata`
        );
      } else {
        showFeedback('Copia non disponibile su questo browser', 'err');
      }
    } catch {
      showFeedback('Impossibile copiare negli appunti', 'err');
    }
  }

  async function handleUncheckScope(scope: 'active' | 'all') {
    if (readOnly) return;
    setConfirmUncheckScope('none');
    setSettingsOpen(false);
    triggerHaptic('medium');
    const next = localItemsRef.current.map((item) => {
      if (scope === 'all' || doesItemBelongToSuitcase(item, prefs.suitcase)) {
        return { ...item, packed: false };
      }
      return item;
    });
    await commitItems(
      next,
      scope === 'all' || prefs.suitcase === 'tutte'
        ? 'Tutte le spunte azzerate'
        : `Spunte azzerate per valigia ${prefs.suitcase}`
    );
  }

  async function handleRestoreMissingInitial() {
    if (readOnly) return;
    const existingKeys = new Set(
      localItemsRef.current.map((i) => i.title.trim().toLowerCase())
    );
    const toAdd = INITIAL_VALIGIA_ITEMS.filter(
      (init) => !existingKeys.has(init.title.trim().toLowerCase())
    ).map((item) => ({ ...item, id: createValigiaItemId() }));
    setSettingsOpen(false);
    if (toAdd.length === 0) {
      showFeedback('Nessun articolo iniziale mancante');
      return;
    }
    triggerHaptic('medium');
    await commitItems(
      [...localItemsRef.current, ...toAdd],
      `Ripristinati ${toAdd.length} articoli`
    );
  }

  async function handleBulkImport() {
    if (readOnly) return;
    const defaultSeason: ValigiaSeason =
      prefs.suitcase === 'tutte' ? 'base' : prefs.suitcase;
    const parsed = parseValigiaBulkText(bulkText, defaultSeason);
    if (parsed.length === 0) {
      showFeedback('Incolla almeno una riga valida', 'err');
      return;
    }
    const existingTitles = new Set(
      localItemsRef.current.map((i) => i.title.trim().toLowerCase())
    );
    const additions: ValigiaItem[] = [];
    for (const row of parsed) {
      const key = row.title.trim().toLowerCase();
      if (existingTitles.has(key)) continue;
      existingTitles.add(key);
      additions.push({ ...row, id: createValigiaItemId() });
    }
    setBulkOpen(false);
    setBulkText('');
    if (additions.length === 0) {
      showFeedback('Tutti gli articoli sono già presenti');
      return;
    }
    triggerHaptic('medium');
    await commitItems(
      [...additions, ...localItemsRef.current],
      `Aggiunti ${additions.length} ${additions.length === 1 ? 'articolo' : 'articoli'}`
    );
  }

  function renderItemCard(item: ValigiaItem) {
    const catMeta = VALIGIA_CATEGORY_META[item.category];
    const seasonMeta = VALIGIA_SEASON_META[item.season];
    const anim = animMap[item.id];
    const isPackAnim = anim?.dir === 'pack';
    const isUnpackAnim = anim?.dir === 'unpack';
    const isCompactGrid = prefs.layoutMode === 'grid';

    const rowAnimClass = isPackAnim
      ? 'animate-valigia-row-pack-flash'
      : isUnpackAnim
        ? 'animate-valigia-row-unpack-flash'
        : '';

    const cardBorderClass = item.packed
      ? prefs.returnMode
        ? 'border-amber-300/80 dark:border-amber-500/35 bg-amber-50/45 dark:bg-amber-950/20 hover:border-amber-400/90'
        : 'border-emerald-200/80 dark:border-emerald-500/25 bg-emerald-50/45 dark:bg-emerald-950/20'
      : 'border-slate-200/90 dark:border-spesa-border-strong/85 bg-white dark:bg-spesa-card hover:border-sky-300/80 dark:hover:border-sky-500/40 shadow-[0_1px_4px_-1px_rgba(15,23,42,0.05)]';

    return (
      <div
        key={item.id}
        className={`relative group flex items-start gap-2.5 ${
          isCompactGrid ? 'p-2.5 flex-col gap-2' : 'px-3 py-2.5'
        } rounded-2xl border transition-colors duration-200 ${cardBorderClass} ${rowAnimClass}`}
      >
        <div
          className={`flex items-start gap-2.5 w-full min-w-0 ${
            isCompactGrid ? 'justify-between' : ''
          }`}
        >
          {/* Animated Checkbox + Particle/Ring Burst */}
          <div className="relative shrink-0 mt-0.5 w-6 h-6">
            {anim && isPackAnim && (
              <span
                key={`ring-p-${anim.seq}`}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-full border-2 border-emerald-400 animate-valigia-pack-ring"
              />
            )}
            {anim && isUnpackAnim && (
              <span
                key={`ring-u-${anim.seq}`}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-full border-2 border-amber-400 animate-valigia-unpack-ring"
              />
            )}
            {anim && isPackAnim &&
              PACK_SPARK_ANGLES.map((angle) => (
                <span
                  key={`sp-p-${anim.seq}-${angle}`}
                  aria-hidden="true"
                  style={{ '--spark-angle': `${angle}deg` } as React.CSSProperties}
                  className="pointer-events-none absolute left-1/2 top-1/2 -ml-[2px] -mt-[4px] w-[4px] h-[8px] rounded-full bg-gradient-to-t from-emerald-400 to-teal-300 animate-valigia-spark-burst"
                />
              ))}
            {anim && isUnpackAnim &&
              UNPACK_SPARK_ANGLES.map((angle) => (
                <span
                  key={`sp-u-${anim.seq}-${angle}`}
                  aria-hidden="true"
                  style={{ '--spark-angle': `${angle}deg` } as React.CSSProperties}
                  className="pointer-events-none absolute left-1/2 top-1/2 -ml-[2.5px] -mt-[2.5px] w-[5px] h-[5px] rounded-full bg-amber-400 animate-valigia-spark-burst"
                />
              ))}

            <button
              key={anim ? `cb-${anim.seq}` : 'cb-static'}
              type="button"
              disabled={readOnly}
              onClick={() => void handleToggleItem(item.id)}
              aria-label={
                item.packed
                  ? `Segna "${item.title}" da controllare / togli spunta`
                  : `Segna "${item.title}" in valigia`
              }
              className={`relative z-10 w-6 h-6 rounded-full border-[1.75px] inline-flex items-center justify-center transition-colors duration-200 active:scale-90 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${
                item.packed
                  ? prefs.returnMode
                    ? 'bg-amber-500 border-amber-500 text-white shadow-[0_2px_7px_-1px_rgba(245,158,11,0.5)]'
                    : 'bg-emerald-500 border-emerald-500 text-white shadow-[0_2px_7px_-1px_rgba(16,185,129,0.5)]'
                  : 'border-slate-300 dark:border-stone-500 bg-white dark:bg-spesa-subtle hover:border-sky-500 dark:hover:border-sky-400'
              } ${
                isPackAnim
                  ? 'animate-valigia-pack-pop'
                  : isUnpackAnim
                    ? 'animate-valigia-unpack-wobble'
                    : ''
              }`}
            >
              {item.packed ? (
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  className="w-3.5 h-3.5"
                  aria-hidden="true"
                >
                  <path
                    d="M5 13l4 4L19 7"
                    stroke="currentColor"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className={isPackAnim ? 'animate-valigia-check-draw' : ''}
                  />
                </svg>
              ) : isUnpackAnim ? (
                <Undo2 className="w-3 h-3 text-amber-600 dark:text-amber-400 stroke-[2.5]" />
              ) : null}
            </button>
          </div>

          {!isCompactGrid && (
            <button
              type="button"
              disabled={readOnly}
              onClick={() => void handleToggleItem(item.id)}
              className="min-w-0 flex-1 text-left cursor-pointer disabled:cursor-default"
            >
              <div
                className={`text-[14px] font-semibold leading-snug break-words transition-all duration-200 ${
                  item.packed
                    ? prefs.returnMode
                      ? 'text-slate-900 dark:text-stone-100'
                      : 'line-through text-slate-500 dark:text-stone-400'
                    : prefs.returnMode
                      ? 'line-through text-slate-500 dark:text-stone-400'
                      : 'text-slate-900 dark:text-stone-100'
                }`}
              >
                {item.title}
              </div>
              {(prefs.showCategoryBadge || prefs.showSeasonBadge || item.notes) && (
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  {prefs.showCategoryBadge && (
                    <span
                      className={`inline-flex items-center px-1.5 py-0.5 rounded-md border text-[10px] font-semibold leading-none ${
                        item.packed && !prefs.returnMode
                          ? 'bg-slate-100/80 dark:bg-spesa-subtle border-slate-200/80 dark:border-spesa-border text-slate-500 dark:text-stone-400'
                          : catMeta.badgeClass
                      }`}
                    >
                      {catMeta.shortLabel}
                    </span>
                  )}
                  {prefs.showSeasonBadge && (
                    <span
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[10px] font-semibold leading-none ${
                        item.packed && !prefs.returnMode
                          ? 'bg-slate-100/80 dark:bg-spesa-subtle border-slate-200/80 dark:border-spesa-border text-slate-500 dark:text-stone-400'
                          : seasonMeta.badgeClass
                      }`}
                    >
                      {renderSeasonIcon(item.season, 'w-2.5 h-2.5 shrink-0')}
                      <span>{seasonMeta.shortLabel}</span>
                    </span>
                  )}
                  {item.notes && (
                    <span className="text-[11.5px] text-slate-500 dark:text-stone-400 truncate max-w-full">
                      {item.notes}
                    </span>
                  )}
                </div>
              )}
            </button>
          )}

          {!readOnly && (
            <button
              type="button"
              onClick={() => openEditItem(item)}
              aria-label={`Modifica ${item.title}`}
              title="Modifica"
              className="mt-0.5 w-7 h-7 rounded-lg inline-flex items-center justify-center text-slate-400 dark:text-stone-400 hover:text-slate-700 dark:hover:text-stone-100 hover:bg-slate-100 dark:hover:bg-spesa-subtle shrink-0 active:scale-95 transition-all cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {isCompactGrid && (
          <button
            type="button"
            disabled={readOnly}
            onClick={() => void handleToggleItem(item.id)}
            className="w-full min-w-0 text-left flex-1 flex flex-col justify-between gap-1.5 cursor-pointer disabled:cursor-default"
          >
            <div
              className={`text-[13px] font-semibold leading-tight break-words transition-all duration-200 ${
                item.packed
                  ? prefs.returnMode
                    ? 'text-slate-900 dark:text-stone-100'
                    : 'line-through text-slate-500 dark:text-stone-400'
                  : prefs.returnMode
                    ? 'line-through text-slate-500 dark:text-stone-400'
                    : 'text-slate-900 dark:text-stone-100'
              }`}
            >
              {item.title}
            </div>
            {(prefs.showCategoryBadge || prefs.showSeasonBadge) && (
              <div className="flex flex-wrap items-center gap-1">
                {prefs.showCategoryBadge && (
                  <span
                    className={`inline-flex items-center px-1.5 py-0.5 rounded-md border text-[9.5px] font-semibold leading-none ${
                      item.packed && !prefs.returnMode
                        ? 'bg-slate-100/80 dark:bg-spesa-subtle border-slate-200/80 dark:border-spesa-border text-slate-500 dark:text-stone-400'
                        : catMeta.badgeClass
                    }`}
                  >
                    {catMeta.shortLabel}
                  </span>
                )}
                {prefs.showSeasonBadge && (
                  <span
                    className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md border text-[9.5px] font-semibold leading-none ${
                      item.packed && !prefs.returnMode
                        ? 'bg-slate-100/80 dark:bg-spesa-subtle border-slate-200/80 dark:border-spesa-border text-slate-500 dark:text-stone-400'
                        : seasonMeta.badgeClass
                    }`}
                  >
                    {renderSeasonIcon(item.season, 'w-2.5 h-2.5 shrink-0')}
                    <span>{seasonMeta.shortLabel}</span>
                  </span>
                )}
              </div>
            )}
          </button>
        )}
      </div>
    );
  }

  function renderSectionContent(list: ValigiaItem[]) {
    const gridClass =
      prefs.layoutMode === 'grid'
        ? 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2'
        : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2';

    if (!prefs.groupByCategory || categoryFilter !== 'all') {
      return <div className={gridClass}>{list.map(renderItemCard)}</div>;
    }

    const groups = new Map<ValigiaCategory, ValigiaItem[]>();
    for (const item of list) {
      const arr = groups.get(item.category);
      if (arr) arr.push(item);
      else groups.set(item.category, [item]);
    }
    const orderedCats = Array.from(groups.keys()).sort(compareValigiaCategories);
    return (
      <div className="space-y-4">
        {orderedCats.map((cat) => {
          const catItems = groups.get(cat) || [];
          const meta = VALIGIA_CATEGORY_META[cat];
          return (
            <div key={cat} className="space-y-2">
              <div className="flex items-center gap-2 px-0.5">
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-bold leading-none ${meta.badgeClass}`}
                >
                  {meta.label}
                </span>
                <span className="font-mono tabular-nums text-[11px] font-semibold text-slate-400 dark:text-stone-500">
                  {catItems.length}
                </span>
              </div>
              <div className={gridClass}>{catItems.map(renderItemCard)}</div>
            </div>
          );
        })}
      </div>
    );
  }

  const suitcaseBtnClass =
    prefs.suitcase === 'estiva'
      ? 'border-amber-300/85 dark:border-amber-500/40 bg-amber-50/90 dark:bg-amber-500/15 text-amber-800 dark:text-amber-200'
      : prefs.suitcase === 'invernale'
        ? 'border-sky-300/85 dark:border-sky-500/40 bg-sky-50/90 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200'
        : 'border-indigo-300/85 dark:border-indigo-500/40 bg-indigo-50/90 dark:bg-indigo-500/15 text-indigo-800 dark:text-indigo-200';

  const activeSuitcaseLabel =
    prefs.suitcase === 'estiva'
      ? 'Estiva'
      : prefs.suitcase === 'invernale'
        ? 'Invernale'
        : 'Tutte';

  const progressPct = prefs.returnMode ? stats.returnPct : stats.pct;
  const progressDone = prefs.returnMode ? stats.pendingCount : stats.packedCount;

  const pendingSectionNode = pendingList.length > 0 && (
    <section key="pending-sec" className="space-y-2.5">
      <button
        type="button"
        onClick={() => {
          triggerHaptic('selection');
          setPendingOpen((v) => !v);
        }}
        className="w-full flex items-center justify-between pb-1.5 border-b border-slate-200/90 dark:border-spesa-border cursor-pointer"
      >
        <span
          className={`inline-flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider ${
            prefs.returnMode
              ? 'text-emerald-700 dark:text-emerald-300'
              : 'text-sky-700 dark:text-sky-300'
          }`}
        >
          <span>
            {prefs.returnMode ? 'Controllati / Svuotati' : 'Da mettere in valigia'}
          </span>
          <span
            className={`font-mono tabular-nums text-[11px] px-1.5 py-0.5 rounded-md ${
              prefs.returnMode
                ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                : 'bg-sky-500/12 text-sky-700 dark:text-sky-300'
            }`}
          >
            {pendingList.length}
          </span>
        </span>
        {pendingOpen ? (
          <ChevronUp className="w-4 h-4 text-slate-400" />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-400" />
        )}
      </button>
      {pendingOpen && renderSectionContent(pendingList)}
    </section>
  );

  const packedSectionNode = packedList.length > 0 && (
    <section key="packed-sec" className="space-y-2.5">
      <button
        type="button"
        onClick={() => {
          triggerHaptic('selection');
          setPackedOpen((v) => !v);
        }}
        className="w-full flex items-center justify-between pb-1.5 border-b border-slate-200/90 dark:border-spesa-border cursor-pointer"
      >
        <span
          className={`inline-flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider ${
            prefs.returnMode
              ? 'text-amber-700 dark:text-amber-300'
              : 'text-emerald-700 dark:text-emerald-300'
          }`}
        >
          <span>
            {prefs.returnMode ? 'Da despuntare (controllo ritorno)' : 'Già in valigia'}
          </span>
          <span
            className={`font-mono tabular-nums text-[11px] px-1.5 py-0.5 rounded-md ${
              prefs.returnMode
                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
            }`}
          >
            {packedList.length}
          </span>
        </span>
        {packedOpen ? (
          <ChevronUp className="w-4 h-4 text-slate-400" />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-400" />
        )}
      </button>
      {packedOpen && renderSectionContent(packedList)}
    </section>
  );

  return (
    <div className="space-y-3.5 sm:space-y-4 max-w-5xl mx-auto pb-[calc(5.5rem+env(safe-area-inset-bottom))]">
      {/* Native Mobile-Inspired Header (1 crisp row: Title + Suitcase Picker + Impostazioni) */}
      <div className="flex items-center justify-between gap-2 min-h-[44px]">
        <div className="flex items-center gap-2.5 min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-stone-100 leading-none">
            Valigia
          </h1>
          {stats.total > 0 && (
            <span
              className={`hidden sm:inline-flex items-center px-2 py-0.5 rounded-lg font-mono tabular-nums text-[11.5px] font-bold border ${
                progressPct === 100
                  ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
                  : prefs.returnMode
                    ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/35 text-amber-700 dark:text-amber-300'
                    : 'bg-sky-50 dark:bg-sky-500/15 border-sky-200 dark:border-sky-500/35 text-sky-700 dark:text-sky-300'
              }`}
            >
              {progressDone}/{stats.total}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Suitcase Picker pill (like Store switcher in Spesa mobile) */}
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setSuitcasePickerOpen(true);
            }}
            aria-label={`Valigia selezionata: ${activeSuitcaseLabel}. Tocca per cambiare`}
            className={`min-h-[44px] px-3 rounded-xl border text-[13px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-[0.97] transition-all cursor-pointer ${suitcaseBtnClass}`}
          >
            {renderSeasonIcon(prefs.suitcase, 'w-4 h-4 shrink-0')}
            <span className="uppercase tracking-wide">{activeSuitcaseLabel}</span>
            <ChevronDown className="w-3.5 h-3.5 opacity-75 shrink-0" />
          </button>

          {/* Settings Gear Button (like Impostazioni Spesa) */}
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setConfirmUncheckScope('none');
              setSettingsOpen(true);
            }}
            aria-label="Impostazioni Valigia"
            title="Impostazioni Valigia"
            className="relative w-11 h-11 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-slate-800 dark:text-stone-100 inline-flex items-center justify-center shrink-0 active:scale-[0.97] transition-transform cursor-pointer"
          >
            <Settings className="w-[18px] h-[18px] text-slate-600 dark:text-stone-300 shrink-0" />
            {activeSettingsBadgeCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-600 dark:bg-emerald-500 text-white dark:text-stone-950 text-[10px] font-bold tabular-nums inline-flex items-center justify-center leading-none">
                {activeSettingsBadgeCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Compact Progress & Return-Mode Banner Card */}
      <section
        className={`rounded-2xl border p-3.5 sm:p-4 transition-colors ${
          prefs.returnMode
            ? 'border-amber-300/85 dark:border-amber-500/35 bg-amber-50/65 dark:bg-amber-950/25'
            : 'border-slate-200/90 dark:border-spesa-border-strong bg-white dark:bg-spesa-card shadow-[0_3px_14px_-6px_rgba(15,23,42,0.08)]'
        }`}
      >
        <div className="flex items-center justify-between gap-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[13.5px] font-bold text-slate-900 dark:text-stone-100">
              {prefs.returnMode ? (
                <>
                  <Undo2 className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>Controllo ritorno · Valigia {activeSuitcaseLabel}</span>
                </>
              ) : (
                <>
                  <span>
                    {prefs.suitcase === 'estiva'
                      ? 'Valigia Estiva'
                      : prefs.suitcase === 'invernale'
                        ? 'Valigia Invernale'
                        : 'Tutte le cose'}
                  </span>
                  {prefs.suitcase !== 'tutte' && (
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-stone-400">
                      (+ Base)
                    </span>
                  )}
                </>
              )}
            </div>
            <p className="text-[12px] text-slate-500 dark:text-stone-400 font-medium mt-0.5 tabular-nums">
              {stats.total === 0
                ? 'Nessun articolo in questa valigia'
                : prefs.returnMode
                  ? stats.packedCount === 0
                    ? 'Tutto ricontrollato! Non hai dimenticato nulla'
                    : `${stats.packedCount} da despuntare per non dimenticare nulla`
                  : stats.pendingCount === 0
                    ? 'Tutto pronto in valigia!'
                    : `${stats.pendingCount} da mettere · ${stats.packedCount} già presi`}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                updatePrefs({ returnMode: !prefs.returnMode });
              }}
              className={`min-h-[34px] px-2.5 rounded-xl border text-[11.5px] font-bold inline-flex items-center gap-1 transition-all active:scale-95 cursor-pointer ${
                prefs.returnMode
                  ? 'border-amber-400 dark:border-amber-500/50 bg-amber-500 text-white shadow-xs'
                  : 'border-slate-200 dark:border-spesa-border-strong bg-slate-50 dark:bg-spesa-subtle text-slate-600 dark:text-stone-300 hover:bg-slate-100 dark:hover:bg-spesa-control'
              }`}
              title="Attiva modalità ritorno per despuntare ciò che rimetti in valigia"
            >
              <Undo2 className="w-3.5 h-3.5 shrink-0" />
              <span>Ritorno</span>
            </button>
          </div>
        </div>

        {stats.total > 0 && (
          <div className="mt-3 flex items-center gap-2.5">
            <div className="h-2 flex-1 rounded-full bg-slate-200/80 dark:bg-spesa-subtle overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ease-out ${
                  progressPct === 100
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                    : prefs.returnMode
                      ? 'bg-gradient-to-r from-amber-500 to-orange-400'
                      : 'bg-gradient-to-r from-sky-500 to-indigo-500'
                }`}
                style={{ width: `${Math.max(progressDone > 0 ? 4 : 0, progressPct)}%` }}
              />
            </div>
            <span className="font-mono tabular-nums text-[12px] font-bold text-slate-700 dark:text-stone-200 shrink-0">
              {progressDone}/{stats.total} · {progressPct}%
            </span>
          </div>
        )}

        {readOnly && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200/80 dark:border-amber-500/30 bg-amber-50/75 dark:bg-amber-950/25 px-3 py-2 text-[12.5px] text-amber-800 dark:text-amber-200">
            <span>Modalità sola lettura: accedi per spuntare o modificare gli articoli.</span>
            {onSignIn && (
              <button
                type="button"
                onClick={onSignIn}
                className="px-2.5 py-1 rounded-lg bg-amber-600 text-white text-[12px] font-semibold hover:bg-amber-700 cursor-pointer"
              >
                Accedi
              </button>
            )}
          </div>
        )}
      </section>

      {/* Quick Add Bar with Category + Season */}
      {!readOnly && (
        <form
          onSubmit={(e) => void handleAddSingle(e)}
          className="flex flex-col sm:flex-row gap-2 rounded-2xl border border-slate-200/90 dark:border-spesa-border-strong bg-white dark:bg-spesa-card p-2.5 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.06)]"
        >
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Aggiungi oggetto (es. Sciarpa, Occhiali)…"
            className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-slate-50 dark:bg-spesa-subtle border border-transparent focus:border-sky-400 dark:focus:border-sky-500 focus:bg-white dark:focus:bg-spesa-card text-[14px] text-slate-900 dark:text-stone-100 placeholder:text-slate-400 dark:placeholder:text-stone-500 outline-none transition-colors"
          />
          <div className="flex items-center gap-1.5 shrink-0">
            <select
              value={effectiveNewSeason}
              onChange={(e) => setNewSeasonManual(e.target.value as ValigiaSeason)}
              aria-label="Stagione articolo"
              className="px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-spesa-subtle border border-slate-200/80 dark:border-spesa-border text-[12.5px] font-semibold text-slate-700 dark:text-stone-200 outline-none focus:border-sky-400 cursor-pointer"
            >
              {VALIGIA_SEASONS.map((s) => (
                <option key={s} value={s}>
                  {VALIGIA_SEASON_META[s].shortLabel}
                </option>
              ))}
            </select>
            <select
              value={effectiveNewCategory}
              onChange={(e) => setNewCategoryManual(e.target.value as ValigiaCategory)}
              aria-label="Categoria articolo"
              className="flex-1 sm:flex-none px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-spesa-subtle border border-slate-200/80 dark:border-spesa-border text-[12.5px] font-medium text-slate-700 dark:text-stone-200 outline-none focus:border-sky-400 cursor-pointer"
            >
              {VALIGIA_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {VALIGIA_CATEGORY_META[cat].shortLabel}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={!newTitle.trim() || saving}
              className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 text-[13px] font-bold inline-flex items-center gap-1 shrink-0 active:scale-[0.97] transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span className="hidden xs:inline sm:inline">Aggiungi</span>
            </button>
          </div>
        </form>
      )}

      {/* Search + Status Tabs + Scope & Category Strips */}
      <div className="space-y-2">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 dark:text-stone-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Cerca in ${prefs.suitcase === 'tutte' ? 'tutte le valigie' : `valigia ${prefs.suitcase}`}…`}
              className="w-full pl-9 pr-8 py-2 rounded-xl border border-slate-200/90 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-[13.5px] text-slate-900 dark:text-stone-100 placeholder:text-slate-400 dark:placeholder:text-stone-500 outline-none focus:border-sky-400 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Svuota ricerca"
                className="w-6 h-6 rounded-md inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-stone-200 absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl border border-slate-200/90 dark:border-spesa-border-strong bg-slate-100/80 dark:bg-spesa-subtle shrink-0">
            {(
              [
                { id: 'all', label: `Tutti (${stats.total})` },
                {
                  id: 'pending',
                  label: prefs.returnMode
                    ? `Vuoti (${stats.pendingCount})`
                    : `Da fare (${stats.pendingCount})`,
                },
                {
                  id: 'packed',
                  label: prefs.returnMode
                    ? `Check (${stats.packedCount})`
                    : `Presi (${stats.packedCount})`,
                },
              ] as const
            ).map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setStatusFilter(tab.id);
                  }}
                  className={`px-2 py-1.5 rounded-lg text-[11.5px] sm:text-[12px] font-bold whitespace-nowrap transition-all cursor-pointer tabular-nums ${
                    active
                      ? 'bg-white dark:bg-spesa-card text-slate-900 dark:text-stone-100 shadow-xs'
                      : 'text-slate-500 dark:text-stone-400 hover:text-slate-800 dark:hover:text-stone-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scope Filter (Base / Estiva / Invernale) + Sort indicator */}
        <div className="flex items-center justify-between gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <div className="flex items-center gap-1.5 shrink-0">
            {availableScopeFilters.map((sc) => {
              const active = scopeFilter === sc;
              const label = sc === 'all' ? 'Tutti i tipi' : VALIGIA_SEASON_META[sc].shortLabel;
              const count = sc === 'all' ? stats.total : stats.bySeason.get(sc)?.total ?? 0;
              return (
                <button
                  key={sc}
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setScopeFilter(active && sc !== 'all' ? 'all' : sc);
                  }}
                  className={`px-2.5 py-1 rounded-lg border text-[11.5px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? sc === 'estiva'
                        ? 'bg-amber-500 text-white border-amber-500'
                        : sc === 'invernale'
                          ? 'bg-sky-600 text-white border-sky-600'
                          : 'bg-slate-900 dark:bg-stone-100 text-white dark:text-stone-900 border-slate-900 dark:border-stone-100'
                      : 'bg-white dark:bg-spesa-card text-slate-600 dark:text-stone-300 border-slate-200/90 dark:border-spesa-border hover:bg-slate-50 dark:hover:bg-spesa-subtle'
                  }`}
                >
                  {sc !== 'all' && renderSeasonIcon(sc, 'w-3 h-3 shrink-0')}
                  <span>{label}</span>
                  <span className="font-mono tabular-nums text-[10px] opacity-80">{count}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setSettingsOpen(true);
            }}
            className="px-2.5 py-1 rounded-lg border border-slate-200/90 dark:border-spesa-border bg-white dark:bg-spesa-card text-[11.5px] font-semibold text-slate-600 dark:text-stone-300 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer hover:bg-slate-50 dark:hover:bg-spesa-subtle"
            title="Cambia ordinamento in Impostazioni"
          >
            {prefs.sortDir === 'asc' ? (
              <ArrowUp className="w-3 h-3 text-sky-600 dark:text-sky-400" />
            ) : (
              <ArrowDown className="w-3 h-3 text-sky-600 dark:text-sky-400" />
            )}
            <span>{activeSortMeta.shortLabel}</span>
          </button>
        </div>

        {/* Category Filter Strip */}
        {activeCategories.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setCategoryFilter('all');
              }}
              className={`px-2.5 py-1 rounded-lg border text-[12px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                categoryFilter === 'all'
                  ? 'bg-slate-900 dark:bg-stone-100 text-white dark:text-stone-900 border-slate-900 dark:border-stone-100'
                  : 'bg-white dark:bg-spesa-card text-slate-600 dark:text-stone-300 border-slate-200/90 dark:border-spesa-border hover:bg-slate-50 dark:hover:bg-spesa-subtle'
              }`}
            >
              Tutte cat.
            </button>
            {activeCategories.map((cat) => {
              const meta = VALIGIA_CATEGORY_META[cat];
              const counts = stats.byCategory.get(cat);
              const badgeNum = prefs.returnMode ? counts?.packed ?? 0 : counts?.pending ?? 0;
              const active = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setCategoryFilter(active ? 'all' : cat);
                  }}
                  className={`px-2.5 py-1 rounded-lg border text-[12px] font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-900 dark:bg-stone-100 text-white dark:text-stone-900 border-slate-900 dark:border-stone-100'
                      : 'bg-white dark:bg-spesa-card text-slate-600 dark:text-stone-300 border-slate-200/90 dark:border-spesa-border hover:bg-slate-50 dark:hover:bg-spesa-subtle'
                  }`}
                >
                  <span>{meta.shortLabel}</span>
                  {badgeNum > 0 && (
                    <span
                      className={`font-mono tabular-nums text-[10.5px] font-bold ${
                        active
                          ? prefs.returnMode
                            ? 'text-amber-300 dark:text-amber-700'
                            : 'text-sky-300 dark:text-sky-700'
                          : prefs.returnMode
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-sky-600 dark:text-sky-400'
                      }`}
                    >
                      {badgeNum}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Sections: Da mettere / Già in valigia (order flips in Modalità ritorno!) */}
      {filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-spesa-border-strong bg-white/70 dark:bg-spesa-card/60 px-4 py-10 text-center space-y-2">
          <Sparkles className="w-6 h-6 text-slate-400 dark:text-stone-500 mx-auto" />
          <p className="text-[14px] font-semibold text-slate-700 dark:text-stone-200">
            Nessun articolo trovato
          </p>
          <p className="text-[12.5px] text-slate-500 dark:text-stone-400">
            {normalizedQuery || categoryFilter !== 'all' || statusFilter !== 'all' || scopeFilter !== 'all'
              ? 'Prova a cambiare filtro o valigia.'
              : 'Aggiungi il primo oggetto dalla barra qui sopra.'}
          </p>
          {(normalizedQuery || categoryFilter !== 'all' || statusFilter !== 'all' || scopeFilter !== 'all') && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-1 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-spesa-border-strong text-[12px] font-semibold text-slate-700 dark:text-stone-200 cursor-pointer"
            >
              Azzera filtri
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {prefs.returnMode
            ? [packedSectionNode, pendingSectionNode]
            : [pendingSectionNode, packedSectionNode]}
        </div>
      )}

      {/* Floating Joyful Toggle Feedback Toast */}
      {feedback && (
        <div
          key={feedback.seq}
          className={`fixed left-1/2 -translate-x-1/2 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-6 z-[70] max-w-[92vw] px-3.5 py-2 rounded-2xl shadow-lg border text-[12.5px] font-bold flex items-center gap-2 pointer-events-none animate-valigia-toast-pop ${
            feedback.kind === 'err'
              ? 'bg-rose-600 text-white border-rose-500'
              : feedback.kind === 'pack'
                ? 'bg-emerald-600 text-white border-emerald-500'
                : feedback.kind === 'unpack'
                  ? 'bg-amber-500 text-white border-amber-400'
                  : 'bg-slate-900 dark:bg-stone-100 text-white dark:text-stone-900 border-slate-800 dark:border-stone-200'
          }`}
        >
          {feedback.kind === 'unpack' ? (
            <Undo2 className="w-3.5 h-3.5 shrink-0" />
          ) : feedback.kind === 'err' ? (
            <X className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <Check className="w-3.5 h-3.5 shrink-0 stroke-[3]" />
          )}
          <span className="truncate">{feedback.text}</span>
        </div>
      )}

      {/* Suitcase Season Picker Sheet (inspired by Spesa storePicker) */}
      {suitcasePickerOpen && (
        <SwipeableSheet
          portal
          mobileBreakpoint="sm"
          trackKeyboardViewport={false}
          onDismiss={() => setSuitcasePickerOpen(false)}
          ariaLabel="Scegli valigia"
          backdropClassName="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-stone-950/50 backdrop-blur-[2px] p-0 sm:p-4 animate-sheet-backdrop-in"
          sheetClassName="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-spesa-card border-t sm:border border-slate-200 dark:border-spesa-border-strong px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl max-h-[82vh] flex flex-col animate-sheet-slide-up"
        >
          <div className="sm:hidden w-10 h-1.5 rounded-full bg-slate-300 dark:bg-spesa-strong mx-auto mb-2 shrink-0" />
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-spesa-border shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <Luggage className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
              <h3 className="text-base font-bold text-slate-900 dark:text-stone-100 truncate">
                Scegli valigia
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setSuitcasePickerOpen(false)}
              className="min-h-[44px] px-3.5 rounded-xl text-[13px] font-semibold text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white shrink-0 cursor-pointer"
            >
              Chiudi
            </button>
          </div>

          <div className="overflow-y-auto overscroll-contain py-3 space-y-2">
            {SUITCASE_OPTIONS.map((opt) => {
              const active = prefs.suitcase === opt.id;
              const counts = suitcaseCounts[opt.id];
              const activeCard =
                opt.id === 'estiva'
                  ? 'bg-amber-50/90 dark:bg-amber-950/35 border-amber-400 dark:border-amber-500/60 ring-1 ring-amber-500/25'
                  : opt.id === 'invernale'
                    ? 'bg-sky-50/90 dark:bg-sky-950/35 border-sky-400 dark:border-sky-500/60 ring-1 ring-sky-500/25'
                    : 'bg-indigo-50/90 dark:bg-indigo-950/35 border-indigo-400 dark:border-indigo-500/60 ring-1 ring-indigo-500/25';
              const iconBg =
                opt.id === 'estiva'
                  ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                  : opt.id === 'invernale'
                    ? 'bg-sky-500/15 text-sky-600 dark:text-sky-300'
                    : 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300';
              const checkColor =
                opt.id === 'estiva'
                  ? 'text-amber-600 dark:text-amber-400'
                  : opt.id === 'invernale'
                    ? 'text-sky-600 dark:text-sky-400'
                    : 'text-indigo-600 dark:text-indigo-400';
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    triggerHaptic('selection');
                    updatePrefs({ suitcase: opt.id });
                    setSuitcasePickerOpen(false);
                  }}
                  className={`w-full min-h-[64px] px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-3 text-left transition-all active:scale-[0.985] cursor-pointer ${
                    active
                      ? activeCard
                      : 'bg-slate-50/85 dark:bg-spesa-canvas/60 border-slate-200/80 dark:border-spesa-border hover:border-slate-300 dark:hover:border-spesa-border-strong'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span
                      className={`w-10 h-10 rounded-xl inline-flex items-center justify-center shrink-0 ${iconBg}`}
                    >
                      {renderSeasonIcon(opt.id, 'w-5 h-5')}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[14.5px] font-bold text-slate-900 dark:text-stone-100 flex items-center gap-2">
                        <span>{opt.title}</span>
                        <span className="font-mono tabular-nums text-[11px] font-semibold text-slate-500 dark:text-stone-400">
                          {counts.packed}/{counts.total}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 dark:text-stone-400 mt-0.5 leading-snug">
                        {opt.subtitle}
                      </div>
                    </div>
                  </div>
                  {active && <Check className={`w-5 h-5 shrink-0 ${checkColor}`} strokeWidth={2.5} />}
                </button>
              );
            })}
            <div className="pt-2 px-1 text-[11.5px] text-slate-500 dark:text-stone-400 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 shrink-0" />
              <span>
                Gli articoli <strong>Base</strong> ({suitcaseCounts.baseTotal}) compaiono sia in valigia estiva che invernale.
              </span>
            </div>
          </div>
        </SwipeableSheet>
      )}

      {/* Impostazioni Valigia Sheet (modeled directly on GroceryMobileView Impostazioni Spesa) */}
      {settingsOpen && (
        <SwipeableSheet
          portal
          mobileBreakpoint="sm"
          trackKeyboardViewport={false}
          onDismiss={() => {
            setSettingsOpen(false);
            setConfirmUncheckScope('none');
          }}
          ariaLabel="Impostazioni Valigia"
          backdropClassName="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-stone-950/50 backdrop-blur-[2px] p-0 sm:p-4 animate-sheet-backdrop-in"
          sheetClassName="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-white dark:bg-spesa-card border-t sm:border border-slate-200 dark:border-spesa-border-strong px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl max-h-[86vh] flex flex-col animate-sheet-slide-up"
        >
          <div className="sm:hidden w-10 h-1.5 rounded-full bg-slate-300 dark:bg-spesa-strong mx-auto mb-2 shrink-0" />
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-spesa-border shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <Settings className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <h3 className="text-base font-bold text-slate-900 dark:text-stone-100 truncate">
                Impostazioni Valigia
              </h3>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {hasCustomFiltersOrPrefs && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="min-h-[40px] px-3 rounded-xl text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-500/15 cursor-pointer"
                >
                  Azzera
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setSettingsOpen(false);
                  setConfirmUncheckScope('none');
                }}
                className="min-h-[44px] px-3.5 rounded-xl text-[13px] font-semibold text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                Chiudi
              </button>
            </div>
          </div>

          <div className="overflow-y-auto overscroll-contain py-3 space-y-5">
            {/* Sezione 1: Azioni rapide */}
            <div className="space-y-1.5">
              <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
                Lista e azioni
              </div>
              <div className="rounded-2xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border divide-y divide-slate-200/80 dark:divide-spesa-border overflow-hidden">
                <button
                  type="button"
                  onClick={() => void handleCopyChecklist()}
                  className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                      <Copy className="w-[18px] h-[18px]" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                        Copia elenco ({activeSuitcaseLabel})
                      </div>
                      <div className="text-xs text-slate-500 dark:text-stone-400">
                        Esporta in formato testo [ ] / [x]
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-sky-600 dark:text-sky-400 shrink-0">
                    Copia
                  </span>
                </button>

                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => {
                      setSettingsOpen(false);
                      setBulkOpen(true);
                    }}
                    className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-9 h-9 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                        <ClipboardPaste className="w-[18px] h-[18px]" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                          Aggiungi più righe
                        </div>
                        <div className="text-xs text-slate-500 dark:text-stone-400">
                          Incolla una lista e rileva categorie e stagioni
                        </div>
                      </div>
                    </div>
                  </button>
                )}

                {!readOnly && missingInitialCount > 0 && (
                  <button
                    type="button"
                    onClick={() => void handleRestoreMissingInitial()}
                    className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                        <Sparkles className="w-[18px] h-[18px]" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                          Ripristina mancanti ({missingInitialCount})
                        </div>
                        <div className="text-xs text-slate-500 dark:text-stone-400">
                          Reinserisce gli oggetti rimossi dalla lista base
                        </div>
                      </div>
                    </div>
                  </button>
                )}

                {!readOnly && stats.packedCount > 0 && (
                  <div className="p-2.5">
                    {confirmUncheckScope !== 'none' ? (
                      <div className="rounded-xl border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-950/30 p-3 space-y-2.5">
                        <p className="text-[12.5px] font-semibold text-amber-900 dark:text-amber-200">
                          {prefs.suitcase === 'tutte'
                            ? `Vuoi azzerare tutte le ${suitcaseCounts.tutte.packed} spunte?`
                            : `Azzerare solo la valigia ${activeSuitcaseLabel} (${stats.packedCount}) o tutte (${suitcaseCounts.tutte.packed})?`}
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleUncheckScope('active')}
                            className="flex-1 min-w-[120px] py-2 px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-[12.5px] font-bold cursor-pointer"
                          >
                            {prefs.suitcase === 'tutte' ? 'Sì, azzera tutto' : `Solo ${activeSuitcaseLabel}`}
                          </button>
                          {prefs.suitcase !== 'tutte' && (
                            <button
                              type="button"
                              onClick={() => void handleUncheckScope('all')}
                              className="py-2 px-3 rounded-xl bg-amber-500/20 border border-amber-400/50 text-amber-900 dark:text-amber-200 text-[12.5px] font-bold cursor-pointer"
                            >
                              Tutte
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setConfirmUncheckScope('none')}
                            className="py-2 px-3 rounded-xl border border-amber-300 dark:border-amber-500/40 text-amber-900 dark:text-amber-200 text-[12.5px] font-semibold cursor-pointer"
                          >
                            Annulla
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmUncheckScope('active')}
                        className="w-full px-2 py-2 rounded-xl flex items-center gap-3 text-left hover:bg-amber-500/10 transition-colors cursor-pointer"
                      >
                        <span className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                          <RotateCcw className="w-[18px] h-[18px]" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                            Svuota spunte
                          </div>
                          <div className="text-xs text-amber-700/85 dark:text-amber-300/80">
                            Per ripartire da zero in un nuovo viaggio
                          </div>
                        </div>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Sezione 2: Visualizzazione */}
            <div className="space-y-1.5">
              <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
                Visualizzazione
              </div>
              <div className="rounded-2xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border divide-y divide-slate-200/80 dark:divide-spesa-border overflow-hidden">
                <div className="px-3.5 py-3 space-y-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-slate-200/70 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200 flex items-center justify-center shrink-0">
                      {prefs.layoutMode === 'grid' ? (
                        <LayoutGrid className="w-[18px] h-[18px]" />
                      ) : (
                        <List className="w-[18px] h-[18px]" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                        Formato articoli
                      </div>
                      <div className="text-xs text-slate-500 dark:text-stone-400">
                        Scegli elenco dettagliato o griglia compatta
                      </div>
                    </div>
                  </div>
                  <div
                    className="grid grid-cols-2 gap-1 p-1 bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong rounded-xl"
                    role="group"
                    aria-label="Formato visualizzazione"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        updatePrefs({ layoutMode: 'list' });
                      }}
                      aria-pressed={prefs.layoutMode === 'list'}
                      className={`min-h-[40px] px-3 rounded-lg inline-flex items-center justify-center gap-2 text-xs font-semibold transition-colors cursor-pointer ${
                        prefs.layoutMode === 'list'
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'text-slate-600 dark:text-stone-300'
                      }`}
                    >
                      <List className="w-4 h-4 shrink-0" />
                      <span>Elenco</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        updatePrefs({ layoutMode: 'grid' });
                      }}
                      aria-pressed={prefs.layoutMode === 'grid'}
                      className={`min-h-[40px] px-3 rounded-lg inline-flex items-center justify-center gap-2 text-xs font-semibold transition-colors cursor-pointer ${
                        prefs.layoutMode === 'grid'
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'text-slate-600 dark:text-stone-300'
                      }`}
                    >
                      <LayoutGrid className="w-4 h-4 shrink-0" />
                      <span>Griglia</span>
                    </button>
                  </div>
                </div>

                {/* Toggle: Modalità ritorno */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={prefs.returnMode}
                  onClick={() => {
                    triggerHaptic('selection');
                    updatePrefs({ returnMode: !prefs.returnMode });
                  }}
                  className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        prefs.returnMode
                          ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                          : 'bg-slate-200/70 dark:bg-spesa-subtle text-slate-600 dark:text-stone-300'
                      }`}
                    >
                      <Undo2 className="w-[18px] h-[18px]" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                        Modalità ritorno
                      </div>
                      <div className="text-xs text-slate-500 dark:text-stone-400">
                        Mostra in alto gli oggetti presi da despuntare
                      </div>
                    </div>
                  </div>
                  <span
                    className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors ${
                      prefs.returnMode
                        ? 'bg-amber-500'
                        : 'bg-slate-300 dark:bg-spesa-control'
                    }`}
                    aria-hidden="true"
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                        prefs.returnMode ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </span>
                </button>

                {/* Toggle: Raggruppa per categoria */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={prefs.groupByCategory}
                  onClick={() => {
                    triggerHaptic('selection');
                    updatePrefs({ groupByCategory: !prefs.groupByCategory });
                  }}
                  className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        prefs.groupByCategory
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : 'bg-slate-200/70 dark:bg-spesa-subtle text-slate-600 dark:text-stone-300'
                      }`}
                    >
                      <Layers className="w-[18px] h-[18px]" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                        Raggruppa per categoria
                      </div>
                      <div className="text-xs text-slate-500 dark:text-stone-400">
                        Divide la lista in sezioni per tipo
                      </div>
                    </div>
                  </div>
                  <span
                    className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors ${
                      prefs.groupByCategory
                        ? 'bg-emerald-600 dark:bg-emerald-500'
                        : 'bg-slate-300 dark:bg-spesa-control'
                    }`}
                    aria-hidden="true"
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                        prefs.groupByCategory ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </span>
                </button>

                {/* Toggle: Mostra etichette stagione */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={prefs.showSeasonBadge}
                  onClick={() => {
                    triggerHaptic('selection');
                    updatePrefs({ showSeasonBadge: !prefs.showSeasonBadge });
                  }}
                  className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        prefs.showSeasonBadge
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : 'bg-slate-200/70 dark:bg-spesa-subtle text-slate-600 dark:text-stone-300'
                      }`}
                    >
                      <Sun className="w-[18px] h-[18px]" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                        Etichette stagione
                      </div>
                      <div className="text-xs text-slate-500 dark:text-stone-400">
                        Mostra Base, Estiva o Invernale sugli articoli
                      </div>
                    </div>
                  </div>
                  <span
                    className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors ${
                      prefs.showSeasonBadge
                        ? 'bg-emerald-600 dark:bg-emerald-500'
                        : 'bg-slate-300 dark:bg-spesa-control'
                    }`}
                    aria-hidden="true"
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                        prefs.showSeasonBadge ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </span>
                </button>
              </div>
            </div>

            {/* Sezione 3: Ordina articoli */}
            <div className="space-y-1.5">
              <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
                Ordina articoli
              </div>
              <div className="space-y-1.5">
                {SORT_CRITERIA.map((criterion) => {
                  const active = prefs.sortKey === criterion.key;
                  const effectiveDir = active ? prefs.sortDir : criterion.defaultDir;
                  const dirLabel =
                    effectiveDir === 'asc' ? criterion.ascLabel : criterion.descLabel;

                  return (
                    <div
                      key={criterion.key}
                      className={`w-full min-h-[50px] pl-3.5 pr-2 rounded-2xl flex items-center justify-between gap-2 transition-colors ${
                        active
                          ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200 border border-sky-200 dark:border-sky-500/40'
                          : 'bg-slate-50 dark:bg-spesa-canvas/65 text-slate-800 dark:text-stone-200 border border-slate-200/60 dark:border-spesa-border'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          updatePrefs({ sortKey: criterion.key, sortDir: effectiveDir });
                        }}
                        className="flex-1 min-w-0 min-h-[44px] flex items-center gap-2 text-sm font-semibold text-left cursor-pointer"
                      >
                        <span>{criterion.label}</span>
                        {active && (
                          <Check className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          const nextDir: SortDir =
                            active
                              ? prefs.sortDir === 'asc'
                                ? 'desc'
                                : 'asc'
                              : effectiveDir === 'asc'
                                ? 'desc'
                                : 'asc';
                          updatePrefs({ sortKey: criterion.key, sortDir: nextDir });
                        }}
                        aria-label={`Inverti ordine ${criterion.label}`}
                        className={`min-h-[38px] px-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1 shrink-0 transition-colors cursor-pointer ${
                          active
                            ? 'bg-white/90 dark:bg-spesa-card/90 text-sky-700 dark:text-sky-300 border border-sky-200/80 dark:border-sky-500/35'
                            : 'text-slate-500 dark:text-stone-400 hover:bg-white/60 dark:hover:bg-spesa-card/60'
                        }`}
                      >
                        {effectiveDir === 'asc' ? (
                          <ArrowUp className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <ArrowDown className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>{dirLabel}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Sezione 4: Filtra per categoria */}
            <div className="space-y-1.5">
              <div className="px-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
                <Tag className="w-3 h-3 shrink-0" />
                <span>Filtra per categoria</span>
              </div>
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setCategoryFilter('all');
                  }}
                  className={`w-full min-h-[46px] px-3.5 rounded-2xl flex items-center justify-between gap-2 text-sm font-semibold text-left transition-colors cursor-pointer ${
                    categoryFilter === 'all'
                      ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200 border border-sky-200 dark:border-sky-500/40'
                      : 'bg-slate-50 dark:bg-spesa-canvas/65 text-slate-800 dark:text-stone-200 border border-slate-200/60 dark:border-spesa-border'
                  }`}
                >
                  <span>Tutte le categorie</span>
                  {categoryFilter === 'all' && (
                    <Check className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                  )}
                </button>
                {activeCategories.map((cat) => {
                  const active = categoryFilter === cat;
                  const meta = VALIGIA_CATEGORY_META[cat];
                  const counts = stats.byCategory.get(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        setCategoryFilter(active ? 'all' : cat);
                      }}
                      className={`w-full min-h-[46px] px-3.5 rounded-2xl flex items-center justify-between gap-2 text-sm font-semibold text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200 border border-sky-200 dark:border-sky-500/40'
                          : 'bg-slate-50 dark:bg-spesa-canvas/65 text-slate-800 dark:text-stone-200 border border-slate-200/60 dark:border-spesa-border'
                      }`}
                    >
                      <span>{meta.label}</span>
                      <span className="inline-flex items-center gap-2 shrink-0">
                        <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-stone-500">
                          {counts?.total ?? 0}
                        </span>
                        {active && (
                          <Check className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </SwipeableSheet>
      )}

      {/* Bulk Import Sheet */}
      {bulkOpen && (
        <SwipeableSheet
          portal
          mobileBreakpoint="sm"
          onDismiss={() => setBulkOpen(false)}
          ariaLabel="Aggiungi più righe"
          backdropClassName="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-slate-950/45 dark:bg-black/65 backdrop-blur-[2px] p-0 sm:p-4"
          sheetClassName="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-white dark:bg-spesa-card border-t sm:border border-slate-200 dark:border-spesa-border-strong shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
        >
          <div className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0">
            <span className="w-10 h-1 rounded-full bg-slate-300 dark:bg-stone-600" />
          </div>
          <div className="px-4 py-3 border-b border-slate-100 dark:border-spesa-border flex items-center justify-between gap-2 shrink-0">
            <h2 className="text-[15px] font-bold text-slate-900 dark:text-stone-100">
              Aggiungi più righe
            </h2>
            <button
              type="button"
              onClick={() => setBulkOpen(false)}
              aria-label="Chiudi"
              className="w-8 h-8 rounded-full bg-slate-100 dark:bg-spesa-subtle text-slate-500 dark:text-stone-300 inline-flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-3 overflow-y-auto overscroll-contain">
            <p className="text-[12.5px] text-slate-500 dark:text-stone-400">
              Incolla una lista (anche <span className="font-mono">[ ] oggetto</span> o{' '}
              <span className="font-mono">[x] oggetto</span>). Gli articoli già presenti vengono saltati e la stagione viene riconosciuta in automatico.
            </p>
            <textarea
              rows={7}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder={'[ ] Caricatore auto\n[ ] Costume extra\n[ ] Guanti da neve'}
              className="w-full px-3 py-2.5 rounded-2xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50 dark:bg-spesa-subtle text-[13.5px] font-mono text-slate-900 dark:text-stone-100 placeholder:text-slate-400 outline-none focus:border-sky-400 resize-y"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setBulkOpen(false)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-spesa-border text-[13px] font-semibold text-slate-600 dark:text-stone-300 cursor-pointer"
              >
                Annulla
              </button>
              <button
                type="button"
                onClick={() => void handleBulkImport()}
                disabled={!bulkText.trim() || saving}
                className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-[13px] font-bold cursor-pointer disabled:opacity-45"
              >
                Importa righe
              </button>
            </div>
          </div>
        </SwipeableSheet>
      )}

      {/* Edit Item Sheet (with Season selector!) */}
      {editor && (
        <SwipeableSheet
          portal
          mobileBreakpoint="sm"
          asForm
          onSubmit={(e) => void handleSaveEditor(e)}
          onDismiss={() => {
            setEditor(null);
            setConfirmDeleteInEditor(false);
          }}
          ariaLabel="Modifica articolo"
          backdropClassName="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-slate-950/45 dark:bg-black/65 backdrop-blur-[2px] p-0 sm:p-4"
          sheetClassName="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-spesa-card border-t sm:border border-slate-200 dark:border-spesa-border-strong shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
        >
          <div className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0">
            <span className="w-10 h-1 rounded-full bg-slate-300 dark:bg-stone-600" />
          </div>
          <div className="px-4 py-3 border-b border-slate-100 dark:border-spesa-border flex items-center justify-between gap-2 shrink-0">
            <h2 className="text-[15px] font-bold text-slate-900 dark:text-stone-100">
              Modifica articolo
            </h2>
            <button
              type="button"
              onClick={() => {
                setEditor(null);
                setConfirmDeleteInEditor(false);
              }}
              aria-label="Chiudi"
              className="w-8 h-8 rounded-full bg-slate-100 dark:bg-spesa-subtle text-slate-500 dark:text-stone-300 inline-flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-3.5 overflow-y-auto overscroll-contain">
            <label className="block space-y-1">
              <span className="text-[12px] font-bold text-slate-600 dark:text-stone-300">
                Nome articolo
              </span>
              <input
                type="text"
                value={editor.title}
                onChange={(e) => setEditor((prev) => (prev ? { ...prev, title: e.target.value } : null))}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50 dark:bg-spesa-subtle text-[14px] text-slate-900 dark:text-stone-100 outline-none focus:border-sky-400"
              />
            </label>

            {/* Season Picker */}
            <div className="space-y-1.5">
              <span className="text-[12px] font-bold text-slate-600 dark:text-stone-300">
                Valigia / Stagione
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {VALIGIA_SEASONS.map((seasonId) => {
                  const meta = VALIGIA_SEASON_META[seasonId];
                  const active = editor.season === seasonId;
                  return (
                    <button
                      key={seasonId}
                      type="button"
                      onClick={() => {
                        triggerHaptic('selection');
                        setEditor((prev) => (prev ? { ...prev, season: seasonId } : null));
                      }}
                      aria-pressed={active}
                      className={`py-2 px-2 rounded-xl border text-[12px] font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        active
                          ? seasonId === 'estiva'
                            ? 'bg-amber-500 border-amber-500 text-white shadow-xs'
                            : seasonId === 'invernale'
                              ? 'bg-sky-600 border-sky-600 text-white shadow-xs'
                              : 'bg-slate-900 dark:bg-stone-100 border-slate-900 dark:border-stone-100 text-white dark:text-stone-900 shadow-xs'
                          : 'bg-slate-50 dark:bg-spesa-subtle border-slate-200 dark:border-spesa-border text-slate-600 dark:text-stone-300'
                      }`}
                    >
                      {renderSeasonIcon(seasonId, 'w-3.5 h-3.5 shrink-0')}
                      <span>{meta.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-stone-400">
                {VALIGIA_SEASON_META[editor.season].description}
              </p>
            </div>

            <label className="block space-y-1">
              <span className="text-[12px] font-bold text-slate-600 dark:text-stone-300">
                Categoria
              </span>
              <select
                value={editor.category}
                onChange={(e) =>
                  setEditor((prev) =>
                    prev ? { ...prev, category: e.target.value as ValigiaCategory } : null
                  )
                }
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50 dark:bg-spesa-subtle text-[14px] text-slate-900 dark:text-stone-100 outline-none focus:border-sky-400 cursor-pointer"
              >
                {VALIGIA_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {VALIGIA_CATEGORY_META[cat].label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-[12px] font-bold text-slate-600 dark:text-stone-300">
                Nota opzionale
              </span>
              <input
                type="text"
                value={editor.notes}
                onChange={(e) => setEditor((prev) => (prev ? { ...prev, notes: e.target.value } : null))}
                placeholder="es. Nel comodino, tasca esterna…"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50 dark:bg-spesa-subtle text-[14px] text-slate-900 dark:text-stone-100 placeholder:text-slate-400 outline-none focus:border-sky-400"
              />
            </label>

            <button
              type="button"
              onClick={() => setEditor((prev) => (prev ? { ...prev, packed: !prev.packed } : null))}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-[13.5px] font-semibold transition-colors cursor-pointer ${
                editor.packed
                  ? 'border-emerald-300 dark:border-emerald-500/40 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200'
                  : 'border-slate-200 dark:border-spesa-border bg-slate-50 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200'
              }`}
            >
              <span>{editor.packed ? 'Già in valigia' : 'Da mettere in valigia'}</span>
              <span
                className={`w-5 h-5 rounded-full border inline-flex items-center justify-center ${
                  editor.packed
                    ? 'bg-emerald-500 border-emerald-500 text-white'
                    : 'border-slate-300 dark:border-stone-500'
                }`}
              >
                {editor.packed && <Check className="w-3 h-3 stroke-[3]" />}
              </span>
            </button>

            <div className="pt-2 flex items-center justify-between gap-2">
              {confirmDeleteInEditor ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleDeleteEditorItem()}
                    className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[12.5px] font-bold cursor-pointer"
                  >
                    Conferma elimina
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteInEditor(false)}
                    className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-spesa-border text-[12.5px] font-semibold text-slate-600 dark:text-stone-300 cursor-pointer"
                  >
                    Annulla
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteInEditor(true)}
                  className="px-3 py-2 rounded-xl border border-rose-200/80 dark:border-rose-500/30 bg-rose-50/70 dark:bg-rose-500/12 text-rose-600 dark:text-rose-300 text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Elimina</span>
                </button>
              )}

              <button
                type="submit"
                disabled={!editor.title.trim() || saving}
                className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-[13.5px] font-bold cursor-pointer disabled:opacity-45"
              >
                Salva
              </button>
            </div>
          </div>
        </SwipeableSheet>
      )}
    </div>
  );
};
