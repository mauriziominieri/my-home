import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Copy,
  Luggage,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { triggerHaptic } from '../utils/haptics';
import {
  compareValigiaCategories,
  createValigiaItemId,
  formatValigiaChecklistText,
  guessValigiaCategory,
  INITIAL_VALIGIA_ITEMS,
  parseValigiaBulkText,
  VALIGIA_CATEGORIES,
  VALIGIA_CATEGORY_META,
  ValigiaCategory,
  ValigiaItem,
} from '../utils/valigiaStore';
import { SwipeableSheet } from './SwipeableSheet';

type StatusFilter = 'all' | 'pending' | 'packed';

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
  notes: string;
  packed: boolean;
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

  const [newTitle, setNewTitle] = useState('');
  const [newCategoryManual, setNewCategoryManual] = useState<ValigiaCategory | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<ValigiaCategory | 'all'>('all');
  const [pendingOpen, setPendingOpen] = useState(true);
  const [packedOpen, setPackedOpen] = useState(true);

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);

  const [actionsOpen, setActionsOpen] = useState(false);
  const [confirmUncheckAll, setConfirmUncheckAll] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');

  const [editor, setEditor] = useState<EditorState | null>(null);
  const [confirmDeleteInEditor, setConfirmDeleteInEditor] = useState(false);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
    };
  }, []);

  function showFeedback(text: string, kind: 'ok' | 'err' = 'ok') {
    if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
    setFeedback({ kind, text });
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedback(null);
      feedbackTimerRef.current = null;
    }, 2800);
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
        'err'
      );
    } finally {
      setSaving(false);
    }
  }

  const guessedNewCategory = useMemo(
    () => (newTitle.trim() ? guessValigiaCategory(newTitle) : 'altro'),
    [newTitle]
  );
  const effectiveNewCategory = newCategoryManual ?? guessedNewCategory;

  const stats = useMemo(() => {
    const total = localItems.length;
    const packedCount = localItems.filter((i) => i.packed).length;
    const pendingCount = total - packedCount;
    const pct = total > 0 ? Math.round((packedCount / total) * 100) : 0;
    const byCategory = new Map<ValigiaCategory, { total: number; pending: number }>();
    for (const item of localItems) {
      const curr = byCategory.get(item.category) || { total: 0, pending: 0 };
      curr.total += 1;
      if (!item.packed) curr.pending += 1;
      byCategory.set(item.category, curr);
    }
    return { total, packedCount, pendingCount, pct, byCategory };
  }, [localItems]);

  const activeCategories = useMemo(
    () =>
      VALIGIA_CATEGORIES.filter((cat) => (stats.byCategory.get(cat)?.total || 0) > 0),
    [stats.byCategory]
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredItems = useMemo(() => {
    return localItems.filter((item) => {
      if (statusFilter === 'pending' && item.packed) return false;
      if (statusFilter === 'packed' && !item.packed) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (normalizedQuery) {
        const catLabel = VALIGIA_CATEGORY_META[item.category].label.toLowerCase();
        const hay = `${item.title} ${item.notes || ''} ${catLabel}`.toLowerCase();
        if (!hay.includes(normalizedQuery)) return false;
      }
      return true;
    });
  }, [localItems, statusFilter, categoryFilter, normalizedQuery]);

  const pendingList = useMemo(
    () =>
      filteredItems
        .filter((i) => !i.packed)
        .sort((a, b) => {
          const c = compareValigiaCategories(a.category, b.category);
          return c !== 0 ? c : a.title.localeCompare(b.title, 'it', { sensitivity: 'base' });
        }),
    [filteredItems]
  );

  const packedList = useMemo(
    () =>
      filteredItems
        .filter((i) => i.packed)
        .sort((a, b) => {
          const c = compareValigiaCategories(a.category, b.category);
          return c !== 0 ? c : a.title.localeCompare(b.title, 'it', { sensitivity: 'base' });
        }),
    [filteredItems]
  );

  const missingInitialCount = useMemo(() => {
    const existingKeys = new Set(localItems.map((i) => i.title.trim().toLowerCase()));
    return INITIAL_VALIGIA_ITEMS.filter(
      (init) => !existingKeys.has(init.title.trim().toLowerCase())
    ).length;
  }, [localItems]);

  async function handleToggleItem(id: string) {
    if (readOnly) return;
    triggerHaptic('light');
    const next = localItemsRef.current.map((item) =>
      item.id === id ? { ...item, packed: !item.packed } : item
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
    };
    setNewTitle('');
    setNewCategoryManual(null);
    setPendingOpen(true);
    await commitItems([item, ...localItemsRef.current], 'Aggiunto alla valigia');
  }

  function openEditItem(item: ValigiaItem) {
    triggerHaptic('light');
    setConfirmDeleteInEditor(false);
    setEditor({
      id: item.id,
      title: item.title,
      category: item.category,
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
    const text = formatValigiaChecklistText(localItemsRef.current);
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        triggerHaptic('light');
        setActionsOpen(false);
        showFeedback('Elenco copiato negli appunti');
      } else {
        showFeedback('Copia non disponibile su questo browser', 'err');
      }
    } catch {
      showFeedback('Impossibile copiare negli appunti', 'err');
    }
  }

  async function handleUncheckAll() {
    if (readOnly) return;
    setConfirmUncheckAll(false);
    setActionsOpen(false);
    triggerHaptic('medium');
    const next = localItemsRef.current.map((item) => ({ ...item, packed: false }));
    await commitItems(next, 'Tutte le spunte azzerate');
  }

  async function handleRestoreMissingInitial() {
    if (readOnly) return;
    const existingKeys = new Set(
      localItemsRef.current.map((i) => i.title.trim().toLowerCase())
    );
    const toAdd = INITIAL_VALIGIA_ITEMS.filter(
      (init) => !existingKeys.has(init.title.trim().toLowerCase())
    ).map((item) => ({ ...item, id: createValigiaItemId() }));
    setActionsOpen(false);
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
    const parsed = parseValigiaBulkText(bulkText);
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

  function renderItemRow(item: ValigiaItem) {
    const catMeta = VALIGIA_CATEGORY_META[item.category];
    return (
      <div
        key={item.id}
        className={`group flex items-start gap-2.5 px-3 py-2.5 rounded-2xl border transition-all duration-150 ${
          item.packed
            ? 'border-emerald-200/70 dark:border-emerald-500/25 bg-emerald-50/45 dark:bg-emerald-950/20'
            : 'border-slate-200/90 dark:border-spesa-border-strong/85 bg-white dark:bg-spesa-card hover:border-sky-300/80 dark:hover:border-sky-500/40 shadow-[0_1px_4px_-1px_rgba(15,23,42,0.05)]'
        }`}
      >
        <button
          type="button"
          disabled={readOnly}
          onClick={() => void handleToggleItem(item.id)}
          aria-label={item.packed ? `Segna "${item.title}" da mettere` : `Segna "${item.title}" in valigia`}
          className={`mt-0.5 w-6 h-6 rounded-full border-[1.75px] inline-flex items-center justify-center shrink-0 transition-all active:scale-90 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${
            item.packed
              ? 'bg-emerald-500 border-emerald-500 text-white shadow-[0_2px_6px_-1px_rgba(16,185,129,0.45)]'
              : 'border-slate-300 dark:border-stone-500 bg-white dark:bg-spesa-subtle hover:border-sky-500 dark:hover:border-sky-400'
          }`}
        >
          {item.packed && <Check className="w-3.5 h-3.5 stroke-[3]" />}
        </button>

        <button
          type="button"
          disabled={readOnly}
          onClick={() => void handleToggleItem(item.id)}
          className="min-w-0 flex-1 text-left cursor-pointer disabled:cursor-default"
        >
          <div
            className={`text-[14px] font-semibold leading-snug break-words ${
              item.packed
                ? 'line-through text-slate-500 dark:text-stone-400'
                : 'text-slate-900 dark:text-stone-100'
            }`}
          >
            {item.title}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center px-1.5 py-0.5 rounded-md border text-[10px] font-semibold leading-none ${
                item.packed
                  ? 'bg-slate-100/80 dark:bg-spesa-subtle border-slate-200/80 dark:border-spesa-border text-slate-500 dark:text-stone-400'
                  : catMeta.badgeClass
              }`}
            >
              {catMeta.shortLabel}
            </span>
            {item.notes && (
              <span className="text-[11.5px] text-slate-500 dark:text-stone-400 truncate max-w-full">
                {item.notes}
              </span>
            )}
          </div>
        </button>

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
    );
  }

  return (
    <div className="space-y-4 sm:space-y-5 max-w-5xl mx-auto pb-8">
      {/* Header & Progress Card */}
      <section className="rounded-3xl border border-slate-200/90 dark:border-spesa-border-strong bg-white dark:bg-spesa-card p-4 sm:p-5 shadow-[0_4px_18px_-6px_rgba(15,23,42,0.08)]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-sky-500/18 to-indigo-500/15 dark:from-sky-400/25 dark:to-indigo-400/20 border border-sky-200/90 dark:border-sky-400/35 text-sky-700 dark:text-sky-300 inline-flex items-center justify-center shrink-0">
              <Luggage className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-[20px] sm:text-[22px] font-bold tracking-tight text-slate-900 dark:text-stone-100 leading-tight">
                Valigia
              </h1>
              <p className="text-[12.5px] sm:text-[13px] text-slate-500 dark:text-stone-400 font-medium mt-0.5">
                {stats.total === 0
                  ? 'Nessun articolo in lista'
                  : stats.pendingCount === 0
                    ? 'Tutto pronto in valigia!'
                    : `${stats.pendingCount} da mettere · ${stats.packedCount} già presi`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {stats.total > 0 && (
              <span
                className={`px-2.5 py-1 rounded-xl font-mono tabular-nums text-[12px] font-bold border ${
                  stats.pct === 100
                    ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
                    : 'bg-sky-50 dark:bg-sky-500/15 border-sky-200 dark:border-sky-500/35 text-sky-700 dark:text-sky-300'
                }`}
              >
                {stats.packedCount}/{stats.total}
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setConfirmUncheckAll(false);
                setActionsOpen(true);
              }}
              aria-label="Azioni lista valigia"
              title="Azioni"
              className="w-9 h-9 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50 dark:bg-spesa-subtle text-slate-600 dark:text-stone-300 hover:bg-slate-100 dark:hover:bg-spesa-control inline-flex items-center justify-center active:scale-95 transition-all cursor-pointer"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        {stats.total > 0 && (
          <div className="mt-4 flex items-center gap-2.5">
            <div className="h-2 flex-1 rounded-full bg-slate-200/80 dark:bg-spesa-subtle overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  stats.pct === 100
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                    : 'bg-gradient-to-r from-sky-500 to-indigo-500'
                }`}
                style={{ width: `${Math.max(stats.packedCount > 0 ? 3 : 0, stats.pct)}%` }}
              />
            </div>
            <span className="font-mono tabular-nums text-[12px] font-bold text-slate-700 dark:text-stone-200 w-10 text-right">
              {stats.pct}%
            </span>
          </div>
        )}

        {/* Inline Feedback */}
        {feedback && (
          <div
            className={`mt-3 px-3 py-2 rounded-xl text-[12.5px] font-semibold flex items-center gap-2 ${
              feedback.kind === 'err'
                ? 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30'
                : 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30'
            }`}
          >
            <Check className="w-3.5 h-3.5 shrink-0" />
            <span>{feedback.text}</span>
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

      {/* Quick Add Bar */}
      {!readOnly && (
        <form
          onSubmit={(e) => void handleAddSingle(e)}
          className="flex flex-col sm:flex-row gap-2 rounded-2xl border border-slate-200/90 dark:border-spesa-border-strong bg-white dark:bg-spesa-card p-2.5 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.06)]"
        >
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Aggiungi un oggetto (es. Caricatore Apple Watch)…"
            className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-slate-50 dark:bg-spesa-subtle border border-transparent focus:border-sky-400 dark:focus:border-sky-500 focus:bg-white dark:focus:bg-spesa-card text-[14px] text-slate-900 dark:text-stone-100 placeholder:text-slate-400 dark:placeholder:text-stone-500 outline-none transition-colors"
          />
          <div className="flex items-center gap-2 shrink-0">
            <select
              value={effectiveNewCategory}
              onChange={(e) => setNewCategoryManual(e.target.value as ValigiaCategory)}
              aria-label="Categoria articolo"
              className="flex-1 sm:flex-none px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-spesa-subtle border border-slate-200/80 dark:border-spesa-border text-[13px] font-medium text-slate-700 dark:text-stone-200 outline-none focus:border-sky-400 cursor-pointer"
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
              className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 text-[13.5px] font-bold inline-flex items-center gap-1.5 shrink-0 active:scale-[0.97] transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Aggiungi</span>
            </button>
          </div>
        </form>
      )}

      {/* Search + Status + Category Filters */}
      <div className="space-y-2.5">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 dark:text-stone-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cerca nella valigia…"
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
                { id: 'pending', label: `Da fare (${stats.pendingCount})` },
                { id: 'packed', label: `Presi (${stats.packedCount})` },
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
                  className={`px-2.5 py-1.5 rounded-lg text-[12px] font-bold whitespace-nowrap transition-all cursor-pointer ${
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
              Tutte
            </button>
            {activeCategories.map((cat) => {
              const meta = VALIGIA_CATEGORY_META[cat];
              const counts = stats.byCategory.get(cat);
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
                  {counts && counts.pending > 0 && (
                    <span
                      className={`font-mono tabular-nums text-[10.5px] font-bold ${
                        active ? 'text-sky-300 dark:text-sky-700' : 'text-sky-600 dark:text-sky-400'
                      }`}
                    >
                      {counts.pending}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Sections: Da mettere / Già in valigia */}
      {filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-spesa-border-strong bg-white/70 dark:bg-spesa-card/60 px-4 py-10 text-center space-y-2">
          <Sparkles className="w-6 h-6 text-slate-400 dark:text-stone-500 mx-auto" />
          <p className="text-[14px] font-semibold text-slate-700 dark:text-stone-200">
            Nessun articolo trovato
          </p>
          <p className="text-[12.5px] text-slate-500 dark:text-stone-400">
            {normalizedQuery || categoryFilter !== 'all' || statusFilter !== 'all'
              ? 'Prova a cambiare filtro o ricerca.'
              : 'Aggiungi il primo oggetto dalla barra qui sopra.'}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {pendingList.length > 0 && (
            <section className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  setPendingOpen((v) => !v);
                }}
                className="w-full flex items-center justify-between pb-1.5 border-b border-slate-200/90 dark:border-spesa-border cursor-pointer"
              >
                <span className="inline-flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300">
                  <span>Da mettere in valigia</span>
                  <span className="font-mono tabular-nums text-[11px] px-1.5 py-0.5 rounded-md bg-sky-500/12 text-sky-700 dark:text-sky-300">
                    {pendingList.length}
                  </span>
                </span>
                {pendingOpen ? (
                  <ChevronUp className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </button>
              {pendingOpen && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {pendingList.map(renderItemRow)}
                </div>
              )}
            </section>
          )}

          {packedList.length > 0 && (
            <section className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  setPackedOpen((v) => !v);
                }}
                className="w-full flex items-center justify-between pb-1.5 border-b border-slate-200/90 dark:border-spesa-border cursor-pointer"
              >
                <span className="inline-flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                  <span>Già in valigia</span>
                  <span className="font-mono tabular-nums text-[11px] px-1.5 py-0.5 rounded-md bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">
                    {packedList.length}
                  </span>
                </span>
                {packedOpen ? (
                  <ChevronUp className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </button>
              {packedOpen && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {packedList.map(renderItemRow)}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* Actions Sheet */}
      {actionsOpen && (
        <SwipeableSheet
          portal
          mobileBreakpoint="sm"
          trackKeyboardViewport={false}
          onDismiss={() => {
            setActionsOpen(false);
            setConfirmUncheckAll(false);
          }}
          ariaLabel="Azioni valigia"
          backdropClassName="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-slate-950/45 dark:bg-black/65 backdrop-blur-[2px] p-0 sm:p-4"
          sheetClassName="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-spesa-card border-t sm:border border-slate-200 dark:border-spesa-border-strong shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
        >
          <div className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0">
            <span className="w-10 h-1 rounded-full bg-slate-300 dark:bg-stone-600" />
          </div>
          <div className="px-4 py-3 border-b border-slate-100 dark:border-spesa-border flex items-center justify-between gap-2 shrink-0">
            <h2 className="text-[15px] font-bold text-slate-900 dark:text-stone-100">
              Azioni valigia
            </h2>
            <button
              type="button"
              onClick={() => {
                setActionsOpen(false);
                setConfirmUncheckAll(false);
              }}
              aria-label="Chiudi"
              className="w-8 h-8 rounded-full bg-slate-100 dark:bg-spesa-subtle text-slate-500 dark:text-stone-300 inline-flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-2 overflow-y-auto overscroll-contain">
            <button
              type="button"
              onClick={() => {
                setActionsOpen(false);
                setBulkOpen(true);
              }}
              disabled={readOnly}
              className="w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl border border-slate-200/90 dark:border-spesa-border bg-white dark:bg-spesa-card hover:bg-slate-50 dark:hover:bg-spesa-subtle text-left transition-colors cursor-pointer disabled:opacity-45"
            >
              <ClipboardPaste className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-[13.5px] font-bold text-slate-900 dark:text-stone-100">
                  Aggiungi più righe
                </div>
                <div className="text-[12px] text-slate-500 dark:text-stone-400">
                  Incolla un elenco con [ ] / [x] o righe semplici
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => void handleCopyChecklist()}
              className="w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl border border-slate-200/90 dark:border-spesa-border bg-white dark:bg-spesa-card hover:bg-slate-50 dark:hover:bg-spesa-subtle text-left transition-colors cursor-pointer"
            >
              <Copy className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-[13.5px] font-bold text-slate-900 dark:text-stone-100">
                  Copia elenco
                </div>
                <div className="text-[12px] text-slate-500 dark:text-stone-400">
                  Esporta in formato testo [ ] / [x]
                </div>
              </div>
            </button>

            {!readOnly && missingInitialCount > 0 && (
              <button
                type="button"
                onClick={() => void handleRestoreMissingInitial()}
                className="w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl border border-slate-200/90 dark:border-spesa-border bg-white dark:bg-spesa-card hover:bg-slate-50 dark:hover:bg-spesa-subtle text-left transition-colors cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[13.5px] font-bold text-slate-900 dark:text-stone-100">
                    Ripristina mancanti ({missingInitialCount})
                  </div>
                  <div className="text-[12px] text-slate-500 dark:text-stone-400">
                    Reinserisce solo gli articoli rimossi dall&apos;elenco iniziale
                  </div>
                </div>
              </button>
            )}

            {!readOnly && stats.packedCount > 0 && (
              <div className="pt-1">
                {confirmUncheckAll ? (
                  <div className="rounded-2xl border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-950/30 p-3 space-y-2.5">
                    <p className="text-[12.5px] font-semibold text-amber-900 dark:text-amber-200">
                      Vuoi riportare tutti gli articoli ({stats.packedCount}) in &ldquo;Da mettere&rdquo;?
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleUncheckAll()}
                        className="flex-1 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-[13px] font-bold cursor-pointer"
                      >
                        Sì, svuota spunte
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmUncheckAll(false)}
                        className="px-3.5 py-2 rounded-xl border border-amber-300 dark:border-amber-500/40 text-amber-900 dark:text-amber-200 text-[13px] font-semibold cursor-pointer"
                      >
                        Annulla
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmUncheckAll(true)}
                    className="w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl border border-amber-200/90 dark:border-amber-500/30 bg-amber-50/55 dark:bg-amber-950/20 hover:bg-amber-50 dark:hover:bg-amber-950/35 text-left transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-bold text-amber-900 dark:text-amber-200">
                        Svuota tutte le spunte
                      </div>
                      <div className="text-[12px] text-amber-700/85 dark:text-amber-300/80">
                        Utile per ripartire da zero per un nuovo viaggio
                      </div>
                    </div>
                  </button>
                )}
              </div>
            )}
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
              Incolla una lista (anche in formato <span className="font-mono">[ ] oggetto</span> o{' '}
              <span className="font-mono">[x] oggetto</span>). Gli articoli già presenti vengono saltati.
            </p>
            <textarea
              rows={7}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder={'[ ] Caricatore auto\n[ ] Costume extra\nOcchiali di scorta'}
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

      {/* Edit Item Sheet */}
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
