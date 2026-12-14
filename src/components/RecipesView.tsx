import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Camera,
  Check,
  ChefHat,
  Clock,
  Copy,
  ExternalLink,
  Image as ImageIcon,
  LayoutGrid,
  Link2,
  Loader2,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Star,
  Trash2,
  Users,
  UtensilsCrossed,
  X,
  ZoomIn,
} from 'lucide-react';
import { RecipeAuthor, RecipeCategory, RecipePhotoFraming, RecipeRecord } from '../types/home';
import { deleteVaultFiles, getVaultFile, saveVaultFile } from '../utils/documentVault';
import {
  buildRecipePhotoFileKey,
  capitalizeRecipeTitle,
  extractIngredientArtName,
  formatMinutesLabel,
  formatRecipeLinkHost,
  getRecipeTotalMinutes,
  getSmartRecipeNameSuggestions,
  inferRecipeCategory,
  normalizeIngredientsList,
  RECIPE_CATEGORIES,
  RecipeNameSuggestion,
  resolveDefaultRecipeAuthor,
  sanitizeRecipeLinkUrl,
} from '../utils/recipesStore';
import {
  DEFAULT_RECIPE_PHOTO_FRAMING,
  DishPhotoCandidate,
  getDefaultRecipeCover,
  isUsableOnlinePhotoUrl,
  useOnlineDishPhotoCandidates,
  useOnlineDishPhotosMap,
} from '../utils/recipeDefaultCover';
import { triggerHaptic } from '../utils/haptics';
import { AccessUnlockBanner } from './AccessUnlockBanner';
import { FramedRecipePhoto, normalizeRecipeFraming } from './FramedRecipePhoto';
import { GroceryProductArt } from './GroceryProductArt';
import { RecipeDishCoverArt } from './RecipeDishCoverArt';
import { RecipesMobileView, RecipeSortField } from './RecipesMobileView';
import { SplitSortControl, SplitSortDirection, SplitSortOption } from './SplitSortControl';
import { SwipeableSheet } from './SwipeableSheet';

interface RecipesViewProps {
  recipes: RecipeRecord[];
  ownerUid?: string | null;
  userEmail?: string | null;
  readOnly?: boolean;
  onSignIn?: () => void;
  onAddRecipe: (recipe: Omit<RecipeRecord, 'id'>) => Promise<string | undefined>;
  onUpdateRecipe: (id: string, recipe: Omit<RecipeRecord, 'id'>) => Promise<void>;
  onDeleteRecipe: (id: string) => Promise<void>;
}

const RECIPE_SORT_OPTIONS: readonly SplitSortOption<RecipeSortField>[] = [
  {
    key: 'recent',
    label: 'Più recenti',
    shortLabel: 'Recenti',
    defaultDir: 'desc',
    ascLabel: 'Meno recenti',
    descLabel: 'Più recenti',
  },
  {
    key: 'title',
    label: 'Nome ricetta',
    shortLabel: 'Nome',
    defaultDir: 'asc',
    ascLabel: 'Dalla A alla Z',
    descLabel: 'Dalla Z alla A',
  },
  {
    key: 'time',
    label: 'Tempo totale',
    shortLabel: 'Tempo',
    defaultDir: 'asc',
    ascLabel: 'Più veloci prima',
    descLabel: 'Più lunghe prima',
  },
];

function parsePreparationSteps(raw: string): string[] {
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:\d+[).:-]|\-|•|\*)\s+/, '').trim())
    .filter(Boolean);
  return lines;
}

