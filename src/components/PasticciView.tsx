import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Camera,
  Image as ImageIcon,
  Laugh,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  PasticcioCategory,
  PasticcioRecord,
} from '../types/home';
import { deleteVaultFiles, getVaultFile, saveVaultFile } from '../utils/documentVault';
import {
  buildPasticcioPhotoFileKey,
  capitalizePasticcioTitle,
  PASTICCI_CATEGORIES,
} from '../utils/pasticciStore';
import {
  getAppSettings,
  subscribeAppSettings,
  updateAppSettings,
} from '../utils/appSettings';
import { triggerHaptic } from '../utils/haptics';
import { AccessUnlockBanner } from './AccessUnlockBanner';
import { PasticciMobileView, PasticcioSortField } from './PasticciMobileView';
import { SplitSortControl, SplitSortDirection, SplitSortOption } from './SplitSortControl';
import { SwipeableSheet } from './SwipeableSheet';

interface PasticciViewProps {
  entries: PasticcioRecord[];
  ownerUid?: string | null;
  readOnly?: boolean;
  onSignIn?: () => void;
  onAddEntry: (entry: Omit<PasticcioRecord, 'id'>) => Promise<string | undefined>;
  onUpdateEntry: (id: string, entry: Omit<PasticcioRecord, 'id'>) => Promise<void>;
  onDeleteEntry: (id: string) => Promise<void>;
}

const PASTICCI_SORT_OPTIONS: readonly SplitSortOption<PasticcioSortField>[] = [
  {
    key: 'order',
    label: 'Ordine raccolta',
    shortLabel: 'Ordine',
    defaultDir: 'desc',
    ascLabel: 'Dal #01 in avanti',
    descLabel: 'Più nuovi in cima',
  },
  {
    key: 'recent',
    label: 'Data episodio',
    shortLabel: 'Data',
    defaultDir: 'desc',
    ascLabel: 'Meno recenti prima',
    descLabel: 'Più recenti prima',
  },
  {
    key: 'title',
    label: 'Ordine alfabetico',
    shortLabel: 'Nome',
    defaultDir: 'asc',
    ascLabel: 'Dalla A alla Z',
    descLabel: 'Dalla Z alla A',
  },
];

function normalizeSearch(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function formatDateIt(iso?: string): string {
  if (!iso) return '';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return iso;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

export function PasticciView({
  entries,
  ownerUid,
  readOnly = false,
  onSignIn,
  onAddEntry,
  onUpdateEntry,
  onDeleteEntry,
}: PasticciViewProps) {
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState<'all' | PasticcioCategory>('all');
  const [onlyIconic, setOnlyIconic] = useState(false);
  const [sortField, setSortField] = useState<PasticcioSortField>(
    () => getAppSettings().pasticciSortField
  );
  const [sortDirection, setSortDirection] = useState<SplitSortDirection>(
    () => getAppSettings().pasticciSortDir
  );
  const sortFieldRef = useRef(sortField);
  sortFieldRef.current = sortField;
  const sortDirectionRef = useRef(sortDirection);
  sortDirectionRef.current = sortDirection;

  useEffect(() => {
    return subscribeAppSettings((next) => {
      if (next.pasticciSortField !== sortFieldRef.current) {
        setSortField(next.pasticciSortField);
      }
      if (next.pasticciSortDir !== sortDirectionRef.current) {
        setSortDirection(next.pasticciSortDir);
      }
    });
  }, []);

  const handleChangeSortKey = (key: PasticcioSortField, defaultDir: SplitSortDirection) => {
    setSortField(key);
    setSortDirection(defaultDir);
    updateAppSettings({ pasticciSortField: key, pasticciSortDir: defaultDir });
  };

  const handleToggleSortDirection = () => {
    setSortDirection((prev) => {
      const nextDir = prev === 'asc' ? 'desc' : 'asc';
      updateAppSettings({ pasticciSortDir: nextDir });
      return nextDir;
    });
  };

  // Vault photo ObjectURL cache
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});
  const [missingPhotoKeys, setMissingPhotoKeys] = useState<Record<string, boolean>>({});
  const photoUrlsRef = useRef<Record<string, string>>({});
  photoUrlsRef.current = photoUrls;
  const loadingPhotoKeysRef = useRef<Set<string>>(new Set());
  const [lightboxImageUrl, setLightboxImageUrl] = useState<string | null>(null);

  // Create / Edit modal state
  const [showForm, setShowForm] = useState(false);
  const [editingEntry, setEditingEntry] = useState<PasticcioRecord | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<PasticcioCategory>('Cucina & Spesa');
  const [dateIso, setDateIso] = useState('');
  const [notes, setNotes] = useState('');
  const [iconic, setIconic] = useState(false);
  const [pendingPhotoFile, setPendingPhotoFile] = useState<File | null>(null);
  const [pendingPhotoPreviewUrl, setPendingPhotoPreviewUrl] = useState<string | null>(null);
  const [removeExistingPhoto, setRemoveExistingPhoto] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Delete / favorite state
  const [pendingDelete, setPendingDelete] = useState<PasticcioRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Load vault photos cleanly
  useEffect(() => {
    let cancelled = false;
    const keysNeeded = Array.from(
      new Set(entries.map((e) => e.photoFileKey).filter((k): k is string => Boolean(k)))
    );

    for (const key of keysNeeded) {
      if (photoUrlsRef.current[key] || loadingPhotoKeysRef.current.has(key)) continue;
      loadingPhotoKeysRef.current.add(key);
      void getVaultFile(key, ownerUid || undefined)
        .then((stored) => {
          loadingPhotoKeysRef.current.delete(key);
          if (cancelled) return;
          if (!stored?.blob) {
            setMissingPhotoKeys((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
            return;
          }
          const objectUrl = URL.createObjectURL(stored.blob);
          setMissingPhotoKeys((prev) => {
            if (!prev[key]) return prev;
            const next = { ...prev };
            delete next[key];
            return next;
          });
          setPhotoUrls((prev) => {
            if (prev[key]) URL.revokeObjectURL(prev[key]);
            return { ...prev, [key]: objectUrl };
          });
        })
        .catch(() => {
          loadingPhotoKeysRef.current.delete(key);
          if (!cancelled) {
            setMissingPhotoKeys((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
          }
        });
    }

    return () => {
      cancelled = true;
    };
  }, [entries, ownerUid]);

  useEffect(() => {
    return () => {
      Object.values(photoUrlsRef.current).forEach((url) => {
        if (url) URL.revokeObjectURL(url);
      });
    };
  }, []);

  useEffect(() => {
    return () => {
      if (pendingPhotoPreviewUrl) URL.revokeObjectURL(pendingPhotoPreviewUrl);
    };
  }, [pendingPhotoPreviewUrl]);

  // Assign stable display numbers (#01..#N) in chronological/insertion order
  const numberedEntries = useMemo(() => {
    const ordered = [...entries].sort((a, b) => {
      const oa = a.orderIndex ?? Number.MAX_SAFE_INTEGER;
      const ob = b.orderIndex ?? Number.MAX_SAFE_INTEGER;
      if (oa !== ob) return oa - ob;
      const da = a.dateIso || '';
      const db = b.dateIso || '';
      if (da !== db) return da.localeCompare(db);
      return a.id.localeCompare(b.id);
    });
    return ordered.map((entry, idx) => ({
      entry,
      displayNumber: entry.orderIndex ?? idx + 1,
    }));
  }, [entries]);

  const stats = useMemo(() => {
    const catCounts: Record<string, number> = {};
    let iconicCount = 0;
    let maxOrder = 0;

    for (const item of numberedEntries) {
      const e = item.entry;
      catCounts[e.category] = (catCounts[e.category] || 0) + 1;
      if (e.iconic) iconicCount += 1;
      if (item.displayNumber > maxOrder) maxOrder = item.displayNumber;
    }

    let topCategory: { name: string; count: number } | null = null;
    for (const [name, count] of Object.entries(catCounts)) {
      if (!topCategory || count > topCategory.count) {
        topCategory = { name, count };
      }
    }

    return {
      catCounts,
      iconicCount,
      topCategory,
      nextOrderIndex: maxOrder + 1,
    };
  }, [numberedEntries]);

  const filteredEntries = useMemo(() => {
    const q = normalizeSearch(search);
    const list = numberedEntries.filter(({ entry }) => {
      if (filterCat !== 'all' && entry.category !== filterCat) return false;
      if (onlyIconic && !entry.iconic) return false;
      if (!q) return true;
      const haystack = normalizeSearch(
        [entry.title, entry.notes || '', entry.category, entry.dateIso || ''].join(' ')
      );
      return haystack.includes(q);
    });

    const dir = sortDirection === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sortField === 'title') {
        return a.entry.title.localeCompare(b.entry.title, 'it', { sensitivity: 'base' }) * dir;
      }
      if (sortField === 'recent') {
        const da = a.entry.dateIso || '';
        const db = b.entry.dateIso || '';
        if (da !== db) return da.localeCompare(db) * dir;
        return (a.displayNumber - b.displayNumber) * dir;
      }
      return (a.displayNumber - b.displayNumber) * dir;
    });
  }, [numberedEntries, search, filterCat, onlyIconic, sortField, sortDirection]);

  const hasActiveFilters = Boolean(search.trim() || filterCat !== 'all' || onlyIconic);

  function resetAllFilters() {
    setSearch('');
    setFilterCat('all');
    setOnlyIconic(false);
  }

  function resetForm(entry?: PasticcioRecord) {
    setFormError(null);
    if (pendingPhotoPreviewUrl) URL.revokeObjectURL(pendingPhotoPreviewUrl);
    setPendingPhotoFile(null);
    setPendingPhotoPreviewUrl(null);
    setRemoveExistingPhoto(false);

    if (entry) {
      setEditingEntry(entry);
      setTitle(entry.title);
      setCategory(entry.category);
      setDateIso(entry.dateIso || '');
      setNotes(entry.notes || '');
      setIconic(Boolean(entry.iconic));
    } else {
      setEditingEntry(null);
      setTitle('');
      setCategory('Cucina & Spesa');
      setDateIso(new Date().toISOString().slice(0, 10));
      setNotes('');
      setIconic(false);
    }
  }

  function openNewForm() {
    if (readOnly) return;
    triggerHaptic('selection');
    resetForm();
    setShowForm(true);
  }

  function openEditForm(entry: PasticcioRecord) {
    if (readOnly) return;
    triggerHaptic('selection');
    resetForm(entry);
    setShowForm(true);
  }

  function handlePickPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setFormError('Seleziona un file immagine valido (JPG, PNG, WEBP, HEIC).');
      return;
    }
    if (file.size > 12_000_000) {
      setFormError('L’immagine supera il limite massimo consentito (12 MB).');
      return;
    }
    setFormError(null);
    if (pendingPhotoPreviewUrl) URL.revokeObjectURL(pendingPhotoPreviewUrl);
    setPendingPhotoFile(file);
    setPendingPhotoPreviewUrl(URL.createObjectURL(file));
    setRemoveExistingPhoto(false);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (readOnly || saving) return;

    const cleanTitle = capitalizePasticcioTitle(title);
    if (!cleanTitle) {
      setFormError('Descrivi brevemente cosa è successo.');
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      let nextPhotoKey = removeExistingPhoto ? undefined : editingEntry?.photoFileKey;
      let nextPhotoName = removeExistingPhoto ? undefined : editingEntry?.photoFileName;
      let nextPhotoMime = removeExistingPhoto ? undefined : editingEntry?.photoFileMime;
      const oldPhotoKeyToDelete =
        editingEntry?.photoFileKey && (removeExistingPhoto || pendingPhotoFile)
          ? editingEntry.photoFileKey
          : undefined;

      if (pendingPhotoFile) {
        const targetKey = buildPasticcioPhotoFileKey(editingEntry?.id || cleanTitle);
        const savedVault = await saveVaultFile(
          targetKey,
          pendingPhotoFile,
          pendingPhotoFile.name || 'pasticcio.jpg',
          pendingPhotoFile.type || 'image/jpeg',
          ownerUid || undefined,
          {
            encrypt: false,
            storageMode: 'auto',
            groupKey: editingEntry ? `pasticcio:${editingEntry.id}` : `pasticcio:${targetKey}`,
            groupSection: 'Pasticci',
            groupTitle: cleanTitle.slice(0, 60),
            actionLabel: editingEntry ? 'Foto pasticcio aggiornata' : 'Foto pasticcio aggiunta',
            displayTitle: pendingPhotoFile.name || cleanTitle.slice(0, 50),
          }
        );
        nextPhotoKey = savedVault.key;
        nextPhotoName = savedVault.fileName;
        nextPhotoMime = savedVault.mimeType;
        if (savedVault.blob) {
          const objUrl = URL.createObjectURL(savedVault.blob);
          setPhotoUrls((prev) => {
            if (prev[savedVault.key]) URL.revokeObjectURL(prev[savedVault.key]);
            return { ...prev, [savedVault.key]: objUrl };
          });
        }
      }

      const payload: Omit<PasticcioRecord, 'id'> = {
        orderIndex: editingEntry?.orderIndex ?? stats.nextOrderIndex,
        title: cleanTitle,
        category,
        author: 'Roberta',
        dateIso: dateIso.trim() || undefined,
        notes: notes.trim() || undefined,
        iconic,
        photoFileKey: nextPhotoKey,
        photoFileName: nextPhotoName,
        photoFileMime: nextPhotoMime,
      };

      if (editingEntry) {
        await onUpdateEntry(editingEntry.id, payload);
      } else {
        await onAddEntry(payload);
      }

      if (oldPhotoKeyToDelete && oldPhotoKeyToDelete !== nextPhotoKey) {
        await deleteVaultFiles([oldPhotoKeyToDelete], ownerUid || undefined, {
          groupSection: 'Pasticci',
          groupTitle: cleanTitle.slice(0, 60),
          actionLabel: 'Vecchia foto rimossa',
          displayTitle: editingEntry?.photoFileName || cleanTitle.slice(0, 50),
        }).catch(() => {});
        setPhotoUrls((prev) => {
          const next = { ...prev };
          if (next[oldPhotoKeyToDelete]) {
            URL.revokeObjectURL(next[oldPhotoKeyToDelete]);
            delete next[oldPhotoKeyToDelete];
          }
          return next;
        });
      }

      triggerHaptic('success');
      setShowForm(false);
      resetForm();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Errore durante il salvataggio dell’episodio.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleIconic(entry: PasticcioRecord) {
    if (readOnly || togglingId) return;
    setTogglingId(entry.id);
    try {
      const { id, ...rest } = entry;
      await onUpdateEntry(id, { ...rest, iconic: !entry.iconic });
      triggerHaptic('selection');
    } finally {
      setTogglingId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!pendingDelete || deleting) return;
    setDeleting(true);
    try {
      const target = pendingDelete;
      await onDeleteEntry(target.id);
      if (target.photoFileKey) {
        await deleteVaultFiles([target.photoFileKey], ownerUid || undefined, {
          groupSection: 'Pasticci',
          groupTitle: target.title.slice(0, 60),
          actionLabel: 'Foto pasticcio eliminata',
          displayTitle: target.photoFileName || target.title.slice(0, 50),
        }).catch(() => {});
        setPhotoUrls((prev) => {
          const next = { ...prev };
          if (target.photoFileKey && next[target.photoFileKey]) {
            URL.revokeObjectURL(next[target.photoFileKey]);
            delete next[target.photoFileKey];
          }
          return next;
        });
      }
      setPendingDelete(null);
      triggerHaptic('success');
    } finally {
      setDeleting(false);
    }
  }

  const activeFormPhotoPreview =
    pendingPhotoPreviewUrl ||
    (!removeExistingPhoto && editingEntry?.photoFileKey
      ? photoUrls[editingEntry.photoFileKey]
      : undefined);

  return (
    <div className="max-w-5xl mx-auto pb-[max(1.75rem,env(safe-area-inset-bottom))]">
      <PasticciMobileView
        numberedEntries={numberedEntries}
        filteredEntries={filteredEntries}
        stats={stats}
        photoUrls={photoUrls}
        search={search}
        onChangeSearch={setSearch}
        filterCat={filterCat}
        onChangeFilterCat={setFilterCat}
        onlyIconic={onlyIconic}
        onToggleOnlyIconic={() => setOnlyIconic((prev) => !prev)}
        sortField={sortField}
        sortDirection={sortDirection}
        sortOptions={PASTICCI_SORT_OPTIONS}
        onChangeSortKey={handleChangeSortKey}
        onToggleSortDirection={handleToggleSortDirection}
        hasActiveFilters={hasActiveFilters}
        onResetFilters={resetAllFilters}
        readOnly={readOnly}
        onSignIn={onSignIn}
        togglingId={togglingId}
        onToggleIconic={handleToggleIconic}
        onOpenNewForm={openNewForm}
        onOpenEditForm={openEditForm}
        onRequestDelete={setPendingDelete}
        onOpenLightbox={setLightboxImageUrl}
      />

      <div className="hidden md:block space-y-4 sm:space-y-5">
      {readOnly && (
        <AccessUnlockBanner
          isSignedIn={!readOnly}
          onSignIn={onSignIn}
          pageName="Pasticci"
          unlockedFeatures={[
            'Aggiungere nuovi episodi al diario di famiglia',
            'Modificare note, date o allegare foto ricordo',
            'Segnare gli episodi più iconici',
          ]}
        />
      )}

      {/* Editorial Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-rose-500/15 text-rose-600 dark:bg-rose-400/18 dark:text-rose-300 flex items-center justify-center shrink-0">
            <Laugh className="w-5 h-5" strokeWidth={2} />
          </span>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-stone-100 truncate">
              I Pasticci di Roberta
            </h1>
            <p className="text-xs text-slate-500 dark:text-stone-400 tabular-nums">
              {entries.length} {entries.length === 1 ? 'episodio' : 'episodi'}
              {stats.iconicCount > 0 ? ` · ${stats.iconicCount} iconici` : ''}
              {stats.topCategory ? ` · Top: ${stats.topCategory.name}` : ''}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={readOnly}
          onClick={openNewForm}
          className="min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-brand-600 hover:bg-brand-700 text-white dark:bg-brand-400 dark:hover:bg-brand-300 dark:text-slate-950 shadow-xs transition-colors disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Nuovo pasticcio</span>
        </button>
      </div>

      {/* Flat Scoreboard Summary */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        <div className="rounded-2xl border border-stone-200/90 dark:border-white/[0.08] bg-white/95 dark:bg-white/[0.04] px-3.5 py-3">
          <div className="text-[11px] font-medium text-slate-500 dark:text-stone-400">
            Totale archivio
          </div>
          <div className="text-lg sm:text-xl font-bold text-slate-900 dark:text-stone-100 tabular-nums mt-0.5">
            {entries.length}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-stone-400 truncate tabular-nums">
            Episodi di Roberta
          </div>
        </div>

        <div className="rounded-2xl border border-stone-200/90 dark:border-white/[0.08] bg-white/95 dark:bg-white/[0.04] px-3.5 py-3 min-w-0">
          <div className="text-[11px] font-medium text-slate-500 dark:text-stone-400">
            Categoria top
          </div>
          <div className="text-sm sm:text-base font-bold text-slate-900 dark:text-stone-100 truncate mt-1">
            {stats.topCategory ? stats.topCategory.name : '—'}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-stone-400 tabular-nums">
            {stats.topCategory ? `${stats.topCategory.count} episodi` : 'Nessun dato'}
          </div>
        </div>

        <div className="rounded-2xl border border-stone-200/90 dark:border-white/[0.08] bg-white/95 dark:bg-white/[0.04] px-3.5 py-3">
          <div className="text-[11px] font-medium text-slate-500 dark:text-stone-400">
            Hall of Fame
          </div>
          <div className="text-lg sm:text-xl font-bold text-amber-600 dark:text-amber-300 tabular-nums mt-0.5">
            {stats.iconicCount}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-stone-400 truncate">
            Episodi iconici
          </div>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="rounded-2xl border border-stone-200/90 dark:border-white/[0.08] bg-white/95 dark:bg-white/[0.04] p-3 sm:p-3.5 space-y-2.5">
        <div className="flex flex-col md:flex-row md:items-center gap-2.5">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 dark:text-stone-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cerca episodio, parola chiave o nota..."
              className="w-full min-h-[40px] sm:min-h-[36px] pl-9 pr-8 py-1.5 text-xs rounded-xl border border-stone-200 dark:border-white/[0.1] bg-stone-50/70 dark:bg-slate-950/60 text-slate-900 dark:text-stone-100 placeholder:text-slate-400 dark:placeholder:text-stone-500 focus:outline-none focus:ring-2 focus:ring-brand-500/40"
            />
            {search && (
              <button
                type="button"
                aria-label="Pulisci ricerca"
                onClick={() => setSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-stone-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">

            <button
              type="button"
              onClick={() => setOnlyIconic((prev) => !prev)}
              aria-pressed={onlyIconic}
              className={`min-h-[36px] sm:min-h-[30px] inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-xl border transition-colors whitespace-nowrap ${
                onlyIconic
                  ? 'border-amber-400/70 bg-amber-50 text-amber-800 dark:border-amber-400/50 dark:bg-amber-500/15 dark:text-amber-200'
                  : 'border-stone-200 dark:border-white/[0.1] bg-white/80 dark:bg-white/[0.04] text-slate-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/[0.08]'
              }`}
            >
              <Star
                className={`w-3.5 h-3.5 ${
                  onlyIconic ? 'fill-amber-500 text-amber-500' : 'text-slate-400 dark:text-stone-400'
                }`}
              />
              <span>Iconici</span>
            </button>

            <SplitSortControl
              size="sm"
              options={PASTICCI_SORT_OPTIONS}
              value={sortField}
              direction={sortDirection}
              onChangeKey={handleChangeSortKey}
              onToggleDirection={handleToggleSortDirection}
            />
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            type="button"
            onClick={() => setFilterCat('all')}
            className={`min-h-[34px] sm:min-h-[28px] px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
              filterCat === 'all'
                ? 'bg-brand-600 text-white dark:bg-brand-400 dark:text-slate-950'
                : 'bg-stone-100/80 dark:bg-white/[0.05] text-slate-600 dark:text-stone-300 hover:bg-stone-200/70 dark:hover:bg-white/[0.09]'
            }`}
          >
            Tutti ({entries.length})
          </button>
          {PASTICCI_CATEGORIES.map((cat) => {
            const count = stats.catCounts[cat] || 0;
            const active = filterCat === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setFilterCat(cat)}
                className={`min-h-[34px] sm:min-h-[28px] px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  active
                    ? 'bg-brand-600 text-white dark:bg-brand-400 dark:text-slate-950'
                    : 'bg-stone-100/80 dark:bg-white/[0.05] text-slate-600 dark:text-stone-300 hover:bg-stone-200/70 dark:hover:bg-white/[0.09]'
                }`}
              >
                {cat}
                {count > 0 ? ` (${count})` : ''}
              </button>
            );
          })}
        </div>
      </div>

      {/* Episodes List */}
      {filteredEntries.length === 0 ? (
        <div className="rounded-2xl border border-stone-200/90 dark:border-white/[0.08] bg-white/80 dark:bg-white/[0.03] px-5 py-10 text-center space-y-2.5">
          <p className="text-sm font-semibold text-slate-700 dark:text-stone-200">
            Nessun episodio trovato con questi filtri
          </p>
          <button
            type="button"
            onClick={resetAllFilters}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border border-stone-200 dark:border-white/[0.1] hover:bg-stone-100 dark:hover:bg-white/[0.06] text-slate-700 dark:text-stone-200 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reimposta filtri</span>
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredEntries.map(({ entry, displayNumber }) => {
            const photoUrl = entry.photoFileKey ? photoUrls[entry.photoFileKey] : undefined;
            const metaLine = [
              entry.category,
              entry.dateIso ? formatDateIt(entry.dateIso) : '',
            ]
              .filter(Boolean)
              .join(' · ');

            return (
              <article
                key={entry.id}
                className="rounded-2xl border border-stone-200/90 dark:border-white/[0.08] bg-white/95 hover:bg-white dark:bg-white/[0.04] dark:hover:bg-white/[0.06] p-3.5 sm:p-4 transition-colors"
              >
                <div className="flex items-start gap-3">
                  {/* Episode Number */}
                  <div className="w-9 h-9 rounded-xl bg-stone-100 dark:bg-white/[0.06] text-slate-600 dark:text-stone-300 font-mono text-xs font-bold tabular-nums flex items-center justify-center shrink-0 mt-0.5">
                    #{String(displayNumber).padStart(2, '0')}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <h2 className="text-sm sm:text-[15px] font-semibold text-slate-900 dark:text-stone-100 leading-snug">
                          {entry.title}
                        </h2>
                        <p className="text-[11px] font-medium text-slate-500 dark:text-stone-400 tabular-nums">
                          {metaLine}
                        </p>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-0.5 shrink-0 -mr-1">
                        <button
                          type="button"
                          disabled={readOnly || togglingId === entry.id}
                          aria-label={
                            entry.iconic ? 'Rimuovi dagli iconici' : 'Segna come iconico'
                          }
                          title={entry.iconic ? 'Episodio iconico' : 'Segna come iconico'}
                          onClick={() => void handleToggleIconic(entry)}
                          className="w-9 h-9 sm:w-8 sm:h-8 inline-flex items-center justify-center rounded-lg hover:bg-stone-100 dark:hover:bg-white/[0.08] transition-colors disabled:opacity-60"
                        >
                          <Star
                            className={`w-4 h-4 ${
                              entry.iconic
                                ? 'fill-amber-500 text-amber-500'
                                : 'text-slate-300 dark:text-stone-600 hover:text-amber-500'
                            }`}
                          />
                        </button>
                        {!readOnly && (
                          <>
                            <button
                              type="button"
                              aria-label="Modifica episodio"
                              title="Modifica"
                              onClick={() => openEditForm(entry)}
                              className="w-9 h-9 sm:w-8 sm:h-8 inline-flex items-center justify-center rounded-lg text-slate-400 dark:text-stone-500 hover:text-slate-900 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-white/[0.08] transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label="Elimina episodio"
                              title="Elimina"
                              onClick={() => setPendingDelete(entry)}
                              className="w-9 h-9 sm:w-8 sm:h-8 inline-flex items-center justify-center rounded-lg text-slate-400 dark:text-stone-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {entry.notes && (
                      <p className="text-xs text-slate-600 dark:text-stone-300 leading-relaxed bg-stone-50/80 dark:bg-white/[0.03] border border-stone-200/70 dark:border-white/[0.06] rounded-xl px-3 py-2">
                        {entry.notes}
                      </p>
                    )}

                    {entry.photoFileKey && (
                      <div className="pt-1">
                        {photoUrl ? (
                          <button
                            type="button"
                            onClick={() => setLightboxImageUrl(photoUrl)}
                            className="inline-block rounded-xl overflow-hidden border border-stone-200 dark:border-white/[0.1] bg-stone-100 dark:bg-white/[0.04]"
                          >
                            <img
                              src={photoUrl}
                              alt={entry.title}
                              referrerPolicy="no-referrer"
                              className="h-28 w-44 object-cover hover:scale-[1.02] transition-transform"
                            />
                          </button>
                        ) : !missingPhotoKeys[entry.photoFileKey] ? (
                          <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 dark:text-stone-500">
                            <Loader2 className="w-3 h-3 animate-spin" />
                            <span>Caricamento foto...</span>
                          </span>
                        ) : null}
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
      </div>

      {/* Create / Edit Modal */}
      {showForm && (
        <SwipeableSheet
          portal
          asForm
          onSubmit={handleSubmit}
          disabled={saving}
          mobileBreakpoint="sm"
          onDismiss={() => {
            if (!saving) {
              setShowForm(false);
              resetForm();
            }
          }}
          backdropClassName="fixed inset-0 z-[92] bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          sheetClassName="w-full sm:max-w-lg max-h-[min(92dvh,100%)] flex flex-col rounded-t-3xl sm:rounded-2xl border-t sm:border border-stone-200 dark:border-white/[0.12] bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
          ariaLabel={editingEntry ? 'Modifica episodio' : 'Nuovo pasticcio'}
        >
          <div className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0">
            <div className="w-10 h-1.5 rounded-full bg-stone-300 dark:bg-stone-700" />
          </div>

          <div className="px-4 sm:px-5 py-3 border-b border-stone-200 dark:border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-xl bg-rose-500/15 text-rose-600 dark:bg-rose-400/18 dark:text-rose-300 flex items-center justify-center shrink-0">
                <Laugh className="w-4 h-4" />
              </span>
              <h2 className="text-sm font-bold text-slate-900 dark:text-stone-100 truncate">
                {editingEntry ? 'Modifica episodio' : 'Nuovo pasticcio'}
              </h2>
            </div>
            <button
              type="button"
              disabled={saving}
              aria-label="Chiudi modulo"
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
              className="min-w-[40px] min-h-[40px] sm:min-w-[32px] sm:min-h-[32px] -mr-1 inline-flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-white/[0.08]"
            >
              <X className="w-5 h-5 sm:w-4 sm:h-4" />
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-4 space-y-3.5">
            {formError && (
              <div
                role="alert"
                className="px-3.5 py-2.5 rounded-xl border border-rose-200 dark:border-rose-500/35 bg-rose-50 dark:bg-rose-500/15 text-xs text-rose-800 dark:text-rose-200 font-medium"
              >
                {formError}
              </div>
            )}

            <div className="space-y-1">
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-stone-300">
                Cosa è successo? *
              </label>
              <textarea
                required
                rows={3}
                maxLength={320}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Es. Ha lasciato le chiavi dentro casa e siamo dovuti entrare dal balcone..."
                className="w-full px-3 py-2 text-xs leading-relaxed rounded-xl border border-stone-200 dark:border-white/[0.12] bg-white dark:bg-slate-950/70 text-slate-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-brand-500/40 resize-y"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-stone-300">
                  Categoria
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as PasticcioCategory)}
                  className="w-full min-h-[42px] sm:min-h-[36px] px-3 py-1.5 text-xs rounded-xl border border-stone-200 dark:border-white/[0.12] bg-white dark:bg-slate-950/70 text-slate-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                >
                  {PASTICCI_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-stone-300">
                  Data (opzionale)
                </label>
                <div className="relative">
                  <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="date"
                    value={dateIso}
                    onChange={(e) => setDateIso(e.target.value)}
                    className="w-full min-h-[42px] sm:min-h-[36px] pl-8 pr-2.5 py-1.5 text-xs rounded-xl border border-stone-200 dark:border-white/[0.12] bg-white dark:bg-slate-950/70 text-slate-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-stone-300">
                Retroscena / Note (opzionale)
              </label>
              <textarea
                rows={2}
                maxLength={800}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder='Es. Reazione finale, testimoni o frase storica...'
                className="w-full px-3 py-2 text-xs leading-relaxed rounded-xl border border-stone-200 dark:border-white/[0.12] bg-white dark:bg-slate-950/70 text-slate-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-brand-500/40 resize-y"
              />
            </div>

            {/* Photo picker */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-stone-300">
                Foto ricordo (opzionale)
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePickPhoto}
                className="hidden"
              />
              {activeFormPhotoPreview ? (
                <div className="rounded-xl border border-stone-200 dark:border-white/[0.1] overflow-hidden bg-stone-100 dark:bg-white/[0.04]">
                  <img
                    src={activeFormPhotoPreview}
                    alt="Anteprima foto episodio"
                    className="w-full h-32 object-cover"
                  />
                  <div className="px-2.5 py-2 flex items-center justify-between gap-2 bg-white/95 dark:bg-slate-900/90 border-t border-stone-200/80 dark:border-white/[0.08]">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-600 dark:text-brand-400 hover:underline"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>Cambia foto</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (pendingPhotoPreviewUrl) URL.revokeObjectURL(pendingPhotoPreviewUrl);
                        setPendingPhotoFile(null);
                        setPendingPhotoPreviewUrl(null);
                        setRemoveExistingPhoto(true);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:underline"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Rimuovi</span>
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full min-h-[58px] px-3 py-2.5 rounded-xl border border-dashed border-stone-300 dark:border-white/[0.16] hover:border-brand-500/60 dark:hover:border-brand-400/50 bg-stone-50/70 dark:bg-white/[0.03] flex items-center justify-center gap-2 text-xs font-semibold text-slate-600 dark:text-stone-300 transition-colors"
                >
                  <ImageIcon className="w-4 h-4 text-slate-400 dark:text-stone-400" />
                  <span>Aggiungi una foto (facoltativo)</span>
                </button>
              )}
            </div>

            <label className="inline-flex items-center gap-2.5 cursor-pointer select-none pt-0.5">
              <input
                type="checkbox"
                checked={iconic}
                onChange={(e) => setIconic(e.target.checked)}
                className="w-4 h-4 rounded border-stone-300 dark:border-stone-600 text-amber-500 focus:ring-amber-500"
              />
              <span className="text-xs font-medium text-slate-700 dark:text-stone-200 inline-flex items-center gap-1.5">
                <Star
                  className={`w-3.5 h-3.5 ${
                    iconic ? 'fill-amber-500 text-amber-500' : 'text-slate-400'
                  }`}
                />
                Segna tra gli episodi iconici
              </span>
            </label>
          </div>

          <div className="px-4 sm:px-5 py-3.5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-3.5 border-t border-stone-200 dark:border-white/[0.08] bg-stone-50/80 dark:bg-slate-950/60 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 shrink-0">
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-[36px] px-4 py-1.5 text-xs font-medium rounded-xl border border-stone-300 dark:border-white/[0.12] text-slate-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/[0.08] disabled:opacity-50"
            >
              Annulla
            </button>
            <button
              type="submit"
              disabled={saving}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-xl bg-brand-600 hover:bg-brand-700 text-white dark:bg-brand-400 dark:hover:bg-brand-300 dark:text-slate-950 disabled:opacity-60"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>
                {saving
                  ? 'Salvataggio...'
                  : editingEntry
                    ? 'Salva modifiche'
                    : 'Salva episodio'}
              </span>
            </button>
          </div>
        </SwipeableSheet>
      )}

      {/* Delete Confirmation Modal */}
      {pendingDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Conferma eliminazione episodio"
          onClick={() => {
            if (!deleting) setPendingDelete(null);
          }}
          className="fixed inset-0 z-[95] bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 safe-sheet-backdrop"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border-t sm:border border-stone-200 dark:border-white/[0.12] bg-white dark:bg-slate-900 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5 space-y-4 shadow-2xl"
          >
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-slate-900 dark:text-stone-100">
                Eliminare questo episodio?
              </h3>
              <p className="text-xs text-slate-500 dark:text-stone-400 leading-relaxed line-clamp-3">
                “{pendingDelete.title}”
              </p>
            </div>
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setPendingDelete(null)}
                className="w-full sm:w-auto min-h-[42px] sm:min-h-[34px] px-3.5 py-1.5 text-xs font-medium rounded-xl border border-stone-300 dark:border-white/[0.12] text-slate-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/[0.08]"
              >
                Annulla
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="w-full sm:w-auto min-h-[42px] sm:min-h-[34px] inline-flex items-center justify-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-xl bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-60"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{deleting ? 'Eliminazione...' : 'Elimina'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox */}
      {lightboxImageUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Foto episodio"
          onClick={() => setLightboxImageUrl(null)}
          className="fixed inset-0 z-[100] bg-black/85 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <button
            type="button"
            aria-label="Chiudi immagine"
            onClick={() => setLightboxImageUrl(null)}
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxImageUrl}
            alt="Foto episodio ingrandita"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[88dvh] rounded-2xl object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  );
}