function normalizeSearch(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function RecipesView({
  recipes,
  ownerUid,
  userEmail,
  readOnly = false,
  onSignIn,
  onAddRecipe,
  onUpdateRecipe,
  onDeleteRecipe,
}: RecipesViewProps) {
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState<'all' | RecipeCategory>('all');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [onlyQuick, setOnlyQuick] = useState(false);
  const [sortField, setSortField] = useState<RecipeSortField>('recent');
  const [sortDirection, setSortDirection] = useState<SplitSortDirection>('desc');

  // Photo ObjectURL cache keyed by `photoFileKey`
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});
  const [missingPhotoKeys, setMissingPhotoKeys] = useState<Record<string, boolean>>({});
  const photoUrlsRef = useRef<Record<string, string>>({});
  photoUrlsRef.current = photoUrls;
  const loadingPhotoKeysRef = useRef<Set<string>>(new Set());

  // Detail/Cook modal state
  const [selectedRecipeId, setSelectedRecipeId] = useState<string | null>(null);
  const [checkedByRecipe, setCheckedByRecipe] = useState<Record<string, Record<number, boolean>>>({});
  const [copiedIngredientsId, setCopiedIngredientsId] = useState<string | null>(null);
  const [lightboxImageUrl, setLightboxImageUrl] = useState<string | null>(null);

  // Create/Edit modal state
  const [showForm, setShowForm] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState<RecipeRecord | null>(null);
  const [title, setTitle] = useState('');
  const [titleFocused, setTitleFocused] = useState(false);
  const [titleHighlightIdx, setTitleHighlightIdx] = useState(-1);
  const [category, setCategory] = useState<RecipeCategory>('Primi');
  const [categoryManuallySet, setCategoryManuallySet] = useState(false);
  const [author, setAuthor] = useState<RecipeAuthor>(() => resolveDefaultRecipeAuthor(userEmail));
  const [servings, setServings] = useState('');
  const [prepMinutes, setPrepMinutes] = useState('');
  const [cookMinutes, setCookMinutes] = useState('');
  const [ingredientsText, setIngredientsText] = useState('');
  const [ingredientDraft, setIngredientDraft] = useState('');
  const [preparationText, setPreparationText] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [favorite, setFavorite] = useState(false);

  // Photo picker state inside form
  const [pendingPhotoFile, setPendingPhotoFile] = useState<File | null>(null);
  const [pendingPhotoPreviewUrl, setPendingPhotoPreviewUrl] = useState<string | null>(null);
  const [selectedOnlinePhotoUrl, setSelectedOnlinePhotoUrl] = useState<string | null>(null);
  const [showOnlineGalleryGrid, setShowOnlineGalleryGrid] = useState(false);
  const [removeExistingPhoto, setRemoveExistingPhoto] = useState(false);
  const [photoFraming, setPhotoFraming] = useState<RecipePhotoFraming>(DEFAULT_RECIPE_PHOTO_FRAMING);
  const [brokenPhotoUrls, setBrokenPhotoUrls] = useState<Record<string, boolean>>({});
  const [photoRefreshNonce, setPhotoRefreshNonce] = useState(0);
  const [photoInlineError, setPhotoInlineError] = useState<string | null>(null);
  const currentFormOnlineUrlRef = useRef<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Delete confirmation & favorite toggle loading
  const [pendingDelete, setPendingDelete] = useState<RecipeRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [togglingFavId, setTogglingFavId] = useState<string | null>(null);

  // Load vault photos for recipes cleanly
  useEffect(() => {
    let cancelled = false;
    const keysNeeded = Array.from(
      new Set(
        recipes
          .map((r) => r.photoFileKey)
          .filter((k): k is string => Boolean(k))
      )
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
            if (prev[key]) {
              URL.revokeObjectURL(prev[key]);
            }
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
  }, [recipes, ownerUid]);

  // Revoke all photo ObjectURLs on unmount
  useEffect(() => {
    return () => {
      Object.values(photoUrlsRef.current).forEach((url) => {
        if (url) URL.revokeObjectURL(url);
      });
    };
  }, []);

  // Revoke pending local photo preview when replaced or cleared
  useEffect(() => {
    return () => {
      if (pendingPhotoPreviewUrl) {
        URL.revokeObjectURL(pendingPhotoPreviewUrl);
      }
    };
  }, [pendingPhotoPreviewUrl]);

  const selectedRecipe = useMemo(
    () => (selectedRecipeId ? recipes.find((r) => r.id === selectedRecipeId) || null : null),
    [recipes, selectedRecipeId]
  );

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const r of recipes) {
      map[r.category] = (map[r.category] || 0) + 1;
    }
    return map;
  }, [recipes]);

  const favoritesCount = useMemo(
    () => recipes.filter((r) => r.favorite).length,
    [recipes]
  );

  const quickCount = useMemo(
    () =>
      recipes.filter((r) => {
        const t = getRecipeTotalMinutes(r);
        return typeof t === 'number' && t > 0 && t <= 30;
      }).length,
    [recipes]
  );

  const filteredRecipes = useMemo(() => {
    const q = normalizeSearch(search);
    const list = recipes.filter((r) => {
      if (filterCat !== 'all' && r.category !== filterCat) return false;
      if (onlyFavorites && !r.favorite) return false;
      if (onlyQuick) {
        const t = getRecipeTotalMinutes(r);
        if (typeof t !== 'number' || t <= 0 || t > 30) return false;
      }
      if (!q) return true;
      const haystack = normalizeSearch(
        [
          r.title,
          r.category,
          r.ingredients.join(' '),
          r.preparation,
          r.notes || '',
        ].join(' ')
      );
      return haystack.includes(q);
    });

    const dir = sortDirection === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sortField === 'title') {
        return a.title.localeCompare(b.title, 'it', { sensitivity: 'base' }) * dir;
      }
      if (sortField === 'time') {
        const ta = getRecipeTotalMinutes(a) ?? (dir === 1 ? 99999 : -1);
        const tb = getRecipeTotalMinutes(b) ?? (dir === 1 ? 99999 : -1);
        if (ta !== tb) return (ta - tb) * dir;
        return a.title.localeCompare(b.title, 'it', { sensitivity: 'base' });
      }
      // recent
      const da = a.updatedAt || '';
      const db = b.updatedAt || '';
      if (da !== db) return da.localeCompare(db) * dir;
      return b.id.localeCompare(a.id) * dir;
    });
  }, [recipes, search, filterCat, onlyFavorites, onlyQuick, sortField, sortDirection]);

  const hasActiveFilters = Boolean(
    search.trim() || filterCat !== 'all' || onlyFavorites || onlyQuick
  );

  function resetAllFilters() {
    setSearch('');
    setFilterCat('all');
    setOnlyFavorites(false);
    setOnlyQuick(false);
  }

  const parsedIngredientsPreview = useMemo(
    () => normalizeIngredientsList(ingredientsText),
    [ingredientsText]
  );

  const autoInferredCategory = useMemo(() => {
    if (!showForm || editingRecipe) return null;
    const draftClean = ingredientDraft.replace(/^[\s\-•*·]+/, '').trim();
    const ings = draftClean ? [...parsedIngredientsPreview, draftClean] : parsedIngredientsPreview;
    return inferRecipeCategory(title, ings);
  }, [showForm, editingRecipe, title, parsedIngredientsPreview, ingredientDraft]);

  const titleSuggestions = useMemo(() => {
    if (!showForm || !titleFocused) return [];
    return getSmartRecipeNameSuggestions(title, 6);
  }, [showForm, titleFocused, title]);

  const suggestionCoverQueries = useMemo(
    () =>
      titleSuggestions.map((s) => ({
        key: s.title,
        title: s.title,
        category: s.category,
      })),
    [titleSuggestions]
  );

  const suggestionOnlineCovers = useOnlineDishPhotosMap(
    suggestionCoverQueries,
    showForm && titleFocused && titleSuggestions.length > 0
  );

  const recipeCoverQueries = useMemo(
    () =>
      recipes
        .filter(
          (r) =>
            (!r.photoFileKey || Boolean(missingPhotoKeys[r.photoFileKey])) &&
            (!isUsableOnlinePhotoUrl(r.defaultPhotoUrl) ||
              Boolean(r.defaultPhotoUrl && brokenPhotoUrls[r.defaultPhotoUrl]))
        )
        .map((r) => ({ key: r.id, title: r.title, category: r.category })),
    [recipes, missingPhotoKeys, brokenPhotoUrls]
  );

  const onlineRecipeCovers = useOnlineDishPhotosMap(recipeCoverQueries, recipes.length > 0);

  useEffect(() => {
    setTitleHighlightIdx(-1);
  }, [title, titleFocused]);

  useEffect(() => {
    if (!showForm || editingRecipe || categoryManuallySet) return;
    setCategory(autoInferredCategory || 'Primi');
  }, [showForm, editingRecipe, categoryManuallySet, autoInferredCategory]);

  function resetForm(recipe?: RecipeRecord) {
    setFormError(null);
    if (pendingPhotoPreviewUrl) {
      URL.revokeObjectURL(pendingPhotoPreviewUrl);
    }
    setPendingPhotoFile(null);
    setPendingPhotoPreviewUrl(null);
    setSelectedOnlinePhotoUrl(null);
    setShowOnlineGalleryGrid(false);
    setPhotoRefreshNonce(0);
    setRemoveExistingPhoto(false);
    setPhotoFraming(
      recipe ? normalizeRecipeFraming(recipe.photoFraming) : DEFAULT_RECIPE_PHOTO_FRAMING
    );
    setPhotoInlineError(null);

    if (recipe) {
      setEditingRecipe(recipe);
      setTitle(recipe.title);
      setTitleFocused(false);
      setTitleHighlightIdx(-1);
      setCategory(recipe.category);
      setCategoryManuallySet(true);
      setAuthor(recipe.author);
      setServings(recipe.servings || '');
      setPrepMinutes(recipe.prepMinutes ? String(recipe.prepMinutes) : '');
      setCookMinutes(recipe.cookMinutes ? String(recipe.cookMinutes) : '');
      setIngredientsText(recipe.ingredients.join('\n'));
      setIngredientDraft('');
      setPreparationText(recipe.preparation);
      setLinkUrl(recipe.linkUrl || '');
      setNotes(recipe.notes || '');
      setFavorite(Boolean(recipe.favorite));
    } else {
      setEditingRecipe(null);
      setTitle('');
      setTitleFocused(false);
      setTitleHighlightIdx(-1);
      setCategory('Primi');
      setCategoryManuallySet(false);
      setAuthor(resolveDefaultRecipeAuthor(userEmail));
      setServings('');
      setPrepMinutes('');
      setCookMinutes('');
      setIngredientsText('');
      setIngredientDraft('');
      setPreparationText('');
      setLinkUrl('');
      setNotes('');
      setFavorite(false);
    }
  }

  function handleSelectTitleSuggestion(suggestion: RecipeNameSuggestion) {
    triggerHaptic('selection');
    setTitle(suggestion.title);
    setSelectedOnlinePhotoUrl(null);
    setRemoveExistingPhoto(false);
    if (!editingRecipe && !categoryManuallySet) {
      setCategory(suggestion.category);
    }
    setTitleFocused(false);
    setTitleHighlightIdx(-1);
  }

  function handleAddIngredientDraft() {
    const clean = ingredientDraft.replace(/^[\s\-•*·]+/, '').trim();
    if (!clean) return;
    triggerHaptic('selection');
    setIngredientsText((prev) => {
      const existing = normalizeIngredientsList(prev);
      return [...existing, clean].join('\n');
    });
    setIngredientDraft('');
  }

  function handleRemoveIngredientAt(indexToRemove: number) {
    triggerHaptic('light');
    setIngredientsText((prev) => {
      const existing = normalizeIngredientsList(prev);
      return existing.filter((_, idx) => idx !== indexToRemove).join('\n');
    });
  }

  function openNewRecipeForm() {
    if (readOnly) return;
    triggerHaptic('selection');
    resetForm();
    setShowForm(true);
  }

  function openEditRecipeForm(recipe: RecipeRecord) {
    if (readOnly) return;
    triggerHaptic('selection');
    resetForm(recipe);
    setSelectedRecipeId(null);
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
    if (pendingPhotoPreviewUrl) {
      URL.revokeObjectURL(pendingPhotoPreviewUrl);
    }
    const preview = URL.createObjectURL(file);
    setPendingPhotoFile(file);
    setPendingPhotoPreviewUrl(preview);
    setSelectedOnlinePhotoUrl(null);
    setPhotoFraming(DEFAULT_RECIPE_PHOTO_FRAMING);
    setPhotoInlineError(null);
    setRemoveExistingPhoto(false);
  }

  function handleSelectOnlinePhoto(candidate: DishPhotoCandidate) {
    triggerHaptic('selection');
    if (pendingPhotoPreviewUrl) {
      URL.revokeObjectURL(pendingPhotoPreviewUrl);
    }
    setPendingPhotoFile(null);
    setPendingPhotoPreviewUrl(null);
    setSelectedOnlinePhotoUrl(candidate.url);
    setPhotoFraming(DEFAULT_RECIPE_PHOTO_FRAMING);
    setPhotoInlineError(null);
    setRemoveExistingPhoto(false);
  }

  async function handleSubmitRecipe(e: React.FormEvent) {
    e.preventDefault();
    if (readOnly || saving) return;

    const cleanTitle = capitalizeRecipeTitle(title);
    if (!cleanTitle) {
      setFormError('Inserisci il nome della ricetta.');
      return;
    }
    const draftClean = ingredientDraft.replace(/^[\s\-•*·]+/, '').trim();
    const ingredients = normalizeIngredientsList(
      draftClean
        ? [...normalizeIngredientsList(ingredientsText), draftClean]
        : ingredientsText
    );
    const preparation = preparationText.trim();

    const rawLink = linkUrl.trim();
    const safeLink = rawLink ? sanitizeRecipeLinkUrl(rawLink) : undefined;
    if (rawLink && !safeLink) {
      setFormError('Il link inserito non sembra un indirizzo web valido (usa http:// o https://).');
      return;
    }

    const parsedPrep = prepMinutes.trim() ? Number(prepMinutes.trim()) : undefined;
    const parsedCook = cookMinutes.trim() ? Number(cookMinutes.trim()) : undefined;

    setSaving(true);
    setFormError(null);
    try {
      const replacedCustomWithOnline = Boolean(
        editingRecipe?.photoFileKey && selectedOnlinePhotoUrl
      );
      let nextPhotoKey =
        removeExistingPhoto || replacedCustomWithOnline ? undefined : editingRecipe?.photoFileKey;
      let nextPhotoName =
        removeExistingPhoto || replacedCustomWithOnline ? undefined : editingRecipe?.photoFileName;
      let nextPhotoMime =
        removeExistingPhoto || replacedCustomWithOnline ? undefined : editingRecipe?.photoFileMime;
      const oldPhotoKeyToDelete =
        editingRecipe?.photoFileKey &&
        (removeExistingPhoto || pendingPhotoFile || replacedCustomWithOnline)
          ? editingRecipe.photoFileKey
          : undefined;

      if (pendingPhotoFile) {
        const targetKey = buildRecipePhotoFileKey(editingRecipe?.id || cleanTitle);
        const savedVault = await saveVaultFile(
          targetKey,
          pendingPhotoFile,
          pendingPhotoFile.name || 'ricetta.jpg',
          pendingPhotoFile.type || 'image/jpeg',
          ownerUid || undefined,
          {
            encrypt: false,
            storageMode: 'auto',
            groupKey: editingRecipe ? `recipe:${editingRecipe.id}` : `recipe:${targetKey}`,
            groupSection: 'Ricette',
            groupTitle: cleanTitle,
            actionLabel: editingRecipe ? 'Foto ricetta aggiornata' : 'Foto ricetta aggiunta',
            displayTitle: pendingPhotoFile.name || cleanTitle,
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

      const nextDefaultPhotoUrl =
        nextPhotoKey || removeExistingPhoto
          ? undefined
          : currentFormOnlineUrlRef.current ||
            getDefaultRecipeCover(category, cleanTitle, ingredients) ||
            undefined;
      const normalizedFraming = normalizeRecipeFraming(photoFraming);
      const hasCustomFraming =
        Math.abs(normalizedFraming.x - 50) > 0.2 ||
        Math.abs(normalizedFraming.y - 50) > 0.2 ||
        Math.abs(normalizedFraming.zoom - 1) > 0.01;

      const payload: Omit<RecipeRecord, 'id'> = {
        title: cleanTitle,
        category,
        author,
        servings: servings.trim() || undefined,
        prepMinutes:
          typeof parsedPrep === 'number' && Number.isFinite(parsedPrep) && parsedPrep > 0
            ? Math.round(parsedPrep)
            : undefined,
        cookMinutes:
          typeof parsedCook === 'number' && Number.isFinite(parsedCook) && parsedCook > 0
            ? Math.round(parsedCook)
            : undefined,
        ingredients,
        preparation,
        linkUrl: safeLink,
        photoFileKey: nextPhotoKey,
        photoFileName: nextPhotoName,
        photoFileMime: nextPhotoMime,
        defaultPhotoUrl: nextDefaultPhotoUrl,
        photoFraming: hasCustomFraming ? normalizedFraming : undefined,
        favorite,
        notes: notes.trim() || undefined,
        updatedAt: new Date().toISOString().slice(0, 10),
      };

      if (editingRecipe) {
        await onUpdateRecipe(editingRecipe.id, payload);
      } else {
        await onAddRecipe(payload);
      }

      if (oldPhotoKeyToDelete && oldPhotoKeyToDelete !== nextPhotoKey) {
        await deleteVaultFiles([oldPhotoKeyToDelete], ownerUid || undefined, {
          groupSection: 'Ricette',
          groupTitle: cleanTitle,
          actionLabel: 'Vecchia foto ricetta rimossa',
          displayTitle: editingRecipe?.photoFileName || cleanTitle,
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
        err instanceof Error
          ? err.message
          : 'Errore durante il salvataggio della ricetta.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleFavorite(recipe: RecipeRecord, e?: React.MouseEvent) {
    e?.stopPropagation();
    if (readOnly || togglingFavId) return;
    setTogglingFavId(recipe.id);
    try {
      const { id, ...rest } = recipe;
      await onUpdateRecipe(id, { ...rest, favorite: !recipe.favorite });
      triggerHaptic('selection');
    } finally {
      setTogglingFavId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!pendingDelete || deleting) return;
    setDeleting(true);
    try {
      const target = pendingDelete;
      await onDeleteRecipe(target.id);
      if (target.photoFileKey) {
        await deleteVaultFiles([target.photoFileKey], ownerUid || undefined, {
          groupSection: 'Ricette',
          groupTitle: target.title,
          actionLabel: 'Foto ricetta eliminata',
          displayTitle: target.photoFileName || target.title,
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
      if (selectedRecipeId === target.id) {
        setSelectedRecipeId(null);
      }
      setPendingDelete(null);
      triggerHaptic('success');
    } finally {
      setDeleting(false);
    }
  }

  function toggleIngredientCheck(recipeId: string, idx: number) {
    triggerHaptic('selection');
    setCheckedByRecipe((prev) => {
      const current = prev[recipeId] || {};
      return {
        ...prev,
        [recipeId]: {
          ...current,
          [idx]: !current[idx],
        },
      };
    });
  }

  async function handleCopyIngredients(recipe: RecipeRecord) {
    const text = `${recipe.title}\n\nIngredienti:\n${recipe.ingredients.map((i) => `- ${i}`).join('\n')}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIngredientsId(recipe.id);
      triggerHaptic('success');
      window.setTimeout(() => {
        setCopiedIngredientsId((curr) => (curr === recipe.id ? null : curr));
      }, 2000);
    } catch {
      // ignore clipboard errors on restricted browsers
    }
  }

  const shouldUseSavedDefaultUrl = Boolean(
    isUsableOnlinePhotoUrl(editingRecipe?.defaultPhotoUrl) &&
      title.trim().toLowerCase() === editingRecipe?.title.trim().toLowerCase()
  );

  const { candidates: rawOnlineCandidates, loading: loadingOnlineCandidates } =
    useOnlineDishPhotoCandidates(
      title,
      category,
      showForm && title.trim().length >= 2,
      photoRefreshNonce
    );

  const galleryCandidates = useMemo(() => {
    const visible = rawOnlineCandidates.filter(
      (c) => isUsableOnlinePhotoUrl(c.url) && !brokenPhotoUrls[c.url]
    );
    if (
      shouldUseSavedDefaultUrl &&
      editingRecipe?.defaultPhotoUrl &&
      !brokenPhotoUrls[editingRecipe.defaultPhotoUrl] &&
      !visible.some((c) => c.url === editingRecipe.defaultPhotoUrl)
    ) {
      return [
        { url: editingRecipe.defaultPhotoUrl, title: editingRecipe.title },
        ...visible,
      ];
    }
    return visible;
  }, [rawOnlineCandidates, brokenPhotoUrls, shouldUseSavedDefaultUrl, editingRecipe]);

  const existingCustomFormUrl =
    !removeExistingPhoto && !selectedOnlinePhotoUrl && editingRecipe?.photoFileKey
      ? photoUrls[editingRecipe.photoFileKey]
      : undefined;

  const rawFormOnlineUrl = removeExistingPhoto
    ? null
    : selectedOnlinePhotoUrl && !brokenPhotoUrls[selectedOnlinePhotoUrl]
      ? selectedOnlinePhotoUrl
      : existingCustomFormUrl
        ? null
        : shouldUseSavedDefaultUrl &&
            editingRecipe?.defaultPhotoUrl &&
            !brokenPhotoUrls[editingRecipe.defaultPhotoUrl]
          ? editingRecipe.defaultPhotoUrl
          : galleryCandidates[0]?.url || null;

  const effectiveFormOnlineUrl =
    rawFormOnlineUrl && isUsableOnlinePhotoUrl(rawFormOnlineUrl) && !brokenPhotoUrls[rawFormOnlineUrl]
      ? rawFormOnlineUrl
      : null;
  currentFormOnlineUrlRef.current = effectiveFormOnlineUrl;

  const activeFormPhotoPreview =
    pendingPhotoPreviewUrl || existingCustomFormUrl || effectiveFormOnlineUrl || undefined;
  const isUsingAutoOnlinePreview = Boolean(
    !pendingPhotoPreviewUrl && !existingCustomFormUrl && effectiveFormOnlineUrl
  );

  return (
    <div className="max-w-6xl mx-auto pb-[max(1.75rem,env(safe-area-inset-bottom))]">
      <RecipesMobileView
        recipes={recipes}
        filteredRecipes={filteredRecipes}
        categoryCounts={categoryCounts}
        favoritesCount={favoritesCount}
        quickCount={quickCount}
        photoUrls={photoUrls}
        missingPhotoKeys={missingPhotoKeys}
        onlineCoverUrls={onlineRecipeCovers}
        search={search}
        onChangeSearch={setSearch}
        filterCat={filterCat}
        onChangeFilterCat={setFilterCat}
        onlyFavorites={onlyFavorites}
        onToggleOnlyFavorites={() => setOnlyFavorites((prev) => !prev)}
        onlyQuick={onlyQuick}
        onToggleOnlyQuick={() => setOnlyQuick((prev) => !prev)}
        sortField={sortField}
        sortDirection={sortDirection}
        sortOptions={RECIPE_SORT_OPTIONS}
        onChangeSortKey={(key, defaultDir) => {
          setSortField(key);
          setSortDirection(defaultDir);
        }}
        onToggleSortDirection={() =>
          setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'))
        }
        hasActiveFilters={hasActiveFilters}
        onResetFilters={resetAllFilters}
        readOnly={readOnly}
        onSignIn={onSignIn}
        togglingFavId={togglingFavId}
        onToggleFavorite={handleToggleFavorite}
        checkedByRecipe={checkedByRecipe}
        onToggleIngredientCheck={toggleIngredientCheck}
        onClearCheckedIngredients={(recipeId) =>
          setCheckedByRecipe((prev) => ({ ...prev, [recipeId]: {} }))
        }
        copiedIngredientsId={copiedIngredientsId}
        onCopyIngredients={handleCopyIngredients}
        onOpenNewForm={openNewRecipeForm}
        onOpenEditForm={openEditRecipeForm}
        onRequestDelete={setPendingDelete}
        onOpenLightbox={setLightboxImageUrl}
      />

      <div className="hidden md:block space-y-4 sm:space-y-5">
      {readOnly && (
        <AccessUnlockBanner
          isSignedIn={!readOnly}
          onSignIn={onSignIn}
          pageName="Ricette"
          unlockedFeatures={[
            'Inserire e modificare ricette di famiglia',
            'Caricare foto dei piatti sincronizzate per entrambi',
            'Salvare ingredienti, preparazione e link esterni',
          ]}
        />
      )}

      {/* Editorial Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:bg-amber-400/18 dark:text-amber-300 flex items-center justify-center shrink-0">
              <ChefHat className="w-5 h-5" strokeWidth={2} />
            </span>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-stone-100 truncate">
                Ricette di Casa
              </h1>
              <p className="text-xs text-slate-500 dark:text-stone-400 tabular-nums">
                {recipes.length} {recipes.length === 1 ? 'ricetta' : 'ricette'}
                {favoritesCount > 0 ? ` · ${favoritesCount} preferite` : ''}
                {quickCount > 0 ? ` · ${quickCount} veloci` : ''}
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          disabled={readOnly}
          onClick={openNewRecipeForm}
          className="min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-brand-600 hover:bg-brand-700 text-white dark:bg-brand-400 dark:hover:bg-brand-300 dark:text-slate-950 shadow-xs transition-colors disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Nuova ricetta</span>
        </button>
      </div>

      {/* Filters & Search Toolbar */}
      <div className="rounded-2xl border border-stone-200/90 dark:border-white/[0.08] bg-white/95 dark:bg-white/[0.04] p-3 sm:p-3.5 space-y-2.5">
        <div className="flex flex-col md:flex-row md:items-center gap-2.5">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 dark:text-stone-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cerca per titolo, ingrediente o nota..."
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
              onClick={() => setOnlyFavorites((prev) => !prev)}
              aria-pressed={onlyFavorites}
              className={`min-h-[36px] sm:min-h-[30px] inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-xl border transition-colors whitespace-nowrap ${
                onlyFavorites
                  ? 'border-amber-400/70 bg-amber-50 text-amber-800 dark:border-amber-400/50 dark:bg-amber-500/15 dark:text-amber-200'
                  : 'border-stone-200 dark:border-white/[0.1] bg-white/80 dark:bg-white/[0.04] text-slate-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/[0.08]'
              }`}
            >
              <Star
                className={`w-3.5 h-3.5 ${
                  onlyFavorites ? 'fill-amber-500 text-amber-500' : 'text-slate-400 dark:text-stone-400'
                }`}
              />
              <span>Preferite</span>
            </button>

            <button
              type="button"
              onClick={() => setOnlyQuick((prev) => !prev)}
              aria-pressed={onlyQuick}
              className={`min-h-[36px] sm:min-h-[30px] inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-xl border transition-colors whitespace-nowrap ${
                onlyQuick
                  ? 'border-emerald-400/70 bg-emerald-50 text-emerald-800 dark:border-emerald-400/50 dark:bg-emerald-500/15 dark:text-emerald-200'
                  : 'border-stone-200 dark:border-white/[0.1] bg-white/80 dark:bg-white/[0.04] text-slate-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/[0.08]'
              }`}
            >
              <Clock
                className={`w-3.5 h-3.5 ${
                  onlyQuick ? 'text-emerald-600 dark:text-emerald-300' : 'text-slate-400 dark:text-stone-400'
                }`}
              />
              <span>≤ 30 min</span>
            </button>

            <SplitSortControl
              size="sm"
              options={RECIPE_SORT_OPTIONS}
              value={sortField}
              direction={sortDirection}
              onChangeKey={(key, defaultDir) => {
                setSortField(key);
                setSortDirection(defaultDir);
              }}
              onToggleDirection={() =>
                setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'))
              }
            />
          </div>
        </div>

        {/* Category Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            type="button"
            onClick={() => setFilterCat('all')}
            className={`min-h-[34px] sm:min-h-[28px] px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
              filterCat === 'all'
                ? 'bg-brand-600 text-white dark:bg-brand-400 dark:text-slate-950'
                : 'bg-stone-100/80 dark:bg-white/[0.05] text-slate-600 dark:text-stone-300 hover:bg-stone-200/70 dark:hover:bg-white/[0.09]'
            }`}
          >
            Tutte ({recipes.length})
          </button>
          {RECIPE_CATEGORIES.map((cat) => {
            const count = categoryCounts[cat] || 0;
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

      {/* Empty State or Recipe Cards */}
      {recipes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 dark:border-white/[0.14] bg-white/75 dark:bg-white/[0.03] px-6 py-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/12 text-amber-600 dark:bg-amber-400/15 dark:text-amber-300 flex items-center justify-center mx-auto">
            <UtensilsCrossed className="w-6 h-6" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h2 className="text-base font-bold text-slate-900 dark:text-stone-100">
              Nessuna ricetta inserita
            </h2>
            <p className="text-xs text-slate-500 dark:text-stone-400 leading-relaxed">
              Qui tu e Roberta potete salvare le vostre ricette con ingredienti, passaggi di preparazione, foto del piatto e link utili.
            </p>
          </div>
          {!readOnly && (
            <button
              type="button"
              onClick={openNewRecipeForm}
              className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-brand-600 hover:bg-brand-700 text-white dark:bg-brand-400 dark:hover:bg-brand-300 dark:text-slate-950 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Aggiungi la prima ricetta</span>
            </button>
          )}
        </div>
      ) : filteredRecipes.length === 0 ? (
        <div className="rounded-2xl border border-stone-200/90 dark:border-white/[0.08] bg-white/80 dark:bg-white/[0.03] px-5 py-9 text-center space-y-2.5">
          <p className="text-sm font-semibold text-slate-700 dark:text-stone-200">
            Nessuna ricetta corrisponde ai filtri attuali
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredRecipes.map((recipe) => {
            const coverUrl = recipe.photoFileKey ? photoUrls[recipe.photoFileKey] : undefined;
            const fallbackCoverUrl =
              !recipe.photoFileKey || missingPhotoKeys[recipe.photoFileKey]
                ? [
                    recipe.defaultPhotoUrl,
                    onlineRecipeCovers[recipe.id],
                    getDefaultRecipeCover(recipe.category, recipe.title, recipe.ingredients),
                  ].find((u): u is string => Boolean(u && isUsableOnlinePhotoUrl(u) && !brokenPhotoUrls[u])) ||
                  null
                : null;
            const displayCoverUrl = coverUrl || fallbackCoverUrl;
            const totalMin = getRecipeTotalMinutes(recipe);
            const metaLine = [
              recipe.category,
              recipe.servings,
              totalMin ? formatMinutesLabel(totalMin) : '',
            ]
              .filter(Boolean)
              .join(' · ');

            return (
              <article
                key={recipe.id}
                onClick={() => {
                  triggerHaptic('selection');
                  setSelectedRecipeId(recipe.id);
                }}
                className="group cursor-pointer rounded-2xl border border-stone-200/90 dark:border-white/[0.08] bg-white/95 hover:bg-white dark:bg-white/[0.04] dark:hover:bg-white/[0.07] overflow-hidden flex flex-col transition-all"
              >
                {/* Photo Cover / Clean Fallback */}
                <div className="relative aspect-square bg-stone-100 dark:bg-white/[0.04] overflow-hidden shrink-0">
                  {displayCoverUrl ? (
                    <FramedRecipePhoto
                      src={displayCoverUrl}
                      alt={recipe.title}
                      framing={recipe.photoFraming}
                      imgClassName="group-hover:scale-[1.02]"
                      onError={() => {
                        if (fallbackCoverUrl && displayCoverUrl === fallbackCoverUrl) {
                          setBrokenPhotoUrls((prev) => ({
                            ...prev,
                            [fallbackCoverUrl]: true,
                          }));
                        }
                      }}
                    />
                  ) : recipe.photoFileKey && !missingPhotoKeys[recipe.photoFileKey] ? (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-stone-400 dark:text-stone-500">
                      <UtensilsCrossed className="w-7 h-7 opacity-60 animate-pulse" strokeWidth={1.6} />
                      <span className="text-[11px] font-medium">Caricamento foto...</span>
                    </div>
                  ) : (
                    <RecipeDishCoverArt
                      title={recipe.title}
                      category={recipe.category}
                      ingredients={recipe.ingredients}
                    />
                  )}

                  {!readOnly && (
                    <button
                      type="button"
                      aria-label={
                        recipe.favorite ? 'Rimuovi dalle preferite' : 'Segna come preferita'
                      }
                      disabled={togglingFavId === recipe.id}
                      onClick={(e) => void handleToggleFavorite(recipe, e)}
                      className="absolute top-2.5 right-2.5 w-9 h-9 rounded-full bg-white/90 dark:bg-slate-900/85 backdrop-blur-xs border border-stone-200/80 dark:border-white/[0.12] flex items-center justify-center text-slate-600 dark:text-stone-300 hover:scale-105 active:scale-95 transition-all shadow-xs"
                    >
                      <Star
                        className={`w-4 h-4 ${
                          recipe.favorite
                            ? 'fill-amber-500 text-amber-500'
                            : 'text-slate-400 dark:text-stone-400'
                        }`}
                      />
                    </button>
                  )}
                </div>

                {/* Body */}
                <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <h2 className="text-base font-bold text-slate-900 dark:text-stone-100 leading-snug line-clamp-2">
                      {recipe.title}
                    </h2>
                    <p className="text-[11px] font-medium text-slate-500 dark:text-stone-400 truncate tabular-nums">
                      {metaLine}
                    </p>
                    {recipe.ingredients.length > 0 && (
                      <p className="text-xs text-slate-600 dark:text-stone-300 line-clamp-2 pt-0.5">
                        <span className="font-semibold text-slate-700 dark:text-stone-200 tabular-nums">
                          {recipe.ingredients.length}{' '}
                          {recipe.ingredients.length === 1 ? 'ingrediente' : 'ingredienti'}:
                        </span>{' '}
                        {recipe.ingredients.slice(0, 4).join(', ')}
                        {recipe.ingredients.length > 4 ? '…' : ''}
                      </p>
                    )}
                    {recipe.ingredients.length === 0 && recipe.preparation && (
                      <p className="text-xs text-slate-600 dark:text-stone-300 line-clamp-2 pt-0.5">
                        {recipe.preparation}
                      </p>
                    )}
                  </div>

                  {/* Card Footer */}
                  <div className="pt-2.5 border-t border-stone-100 dark:border-white/[0.06] flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 dark:text-brand-400">
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Apri ricetta</span>
                    </span>

                    <div
                      className="flex items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {recipe.linkUrl && (
                        <a
                          href={recipe.linkUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={`Apri link (${formatRecipeLinkHost(recipe.linkUrl)})`}
                          aria-label={`Apri link esterno per ${recipe.title}`}
                          className="w-9 h-9 sm:w-8 sm:h-8 inline-flex items-center justify-center rounded-lg text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-500/15 transition-colors"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      )}
                      {!readOnly && (
                        <>
                          <button
                            type="button"
                            aria-label={`Modifica ${recipe.title}`}
                            title="Modifica"
                            onClick={() => openEditRecipeForm(recipe)}
                            className="w-9 h-9 sm:w-8 sm:h-8 inline-flex items-center justify-center rounded-lg text-slate-500 dark:text-stone-400 hover:text-slate-900 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-white/[0.08] transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Elimina ${recipe.title}`}
                            title="Elimina"
                            onClick={() => setPendingDelete(recipe)}
                            className="w-9 h-9 sm:w-8 sm:h-8 inline-flex items-center justify-center rounded-lg text-slate-400 dark:text-stone-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
      </div>

      {/* Recipe Reader / Kitchen Mode Modal (Desktop) */}
      {selectedRecipe && (
        <SwipeableSheet
          portal
          mobileBreakpoint="sm"
          onDismiss={() => setSelectedRecipeId(null)}
          backdropClassName="hidden md:flex fixed inset-0 z-[90] bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs items-center justify-center p-4"
          sheetClassName="w-full max-w-2xl max-h-[min(92dvh,100%)] flex flex-col rounded-2xl border border-stone-200 dark:border-white/[0.12] bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
          ariaLabel={selectedRecipe.title}
        >
          <div className="px-5 py-3 border-b border-stone-200 dark:border-white/[0.08] flex items-start justify-between gap-3 shrink-0">
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-slate-900 dark:text-stone-100 leading-snug">
                {selectedRecipe.title}
              </h2>
              <p className="text-xs text-slate-500 dark:text-stone-400 mt-0.5 tabular-nums">
                {[
                  selectedRecipe.category,
                  selectedRecipe.servings,
                  selectedRecipe.prepMinutes
                    ? `Prep ${formatMinutesLabel(selectedRecipe.prepMinutes)}`
                    : '',
                  selectedRecipe.cookMinutes
                    ? `Cottura ${formatMinutesLabel(selectedRecipe.cookMinutes)}`
                    : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {!readOnly && (
                <button
                  type="button"
                  aria-label="Modifica ricetta"
                  onClick={() => openEditRecipeForm(selectedRecipe)}
                  className="min-w-[40px] min-h-[40px] sm:min-w-[34px] sm:min-h-[34px] inline-flex items-center justify-center rounded-xl text-slate-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/[0.08] transition-colors"
                >
                  <Pencil className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                aria-label="Chiudi ricetta"
                onClick={() => setSelectedRecipeId(null)}
                className="min-w-[40px] min-h-[40px] sm:min-w-[34px] sm:min-h-[34px] -mr-1 inline-flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-white/[0.08] transition-colors"
              >
                <X className="w-5 h-5 sm:w-4 sm:h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-4 space-y-5">
            {(() => {
              const customCoverUrl = selectedRecipe.photoFileKey
                ? photoUrls[selectedRecipe.photoFileKey]
                : undefined;
              const fallbackCoverUrl =
                !selectedRecipe.photoFileKey || missingPhotoKeys[selectedRecipe.photoFileKey]
                  ? [
                      selectedRecipe.defaultPhotoUrl,
                      onlineRecipeCovers[selectedRecipe.id],
                      getDefaultRecipeCover(
                        selectedRecipe.category,
                        selectedRecipe.title,
                        selectedRecipe.ingredients
                      ),
                    ].find(
                      (u): u is string => Boolean(u && isUsableOnlinePhotoUrl(u) && !brokenPhotoUrls[u])
                    ) || null
                  : null;
              const detailCoverUrl = customCoverUrl || fallbackCoverUrl;
              if (!detailCoverUrl) {
                if (selectedRecipe.photoFileKey && !missingPhotoKeys[selectedRecipe.photoFileKey]) {
                  return null;
                }
                return (
                  <div className="w-full max-w-[300px] sm:max-w-[340px] mx-auto aspect-square rounded-2xl overflow-hidden border border-stone-200/80 dark:border-white/[0.08]">
                    <RecipeDishCoverArt
                      title={selectedRecipe.title}
                      category={selectedRecipe.category}
                      ingredients={selectedRecipe.ingredients}
                    />
                  </div>
                );
              }
              return (
                <button
                  type="button"
                  onClick={() => setLightboxImageUrl(detailCoverUrl)}
                  className="block w-full max-w-[300px] sm:max-w-[340px] mx-auto aspect-square rounded-2xl overflow-hidden bg-stone-100 dark:bg-white/[0.04] border border-stone-200/80 dark:border-white/[0.08] group"
                >
                  <FramedRecipePhoto
                    src={detailCoverUrl}
                    alt={selectedRecipe.title}
                    framing={selectedRecipe.photoFraming}
                    className="w-full h-full"
                    imgClassName="group-hover:scale-[1.01]"
                    onError={() => {
                      if (fallbackCoverUrl && detailCoverUrl === fallbackCoverUrl) {
                        setBrokenPhotoUrls((prev) => ({
                          ...prev,
                          [fallbackCoverUrl]: true,
                        }));
                      }
                    }}
                  />
                </button>
              );
            })()}

            {/* Quick metadata + external link */}
            {(selectedRecipe.linkUrl ||
              selectedRecipe.servings ||
              getRecipeTotalMinutes(selectedRecipe)) && (
              <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-stone-100 dark:border-white/[0.06] text-xs">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-slate-600 dark:text-stone-300 tabular-nums">
                  {selectedRecipe.servings && (
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-slate-400" />
                      <span>{selectedRecipe.servings}</span>
                    </span>
                  )}
                  {getRecipeTotalMinutes(selectedRecipe) && (
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>
                        Totale {formatMinutesLabel(getRecipeTotalMinutes(selectedRecipe))}
                      </span>
                    </span>
                  )}
                </div>

                {selectedRecipe.linkUrl && (
                  <a
                    href={selectedRecipe.linkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:hover:bg-sky-500/25 dark:text-sky-300 border border-sky-200/80 dark:border-sky-500/30 transition-colors"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>Apri link ({formatRecipeLinkHost(selectedRecipe.linkUrl)})</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            )}

            {/* Ingredienti checklist */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-stone-100 tabular-nums">
                  Ingredienti ({selectedRecipe.ingredients.length})
                </h3>
                <div className="flex items-center gap-2">
                  {Object.values(checkedByRecipe[selectedRecipe.id] || {}).some(Boolean) && (
                    <button
                      type="button"
                      onClick={() =>
                        setCheckedByRecipe((prev) => ({
                          ...prev,
                          [selectedRecipe.id]: {},
                        }))
                      }
                      className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 dark:text-stone-400 dark:hover:text-stone-200"
                    >
                      Deseleziona
                    </button>
                  )}
                  {selectedRecipe.ingredients.length > 0 && (
                    <button
                      type="button"
                      onClick={() => void handleCopyIngredients(selectedRecipe)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg border border-stone-200 dark:border-white/[0.1] hover:bg-stone-100 dark:hover:bg-white/[0.06] text-slate-600 dark:text-stone-300 transition-colors"
                    >
                      {copiedIngredientsId === selectedRecipe.id ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-500" />
                          <span>Copiati</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copia</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>

              {selectedRecipe.ingredients.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-stone-400">
                  Nessun ingrediente elencato.
                </p>
              ) : (
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {selectedRecipe.ingredients.map((item, idx) => {
                    const checked = Boolean(checkedByRecipe[selectedRecipe.id]?.[idx]);
                    return (
                      <li key={`${selectedRecipe.id}-ing-${idx}`}>
                        <button
                          type="button"
                          onClick={() => toggleIngredientCheck(selectedRecipe.id, idx)}
                          className={`w-full min-h-[40px] px-3 py-2 rounded-xl border text-left text-xs flex items-center gap-2.5 transition-colors ${
                            checked
                              ? 'border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-500/10 text-slate-400 dark:text-stone-500 line-through'
                              : 'border-stone-200/80 dark:border-white/[0.08] bg-stone-50/60 dark:bg-white/[0.03] text-slate-800 dark:text-stone-100 hover:bg-stone-100/80 dark:hover:bg-white/[0.06]'
                          }`}
                        >
                          <span
                            className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                              checked
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : 'border-stone-300 dark:border-stone-600 bg-white dark:bg-slate-900'
                            }`}
                          >
                            {checked && <Check className="w-3 h-3" strokeWidth={3} />}
                          </span>
                          <span className="w-8 h-8 rounded-lg bg-white dark:bg-slate-900/90 border border-stone-200/80 dark:border-white/[0.08] flex items-center justify-center shrink-0">
                            <GroceryProductArt
                              name={extractIngredientArtName(item)}
                              className="w-6 h-6"
                              muted={checked}
                            />
                          </span>
                          <span className="leading-snug flex-1 min-w-0">{item}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* Preparazione */}
            <section className="space-y-2.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-stone-100">
                Preparazione
              </h3>
              {parsePreparationSteps(selectedRecipe.preparation).length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-stone-400">
                  Nessuna indicazione di preparazione inserita.
                </p>
              ) : (
                <ol className="space-y-2.5">
                  {parsePreparationSteps(selectedRecipe.preparation).map((step, idx) => (
                    <li
                      key={`${selectedRecipe.id}-step-${idx}`}
                      className="flex items-start gap-3 text-[13px] leading-relaxed text-slate-700 dark:text-stone-200"
                    >
                      <span className="w-6 h-6 rounded-full bg-amber-500/15 text-amber-700 dark:bg-amber-400/18 dark:text-amber-300 text-xs font-bold tabular-nums flex items-center justify-center shrink-0 mt-0.5">
                        {idx + 1}
                      </span>
                      <span className="flex-1 whitespace-pre-wrap">{step}</span>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            {selectedRecipe.notes && (
              <section className="rounded-xl border border-stone-200/80 dark:border-white/[0.08] bg-stone-50/70 dark:bg-white/[0.03] px-3.5 py-2.5 space-y-1">
                <div className="text-[11px] font-semibold text-slate-500 dark:text-stone-400">
                  Note
                </div>
                <p className="text-xs text-slate-700 dark:text-stone-200 whitespace-pre-wrap leading-relaxed">
                  {selectedRecipe.notes}
                </p>
              </section>
            )}
          </div>

          <div className="px-4 sm:px-5 py-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-3 border-t border-stone-200 dark:border-white/[0.08] bg-stone-50/80 dark:bg-slate-950/60 flex items-center justify-between gap-2 shrink-0">
            {!readOnly ? (
              <button
                type="button"
                onClick={() => setPendingDelete(selectedRecipe)}
                className="min-h-[40px] sm:min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/15 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Elimina</span>
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => openEditRecipeForm(selectedRecipe)}
                  className="min-h-[40px] sm:min-h-[34px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-xl border border-stone-300 dark:border-white/[0.12] bg-white dark:bg-slate-800 text-slate-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-slate-700 transition-colors"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Modifica</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedRecipeId(null)}
                className="min-h-[40px] sm:min-h-[34px] px-4 py-1.5 text-xs font-semibold rounded-xl bg-brand-600 hover:bg-brand-700 text-white dark:bg-brand-400 dark:hover:bg-brand-300 dark:text-slate-950 transition-colors"
              >
                Chiudi
              </button>
            </div>
          </div>
        </SwipeableSheet>
      )}

      {/* Create / Edit Recipe Modal */}
      {showForm && (
        <SwipeableSheet
          portal
          asForm
          onSubmit={handleSubmitRecipe}
          disabled={saving}
          mobileBreakpoint="sm"
          onDismiss={() => {
            if (!saving) {
              setShowForm(false);
              resetForm();
            }
          }}
          backdropClassName="fixed inset-0 z-[92] bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          sheetClassName="w-full sm:max-w-2xl max-h-[min(94dvh,100%)] flex flex-col rounded-t-3xl sm:rounded-2xl border-t sm:border border-stone-200 dark:border-white/[0.12] bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
          ariaLabel={editingRecipe ? 'Modifica ricetta' : 'Nuova ricetta'}
        >
          <div className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0">
            <div className="w-10 h-1.5 rounded-full bg-stone-300 dark:bg-stone-700" />
          </div>

          <div className="px-4 sm:px-5 py-3 border-b border-stone-200 dark:border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-600 dark:bg-amber-400/18 dark:text-amber-300 flex items-center justify-center shrink-0">
                <ChefHat className="w-4 h-4" />
              </span>
              <h2 className="text-sm font-bold text-slate-900 dark:text-stone-100 truncate">
                {editingRecipe ? 'Modifica ricetta' : 'Nuova ricetta'}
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

          <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-4 space-y-4">
            {formError && (
              <div
                role="alert"
                className="px-3.5 py-2.5 rounded-xl border border-rose-200 dark:border-rose-500/35 bg-rose-50 dark:bg-rose-500/15 text-xs text-rose-800 dark:text-rose-200 font-medium"
              >
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-7 space-y-1 relative">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-stone-300">
                  Nome ricetta *
                </label>
                <input
                  type="text"
                  required
                  autoComplete="off"
                  maxLength={140}
                  value={title}
                  onFocus={() => setTitleFocused(true)}
                  onBlur={() => {
                    window.setTimeout(() => setTitleFocused(false), 120);
                  }}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    setSelectedOnlinePhotoUrl(null);
                    setRemoveExistingPhoto(false);
                    setTitleFocused(true);
                  }}
                  onKeyDown={(e) => {
                    if (titleSuggestions.length === 0) return;
                    if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      setTitleHighlightIdx((prev) =>
                        prev < titleSuggestions.length - 1 ? prev + 1 : 0
                      );
                    } else if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      setTitleHighlightIdx((prev) =>
                        prev > 0 ? prev - 1 : titleSuggestions.length - 1
                      );
                    } else if (e.key === 'Enter' && titleHighlightIdx >= 0) {
                      const picked = titleSuggestions[titleHighlightIdx];
                      if (picked) {
                        e.preventDefault();
                        handleSelectTitleSuggestion(picked);
                      }
                    } else if (e.key === 'Escape') {
                      setTitleFocused(false);
                      setTitleHighlightIdx(-1);
                    }
                  }}
                  placeholder="Es. Pasta alla carbonara, Tiramisù..."
                  role="combobox"
                  aria-expanded={titleSuggestions.length > 0}
                  aria-autocomplete="list"
                  className="w-full min-h-[42px] sm:min-h-[36px] px-3 py-1.5 text-xs rounded-xl border border-stone-200 dark:border-white/[0.12] bg-white dark:bg-slate-950/70 text-slate-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                />

                {titleSuggestions.length > 0 && (
                  <ul
                    role="listbox"
                    data-no-sheet-swipe="true"
                    aria-label="Suggerimenti nome ricetta"
                    className="absolute left-0 right-0 top-full mt-1 z-30 rounded-2xl border border-stone-200 dark:border-white/[0.14] bg-white dark:bg-slate-900 shadow-xl overflow-hidden divide-y divide-stone-100 dark:divide-white/[0.06] max-h-60 overflow-y-auto"
                  >
                    {titleSuggestions.map((s, idx) => {
                      const rawThumbUrl =
                        suggestionOnlineCovers[s.title] ||
                        getDefaultRecipeCover(s.category, s.title);
                      const thumbUrl =
                        rawThumbUrl && !brokenPhotoUrls[rawThumbUrl] ? rawThumbUrl : null;
                      const highlighted = idx === titleHighlightIdx;
                      return (
                        <li key={s.title} role="option" aria-selected={highlighted}>
                          <button
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              handleSelectTitleSuggestion(s);
                            }}
                            onClick={() => handleSelectTitleSuggestion(s)}
                            className={`w-full px-3 py-2 flex items-center gap-2.5 text-left transition-colors ${
                              highlighted
                                ? 'bg-amber-50 dark:bg-amber-500/15'
                                : 'hover:bg-stone-50 dark:hover:bg-white/[0.05]'
                            }`}
                          >
                            <span className="w-8 h-8 rounded-lg overflow-hidden shrink-0 border border-stone-200/80 dark:border-white/[0.08] bg-stone-100 dark:bg-slate-800">
                              {thumbUrl ? (
                                <img
                                  src={thumbUrl}
                                  alt=""
                                  referrerPolicy="no-referrer"
                                  onError={() =>
                                    setBrokenPhotoUrls((prev) => ({ ...prev, [thumbUrl]: true }))
                                  }
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <RecipeDishCoverArt
                                  title={s.title}
                                  category={s.category}
                                  compact
                                />
                              )}
                            </span>
                            <span className="flex-1 min-w-0 text-xs font-semibold text-slate-900 dark:text-stone-100 truncate">
                              {s.title}
                            </span>
                            <span className="text-[11px] font-medium text-slate-400 dark:text-stone-400 shrink-0">
                              {s.category}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <div className="sm:col-span-5 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-stone-300">
                    Categoria
                  </label>
                  {!editingRecipe && !categoryManuallySet && autoInferredCategory && (
                    <span className="text-[10.5px] font-semibold text-amber-600 dark:text-amber-400">
                      Rilevata
                    </span>
                  )}
                </div>
                <select
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value as RecipeCategory);
                    setCategoryManuallySet(true);
                  }}
                  className="w-full min-h-[42px] sm:min-h-[36px] px-3 py-1.5 text-xs rounded-xl border border-stone-200 dark:border-white/[0.12] bg-white dark:bg-slate-950/70 text-slate-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                >
                  {RECIPE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Foto del piatto (subito sotto al nome ricetta) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-stone-300">
                  Foto del piatto (opzionale)
                </label>
                {title.trim().length >= 2 && (
                  <button
                    type="button"
                    disabled={loadingOnlineCandidates}
                    onClick={() => {
                      setBrokenPhotoUrls({});
                      setPhotoRefreshNonce((n) => n + 1);
                    }}
                    className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-slate-500 hover:text-slate-800 dark:text-stone-400 dark:hover:text-stone-200 disabled:opacity-50"
                  >
                    <RotateCcw className={`w-3 h-3 ${loadingOnlineCandidates ? 'animate-spin' : ''}`} />
                    <span>Aggiorna foto online</span>
                  </button>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePickPhoto}
                className="hidden"
              />

              {activeFormPhotoPreview ? (
                <div className="rounded-xl border border-stone-200 dark:border-white/[0.1] overflow-hidden bg-stone-100 dark:bg-white/[0.04]">
                  <div className="p-3 sm:p-4 flex justify-center bg-stone-100/85 dark:bg-slate-950/50">
                    <FramedRecipePhoto
                      src={activeFormPhotoPreview}
                      alt="Anteprima ricetta"
                      framing={photoFraming}
                      interactive
                      onChangeFraming={setPhotoFraming}
                      className="w-56 sm:w-64 aspect-square rounded-xl border border-stone-200/80 dark:border-white/[0.1] shadow-xs"
                      onError={() => {
                        if (isUsingAutoOnlinePreview && effectiveFormOnlineUrl) {
                          if (selectedOnlinePhotoUrl === effectiveFormOnlineUrl) {
                            setSelectedOnlinePhotoUrl(null);
                          }
                          setBrokenPhotoUrls((prev) => ({
                            ...prev,
                            [effectiveFormOnlineUrl]: true,
                          }));
                        }
                      }}
                    />
                  </div>

                  {/* Zoom & Center Controls */}
                  <div className="px-2.5 py-1.5 flex items-center gap-2 bg-stone-50/90 dark:bg-slate-950/60 border-t border-stone-200/70 dark:border-white/[0.07]">
                    <button
                      type="button"
                      aria-label="Rimpicciolisci foto"
                      title="Rimpicciolisci"
                      disabled={photoFraming.zoom <= 1.01}
                      onClick={() =>
                        setPhotoFraming((prev) =>
                          normalizeRecipeFraming({
                            ...prev,
                            zoom: Math.round((prev.zoom - 0.15) * 100) / 100,
                          })
                        )
                      }
                      className="w-6 h-6 rounded-md inline-flex items-center justify-center text-slate-600 dark:text-stone-300 hover:bg-stone-200/70 dark:hover:bg-white/[0.08] disabled:opacity-35 shrink-0"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <ZoomIn className="w-3 h-3 text-slate-400 dark:text-stone-500 shrink-0 hidden sm:block" />
                    <input
                      type="range"
                      min={1}
                      max={2.6}
                      step={0.05}
                      aria-label="Zoom foto ricetta"
                      value={Math.max(1, photoFraming.zoom)}
                      onChange={(e) => {
                        const nextZoom = Number(e.target.value);
                        setPhotoFraming((prev) =>
                          normalizeRecipeFraming({ ...prev, zoom: nextZoom })
                        );
                      }}
                      className="flex-1 min-w-0 accent-brand-600 dark:accent-brand-400 h-1.5 cursor-pointer"
                    />
                    <button
                      type="button"
                      aria-label="Ingrandisci foto"
                      title="Ingrandisci"
                      disabled={photoFraming.zoom >= 2.59}
                      onClick={() =>
                        setPhotoFraming((prev) =>
                          normalizeRecipeFraming({
                            ...prev,
                            zoom: Math.round((prev.zoom + 0.15) * 100) / 100,
                          })
                        )
                      }
                      className="w-6 h-6 rounded-md inline-flex items-center justify-center text-slate-600 dark:text-stone-300 hover:bg-stone-200/70 dark:hover:bg-white/[0.08] disabled:opacity-35 shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-[10px] font-semibold text-slate-500 dark:text-stone-400 tabular-nums w-8 text-right shrink-0">
                      {Math.round(Math.max(1, photoFraming.zoom) * 100)}%
                    </span>
                    <button
                      type="button"
                      onClick={() => setPhotoFraming(DEFAULT_RECIPE_PHOTO_FRAMING)}
                      disabled={
                        Math.abs(photoFraming.x - 50) <= 0.2 &&
                        Math.abs(photoFraming.y - 50) <= 0.2 &&
                        Math.abs(photoFraming.zoom - 1) <= 0.01
                      }
                      title="Reimposta posizione e zoom"
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10.5px] font-semibold text-slate-600 dark:text-stone-300 hover:bg-stone-200/70 dark:hover:bg-white/[0.08] disabled:opacity-40 shrink-0"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Centra</span>
                    </button>
                  </div>

                  {/* Visual Online Photo Picker List */}
                  {title.trim().length >= 2 && (
                    <div
                      data-no-sheet-swipe="true"
                      className="px-2.5 py-2 bg-stone-50/70 dark:bg-slate-950/45 border-t border-stone-200/70 dark:border-white/[0.07] space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10.5px] font-semibold text-slate-600 dark:text-stone-300 inline-flex items-center gap-1.5">
                          {loadingOnlineCandidates && galleryCandidates.length === 0 ? (
                            <>
                              <Loader2 className="w-3 h-3 animate-spin text-amber-500" />
                              <span>Cerco foto online...</span>
                            </>
                          ) : galleryCandidates.length > 0 ? (
                            <span>Scegli foto online ({galleryCandidates.length})</span>
                          ) : (
                            <span className="text-slate-500 dark:text-stone-400">
                              Nessuna altra foto online trovata
                            </span>
                          )}
                        </span>
                        {galleryCandidates.length > 4 && (
                          <button
                            type="button"
                            onClick={() => setShowOnlineGalleryGrid((prev) => !prev)}
                            className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-amber-600 dark:text-amber-400 hover:underline shrink-0"
                          >
                            <LayoutGrid className="w-3 h-3" />
                            <span>{showOnlineGalleryGrid ? 'Compatta' : 'Vedi tutte'}</span>
                          </button>
                        )}
                      </div>

                      {galleryCandidates.length > 0 && (
                        <div
                          className={
                            showOnlineGalleryGrid
                              ? 'grid grid-cols-3 sm:grid-cols-4 gap-1.5 max-h-52 overflow-y-auto pr-0.5'
                              : 'flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:thin]'
                          }
                        >
                          {galleryCandidates.map((cand, idx) => {
                            const selected = cand.url === activeFormPhotoPreview;
                            return (
                              <button
                                key={cand.url}
                                type="button"
                                title={cand.title}
                                aria-label={`Seleziona foto ${idx + 1}: ${cand.title}`}
                                aria-pressed={selected}
                                onClick={() => handleSelectOnlinePhoto(cand)}
                                className={`relative rounded-lg overflow-hidden border transition-all shrink-0 ${
                                  showOnlineGalleryGrid ? 'aspect-square w-full' : 'w-16 h-16'
                                } ${
                                  selected
                                    ? 'border-brand-600 dark:border-brand-400 ring-2 ring-brand-500/45 opacity-100'
                                    : 'border-stone-200/90 dark:border-white/[0.12] opacity-85 hover:opacity-100'
                                }`}
                              >
                                <img
                                  src={cand.url}
                                  alt={cand.title}
                                  referrerPolicy="no-referrer"
                                  loading="lazy"
                                  onError={() =>
                                    setBrokenPhotoUrls((prev) => ({
                                      ...prev,
                                      [cand.url]: true,
                                    }))
                                  }
                                  className="w-full h-full object-cover"
                                />
                                {selected && (
                                  <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-brand-600 dark:bg-brand-400 text-white dark:text-slate-950 flex items-center justify-center shadow-xs">
                                    <Check className="w-2.5 h-2.5" strokeWidth={3} />
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="px-2.5 py-2 flex flex-wrap items-center justify-between gap-2 bg-white/95 dark:bg-slate-900/90 border-t border-stone-200/80 dark:border-white/[0.08]">
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-600 dark:text-brand-400 hover:underline shrink-0"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>Carica foto</span>
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (pendingPhotoPreviewUrl) {
                          URL.revokeObjectURL(pendingPhotoPreviewUrl);
                        }
                        setPendingPhotoFile(null);
                        setPendingPhotoPreviewUrl(null);
                        setSelectedOnlinePhotoUrl(null);
                        setPhotoFraming(DEFAULT_RECIPE_PHOTO_FRAMING);
                        setRemoveExistingPhoto(true);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:underline shrink-0"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Rimuovi</span>
                    </button>
                  </div>
                </div>
              ) : title.trim() ? (
                <div className="rounded-xl border border-stone-200 dark:border-white/[0.1] overflow-hidden bg-stone-100 dark:bg-white/[0.04]">
                  <div className="p-3 sm:p-4 flex justify-center bg-stone-100/85 dark:bg-slate-950/50">
                    {!removeExistingPhoto && loadingOnlineCandidates ? (
                      <div className="w-56 sm:w-64 aspect-square rounded-xl border border-stone-200/80 dark:border-white/[0.1] bg-white/60 dark:bg-slate-900/50 flex flex-col items-center justify-center gap-2 text-slate-500 dark:text-stone-400">
                        <Loader2 className="w-5 h-5 animate-spin text-amber-500" />
                        <span className="text-xs font-medium">Cerco foto del piatto...</span>
                      </div>
                    ) : (
                      <div className="w-56 sm:w-64 aspect-square rounded-xl overflow-hidden border border-stone-200/80 dark:border-white/[0.1] shadow-xs">
                        <RecipeDishCoverArt
                          title={title}
                          category={category}
                          ingredients={parsedIngredientsPreview}
                        />
                      </div>
                    )}
                  </div>
                  <div className="px-2.5 py-2 flex flex-wrap items-center justify-between gap-2 bg-white/95 dark:bg-slate-900/90 border-t border-stone-200/80 dark:border-white/[0.08]">
                    <span className="text-[11px] text-slate-500 dark:text-stone-400 truncate">
                      {removeExistingPhoto
                        ? 'Foto rimossa'
                        : loadingOnlineCandidates
                          ? 'Ricerca in corso...'
                          : `Nessuna foto trovata (${category})`}
                    </span>
                    <div className="flex items-center gap-3 shrink-0">
                      {removeExistingPhoto && (
                        <button
                          type="button"
                          onClick={() => setRemoveExistingPhoto(false)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline shrink-0"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Ripristina</span>
                        </button>
                      )}
                      {!removeExistingPhoto && !loadingOnlineCandidates && title.trim().length >= 2 && (
                        <button
                          type="button"
                          onClick={() => {
                            setBrokenPhotoUrls({});
                            setPhotoRefreshNonce((n) => n + 1);
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400 hover:underline shrink-0"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Riprova</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-600 dark:text-brand-400 hover:underline shrink-0"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>Carica foto</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full min-h-[72px] px-3 py-3 rounded-xl border border-dashed border-stone-300 dark:border-white/[0.16] hover:border-brand-500/60 dark:hover:border-brand-400/50 bg-stone-50/70 dark:bg-white/[0.03] flex flex-col items-center justify-center gap-1 text-slate-600 dark:text-stone-300 transition-colors"
                  >
                    <ImageIcon className="w-5 h-5 text-slate-400 dark:text-stone-400" />
                    <span className="text-xs font-semibold">
                      Scrivi il nome del piatto per cercare foto online, oppure carica dal dispositivo
                    </span>
                  </button>
                </div>
              )}

              {photoInlineError && (
                <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400 leading-snug">
                  {photoInlineError}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-stone-300">
                  Porzioni
                </label>
                <input
                  type="text"
                  maxLength={40}
                  value={servings}
                  onChange={(e) => setServings(e.target.value)}
                  placeholder="Es. 2 persone"
                  className="w-full min-h-[42px] sm:min-h-[36px] px-3 py-1.5 text-xs rounded-xl border border-stone-200 dark:border-white/[0.12] bg-white dark:bg-slate-950/70 text-slate-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-stone-300">
                  Prep (min)
                </label>
                <input
                  type="number"
                  min={0}
                  max={1440}
                  inputMode="numeric"
                  value={prepMinutes}
                  onChange={(e) => setPrepMinutes(e.target.value)}
                  placeholder="15"
                  className="w-full min-h-[42px] sm:min-h-[36px] px-3 py-1.5 text-xs rounded-xl border border-stone-200 dark:border-white/[0.12] bg-white dark:bg-slate-950/70 text-slate-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-stone-300">
                  Cottura (min)
                </label>
                <input
                  type="number"
                  min={0}
                  max={1440}
                  inputMode="numeric"
                  value={cookMinutes}
                  onChange={(e) => setCookMinutes(e.target.value)}
                  placeholder="25"
                  className="w-full min-h-[42px] sm:min-h-[36px] px-3 py-1.5 text-xs rounded-xl border border-stone-200 dark:border-white/[0.12] bg-white dark:bg-slate-950/70 text-slate-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                />
              </div>
            </div>

            {/* Ingredienti */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-stone-300">
                  Ingredienti
                </label>
                <span className="text-[11px] text-slate-400 dark:text-stone-500 tabular-nums">
                  {parsedIngredientsPreview.length}{' '}
                  {parsedIngredientsPreview.length === 1 ? 'ingrediente' : 'ingredienti'}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative flex-1 min-w-0">
                  <span className="absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg bg-stone-100/90 dark:bg-slate-800/90 border border-stone-200/70 dark:border-white/[0.08] flex items-center justify-center pointer-events-none">
                    {ingredientDraft.trim() ? (
                      <GroceryProductArt
                        name={extractIngredientArtName(ingredientDraft)}
                        className="w-5.5 h-5.5"
                      />
                    ) : (
                      <Plus className="w-3.5 h-3.5 text-slate-400 dark:text-stone-500" />
                    )}
                  </span>
                  <input
                    type="text"
                    maxLength={140}
                    value={ingredientDraft}
                    onChange={(e) => setIngredientDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddIngredientDraft();
                      }
                    }}
                    placeholder="Aggiungi (es. 200 g zucchero, 100 g burro)..."
                    className="w-full min-h-[42px] sm:min-h-[38px] pl-11 pr-3 py-1.5 text-xs rounded-xl border border-stone-200 dark:border-white/[0.12] bg-white dark:bg-slate-950/70 text-slate-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddIngredientDraft}
                  disabled={!ingredientDraft.trim()}
                  className="min-h-[42px] sm:min-h-[38px] px-3.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-45 disabled:hover:bg-amber-500 text-white dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Aggiungi</span>
                </button>
              </div>

              <textarea
                rows={4}
                value={ingredientsText}
                onChange={(e) => setIngredientsText(e.target.value)}
                placeholder={'Oppure scrivi o incolla più righe:\n320 g spaghetti\n150 g guanciale\n4 tuorli d’uovo\n60 g pecorino romano'}
                className="w-full px-3 py-2 text-xs leading-relaxed rounded-xl border border-stone-200 dark:border-white/[0.12] bg-white dark:bg-slate-950/70 text-slate-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-brand-500/40 resize-y"
              />

              {parsedIngredientsPreview.length > 0 && (
                <ul
                  aria-label="Anteprima ingredienti con icone"
                  className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-0.5"
                >
                  {parsedIngredientsPreview.map((item, idx) => (
                    <li
                      key={`preview-ing-${idx}-${item}`}
                      className="min-h-[40px] px-2.5 py-1.5 rounded-xl border border-stone-200/80 dark:border-white/[0.08] bg-stone-50/75 dark:bg-white/[0.03] flex items-center gap-2.5"
                    >
                      <span className="w-7 h-7 rounded-lg bg-white dark:bg-slate-900/90 border border-stone-200/75 dark:border-white/[0.08] flex items-center justify-center shrink-0">
                        <GroceryProductArt
                          name={extractIngredientArtName(item)}
                          className="w-5.5 h-5.5"
                        />
                      </span>
                      <span className="text-xs font-medium text-slate-800 dark:text-stone-100 leading-snug flex-1 min-w-0 break-words">
                        {item}
                      </span>
                      <button
                        type="button"
                        aria-label={`Rimuovi ${item}`}
                        onClick={() => handleRemoveIngredientAt(idx)}
                        className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-rose-600 dark:text-stone-500 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 shrink-0 transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Preparazione */}
            <div className="space-y-1">
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-stone-300">
                Preparazione (un passaggio per riga o testo libero)
              </label>
              <textarea
                rows={5}
                value={preparationText}
                onChange={(e) => setPreparationText(e.target.value)}
                placeholder={'Metti a bollire l’acqua salata.\nTaglia il guanciale a listarelle e fallo rosolare a fuoco dolce.\nScola la pasta al dente e manteca lontano dal fuoco.'}
                className="w-full px-3 py-2 text-xs leading-relaxed rounded-xl border border-stone-200 dark:border-white/[0.12] bg-white dark:bg-slate-950/70 text-slate-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-brand-500/40 resize-y"
              />
            </div>

            {/* Link + Note */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-stone-300">
                  Link ricetta (opzionale)
                </label>
                <div className="relative">
                  <Link2 className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="url"
                    maxLength={600}
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    placeholder="https://... (video, sito, Instagram)"
                    className="w-full min-h-[42px] sm:min-h-[36px] pl-8 pr-3 py-1.5 text-xs rounded-xl border border-stone-200 dark:border-white/[0.12] bg-white dark:bg-slate-950/70 text-slate-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-stone-300">
                  Note extra (opzionale)
                </label>
                <input
                  type="text"
                  maxLength={400}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Es. Meglio con meno sale, teglia da 24 cm..."
                  className="w-full min-h-[42px] sm:min-h-[36px] px-3 py-1.5 text-xs rounded-xl border border-stone-200 dark:border-white/[0.12] bg-white dark:bg-slate-950/70 text-slate-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2.5 cursor-pointer select-none pt-1">
              <input
                type="checkbox"
                checked={favorite}
                onChange={(e) => setFavorite(e.target.checked)}
                className="w-4 h-4 rounded border-stone-300 dark:border-stone-600 text-amber-500 focus:ring-amber-500"
              />
              <span className="text-xs font-medium text-slate-700 dark:text-stone-200 inline-flex items-center gap-1.5">
                <Star
                  className={`w-3.5 h-3.5 ${
                    favorite ? 'fill-amber-500 text-amber-500' : 'text-slate-400'
                  }`}
                />
                Segna tra le ricette preferite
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
                  : editingRecipe
                    ? 'Salva modifiche'
                    : 'Salva ricetta'}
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
          aria-label="Conferma eliminazione ricetta"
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
                Eliminare "{pendingDelete.title}"?
              </h3>
              <p className="text-xs text-slate-500 dark:text-stone-400 leading-relaxed">
                La ricetta e l’eventuale foto collegata verranno rimosse in modo permanente per entrambi.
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
                <span>{deleting ? 'Eliminazione...' : 'Elimina ricetta'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Photo Lightbox */}
      {lightboxImageUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Foto ricetta"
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
            alt="Foto ricetta ingrandita"
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[88dvh] rounded-2xl object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  );
}
