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
  Layers,
  Link2,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Star,
  Trash2,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { RecipeAuthor, RecipeCategory, RecipeRecord } from '../types/home';
import { deleteVaultFiles, getVaultFile, saveVaultFile } from '../utils/documentVault';
import {
  applyUnitToQuantityDraft,
  buildRecipePhotoFileKey,
  capitalizeRecipeTitle,
  composeRecipeIngredientString,
  countRecipeIngredients,
  extractIngredientArtName,
  formatMinutesLabel,
  formatRecipeIngredientGroupHeader,
  formatRecipeLinkHost,
  getIngredientGroupAt,
  getRecipeTotalMinutes,
  getSmartRecipeNameSuggestions,
  groupRecipeIngredients,
  inferRecipeCategory,
  insertIngredientIntoGroup,
  isRecipeIngredientHeader,
  listRecipeIngredientGroups,
  moveIngredientToGroup,
  normalizeIngredientsList,
  normalizeSmartIngredientDraft,
  parseRecipeIngredientParts,
  pruneEmptyIngredientHeaders,
  RECIPE_CATEGORIES,
  RecipeNameSuggestion,
  removeIngredientGroupHeader,
  removeRecipeIngredientAt,
  resolveDefaultRecipeAuthor,
  resolveSmartIngredientQuantity,
  sanitizeRecipeLinkUrl,
} from '../utils/recipesStore';
import { triggerHaptic } from '../utils/haptics';
import { AccessUnlockBanner } from './AccessUnlockBanner';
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
  const [copiedIngredientsId, setCopiedIngredientsId] = useState<string | null>(null);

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
  const [activeIngredientGroup, setActiveIngredientGroup] = useState<string | null>(null);
  const [creatingGroupOpen, setCreatingGroupOpen] = useState(false);
  const [newGroupDraft, setNewGroupDraft] = useState('');
  const [preparationText, setPreparationText] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [favorite, setFavorite] = useState(false);

  // Photo picker state inside form
  const [pendingPhotoFile, setPendingPhotoFile] = useState<File | null>(null);
  const [pendingPhotoPreviewUrl, setPendingPhotoPreviewUrl] = useState<string | null>(null);
  const [removeExistingPhoto, setRemoveExistingPhoto] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Delete confirmation, favorite toggle & quick photo change loading
  const [pendingDelete, setPendingDelete] = useState<RecipeRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [togglingFavId, setTogglingFavId] = useState<string | null>(null);
  const [changingPhotoRecipeId, setChangingPhotoRecipeId] = useState<string | null>(null);
  const [quickPhotoError, setQuickPhotoError] = useState<string | null>(null);
  const detailPhotoInputRef = useRef<HTMLInputElement | null>(null);

  // Hold-to-edit / tap-to-edit single ingredient modal state
  const [editingIngredient, setEditingIngredient] = useState<{
    mode: 'recipe' | 'draft';
    recipeId?: string;
    index: number;
    titleValue: string;
    quantityValue: string;
    groupName: string | null;
  } | null>(null);
  const [creatingEditGroup, setCreatingEditGroup] = useState(false);
  const [newEditGroupDraft, setNewEditGroupDraft] = useState('');
  const [savingIngredient, setSavingIngredient] = useState(false);
  const [ingredientEditError, setIngredientEditError] = useState<string | null>(null);
  const ingredientEditTitleInputRef = useRef<HTMLInputElement | null>(null);
  const ingredientEditQtyInputRef = useRef<HTMLInputElement | null>(null);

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

  const formIngredientGroups = useMemo(
    () => listRecipeIngredientGroups(parsedIngredientsPreview),
    [parsedIngredientsPreview]
  );

  const parsedIngredientSections = useMemo(
    () => groupRecipeIngredients(parsedIngredientsPreview, { includeEmpty: true }),
    [parsedIngredientsPreview]
  );

  const parsedIngredientsCount = useMemo(
    () => countRecipeIngredients(parsedIngredientsPreview),
    [parsedIngredientsPreview]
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
    setRemoveExistingPhoto(false);
    setActiveIngredientGroup(null);
    setCreatingGroupOpen(false);
    setNewGroupDraft('');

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
    setRemoveExistingPhoto(false);
    if (!editingRecipe && !categoryManuallySet) {
      setCategory(suggestion.category);
    }
    setTitleFocused(false);
    setTitleHighlightIdx(-1);
  }

  function handleCreateIngredientGroup(rawName?: string) {
    const clean = capitalizeRecipeTitle((rawName ?? newGroupDraft).replace(/[\[\]]/g, '').trim()).slice(
      0,
      50
    );
    if (!clean) return;
    triggerHaptic('selection');
    setIngredientsText((prev) => {
      const existing = normalizeIngredientsList(prev);
      const alreadyExists = listRecipeIngredientGroups(existing).some(
        (g) => g.toLowerCase() === clean.toLowerCase()
      );
      if (alreadyExists) return existing.join('\n');
      return [...existing, formatRecipeIngredientGroupHeader(clean)].join('\n');
    });
    setActiveIngredientGroup(clean);
    setNewGroupDraft('');
    setCreatingGroupOpen(false);
  }

  const smartDraftPreview = useMemo(
    () => normalizeSmartIngredientDraft(ingredientDraft),
    [ingredientDraft]
  );

  function handleAddIngredientDraft() {
    const normalized = smartDraftPreview.raw;
    if (!normalized) return;
    triggerHaptic('selection');
    setIngredientsText((prev) => {
      const existing = normalizeIngredientsList(prev);
      return insertIngredientIntoGroup(existing, normalized, activeIngredientGroup).join('\n');
    });
    setIngredientDraft('');
  }

  function handleRemoveIngredientAt(indexToRemove: number) {
    triggerHaptic('light');
    setIngredientsText((prev) => {
      const existing = normalizeIngredientsList(prev);
      return removeRecipeIngredientAt(existing, indexToRemove).join('\n');
    });
  }

  function handleDissolveIngredientGroup(groupName: string) {
    triggerHaptic('light');
    setIngredientsText((prev) => {
      const existing = normalizeIngredientsList(prev);
      return removeIngredientGroupHeader(existing, groupName).join('\n');
    });
    if (activeIngredientGroup?.toLowerCase() === groupName.toLowerCase()) {
      setActiveIngredientGroup(null);
    }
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
    const draftClean = smartDraftPreview.raw;
    const baseIngredients = normalizeIngredientsList(ingredientsText);
    const ingredients = pruneEmptyIngredientHeaders(
      normalizeIngredientsList(
        draftClean
          ? insertIngredientIntoGroup(baseIngredients, draftClean, activeIngredientGroup)
          : baseIngredients
      )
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
      let nextPhotoKey = removeExistingPhoto ? undefined : editingRecipe?.photoFileKey;
      let nextPhotoName = removeExistingPhoto ? undefined : editingRecipe?.photoFileName;
      let nextPhotoMime = removeExistingPhoto ? undefined : editingRecipe?.photoFileMime;
      const oldPhotoKeyToDelete =
        editingRecipe?.photoFileKey && (removeExistingPhoto || pendingPhotoFile)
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

  async function handleCopyIngredients(recipe: RecipeRecord) {
    const sections = groupRecipeIngredients(recipe.ingredients);
    const hasNamedGroups = sections.some((s) => s.groupName !== null);
    const bodyText = hasNamedGroups
      ? sections
          .map((section) => {
            const heading = section.groupName || 'Resto della ricetta';
            const lines = section.items.map((it) => `- ${it.raw}`).join('\n');
            return `${heading}:\n${lines}`;
          })
          .join('\n\n')
      : recipe.ingredients.map((i) => `- ${i}`).join('\n');
    const text = `${recipe.title}\n\nIngredienti:\n${bodyText}`;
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

  async function handleQuickChangeRecipePhoto(recipe: RecipeRecord, file: File) {
    if (readOnly || changingPhotoRecipeId) return;
    if (!file.type.startsWith('image/')) {
      setQuickPhotoError('Seleziona un file immagine valido (JPG, PNG, WEBP, HEIC).');
      return;
    }
    if (file.size > 12_000_000) {
      setQuickPhotoError('L’immagine supera il limite massimo consentito (12 MB).');
      return;
    }

    setQuickPhotoError(null);
    setChangingPhotoRecipeId(recipe.id);
    try {
      const oldPhotoKey = recipe.photoFileKey;
      const targetKey = buildRecipePhotoFileKey(recipe.id || recipe.title);
      const savedVault = await saveVaultFile(
        targetKey,
        file,
        file.name || 'ricetta.jpg',
        file.type || 'image/jpeg',
        ownerUid || undefined,
        {
          encrypt: false,
          storageMode: 'auto',
          groupKey: `recipe:${recipe.id}`,
          groupSection: 'Ricette',
          groupTitle: recipe.title,
          actionLabel: oldPhotoKey ? 'Foto ricetta aggiornata' : 'Foto ricetta aggiunta',
          displayTitle: file.name || recipe.title,
        }
      );

      if (savedVault.blob) {
        const objUrl = URL.createObjectURL(savedVault.blob);
        setPhotoUrls((prev) => {
          if (prev[savedVault.key]) URL.revokeObjectURL(prev[savedVault.key]);
          return { ...prev, [savedVault.key]: objUrl };
        });
      }

      const { id, ...rest } = recipe;
      await onUpdateRecipe(id, {
        ...rest,
        photoFileKey: savedVault.key,
        photoFileName: savedVault.fileName,
        photoFileMime: savedVault.mimeType,
        updatedAt: new Date().toISOString().slice(0, 10),
      });

      if (oldPhotoKey && oldPhotoKey !== savedVault.key) {
        await deleteVaultFiles([oldPhotoKey], ownerUid || undefined, {
          groupSection: 'Ricette',
          groupTitle: recipe.title,
          actionLabel: 'Vecchia foto ricetta rimossa',
          displayTitle: recipe.photoFileName || recipe.title,
        }).catch(() => {});
        setPhotoUrls((prev) => {
          const next = { ...prev };
          if (next[oldPhotoKey]) {
            URL.revokeObjectURL(next[oldPhotoKey]);
            delete next[oldPhotoKey];
          }
          return next;
        });
      }

      triggerHaptic('success');
    } catch (err) {
      setQuickPhotoError(
        err instanceof Error ? err.message : 'Errore durante il cambio dell’immagine.'
      );
    } finally {
      setChangingPhotoRecipeId(null);
    }
  }

  // Long-press on desktop recipe card or ingredient -> open edit modal directly
  const longPressTimerRef = useRef<number | null>(null);
  const holdVisualTimerRef = useRef<number | null>(null);
  const longPressStartRef = useRef<{ x: number; y: number } | null>(null);
  const longPressFiredRef = useRef(false);
  const longPressFiredAtRef = useRef(0);
  const [holdingRecipeId, setHoldingRecipeId] = useState<string | null>(null);
  const [holdingIngredientKey, setHoldingIngredientKey] = useState<string | null>(null);

  function clearDesktopLongPress() {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    if (holdVisualTimerRef.current !== null) {
      window.clearTimeout(holdVisualTimerRef.current);
      holdVisualTimerRef.current = null;
    }
    longPressStartRef.current = null;
    setHoldingRecipeId(null);
    setHoldingIngredientKey(null);
  }

  useEffect(() => {
    return () => clearDesktopLongPress();
  }, []);

  const editingIngredientRecipe = useMemo(
    () =>
      editingIngredient?.mode === 'recipe' && editingIngredient.recipeId
        ? recipes.find((r) => r.id === editingIngredient.recipeId) || null
        : null,
    [recipes, editingIngredient]
  );

  const editingIngredientResolution = useMemo(() => {
    if (!editingIngredient) return null;
    return resolveSmartIngredientQuantity(
      editingIngredient.quantityValue,
      editingIngredient.titleValue
    );
  }, [editingIngredient]);

  const editingIngredientComposed = useMemo(() => {
    if (!editingIngredient || !editingIngredientResolution) return '';
    return composeRecipeIngredientString(
      editingIngredient.titleValue,
      editingIngredientResolution.quantity
    );
  }, [editingIngredient, editingIngredientResolution]);

  useEffect(() => {
    if (!editingIngredient) return;
    const timer = window.setTimeout(() => {
      const el = ingredientEditQtyInputRef.current || ingredientEditTitleInputRef.current;
      if (!el) return;
      el.focus({ preventScroll: true });
      const len = el.value.length;
      try {
        el.setSelectionRange(len, len);
      } catch {
        // ignore selection range errors on unsupported inputs
      }
    }, 50);
    return () => window.clearTimeout(timer);
  }, [editingIngredient?.mode, editingIngredient?.recipeId, editingIngredient?.index]);

  function toEditableQuantitySeed(parsedQty: string | null): string {
    if (!parsedQty) return '';
    if (/^~?×\d+(?:[.,/]\d+)?$/.test(parsedQty)) {
      return parsedQty.replace('×', '');
    }
    return parsedQty;
  }

  function openEditIngredientDialog(recipe: RecipeRecord, index: number) {
    if (readOnly) return;
    const current = recipe.ingredients[index];
    if (typeof current !== 'string' || isRecipeIngredientHeader(current)) return;
    const parsed = parseRecipeIngredientParts(current);
    setIngredientEditError(null);
    setCreatingEditGroup(false);
    setNewEditGroupDraft('');
    setEditingIngredient({
      mode: 'recipe',
      recipeId: recipe.id,
      index,
      titleValue: parsed.title || current,
      quantityValue: toEditableQuantitySeed(parsed.quantity),
      groupName: getIngredientGroupAt(recipe.ingredients, index),
    });
  }

  function openEditDraftIngredientDialog(index: number) {
    if (readOnly) return;
    const list = normalizeIngredientsList(ingredientsText);
    const current = list[index];
    if (typeof current !== 'string' || isRecipeIngredientHeader(current)) return;
    const parsed = parseRecipeIngredientParts(current);
    triggerHaptic('selection');
    setIngredientEditError(null);
    setCreatingEditGroup(false);
    setNewEditGroupDraft('');
    setEditingIngredient({
      mode: 'draft',
      index,
      titleValue: parsed.title || current,
      quantityValue: toEditableQuantitySeed(parsed.quantity),
      groupName: getIngredientGroupAt(list, index),
    });
  }

  async function handleSaveEditedIngredient(e: React.FormEvent) {
    e.preventDefault();
    if (!editingIngredient || savingIngredient || readOnly) return;

    const cleanTitle = editingIngredient.titleValue
      .replace(/^[\s\-•*·]+/, '')
      .trim();
    if (!cleanTitle) {
      setIngredientEditError(
        'Inserisci il nome dell’ingrediente oppure usa Elimina per rimuoverlo.'
      );
      return;
    }

    const resolution = resolveSmartIngredientQuantity(
      editingIngredient.quantityValue,
      cleanTitle
    );
    const composed = composeRecipeIngredientString(cleanTitle, resolution.quantity);
    if (!composed) {
      setIngredientEditError(
        'Inserisci il nome dell’ingrediente oppure usa Elimina per rimuoverlo.'
      );
      return;
    }

    if (editingIngredient.mode === 'draft') {
      const baseList = normalizeIngredientsList(ingredientsText);
      if (editingIngredient.index < 0 || editingIngredient.index >= baseList.length) {
        setEditingIngredient(null);
        return;
      }
      const nextList = moveIngredientToGroup(
        baseList,
        editingIngredient.index,
        composed,
        editingIngredient.groupName
      );
      const normalized = pruneEmptyIngredientHeaders(normalizeIngredientsList(nextList));
      setIngredientsText(normalized.join('\n'));
      triggerHaptic('success');
      setEditingIngredient(null);
      return;
    }

    if (!editingIngredientRecipe) return;
    if (
      editingIngredient.index < 0 ||
      editingIngredient.index >= editingIngredientRecipe.ingredients.length
    ) {
      setEditingIngredient(null);
      return;
    }

    const nextIngredients = moveIngredientToGroup(
      editingIngredientRecipe.ingredients,
      editingIngredient.index,
      composed,
      editingIngredient.groupName
    );
    const normalized = pruneEmptyIngredientHeaders(normalizeIngredientsList(nextIngredients));

    setSavingIngredient(true);
    setIngredientEditError(null);
    try {
      const { id, ...rest } = editingIngredientRecipe;
      await onUpdateRecipe(id, {
        ...rest,
        ingredients: normalized,
        updatedAt: new Date().toISOString().slice(0, 10),
      });
      triggerHaptic('success');
      setEditingIngredient(null);
    } catch (err) {
      setIngredientEditError(
        err instanceof Error ? err.message : 'Errore durante il salvataggio dell’ingrediente.'
      );
    } finally {
      setSavingIngredient(false);
    }
  }

  async function handleRemoveEditedIngredient() {
    if (!editingIngredient || savingIngredient || readOnly) return;

    if (editingIngredient.mode === 'draft') {
      const baseList = normalizeIngredientsList(ingredientsText);
      if (editingIngredient.index < 0 || editingIngredient.index >= baseList.length) {
        setEditingIngredient(null);
        return;
      }
      const nextList = pruneEmptyIngredientHeaders(
        removeRecipeIngredientAt(baseList, editingIngredient.index)
      );
      setIngredientsText(nextList.join('\n'));
      triggerHaptic('light');
      setEditingIngredient(null);
      return;
    }

    if (!editingIngredientRecipe) return;
    if (
      editingIngredient.index < 0 ||
      editingIngredient.index >= editingIngredientRecipe.ingredients.length
    ) {
      setEditingIngredient(null);
      return;
    }

    const removedIdx = editingIngredient.index;
    const nextIngredients = pruneEmptyIngredientHeaders(
      removeRecipeIngredientAt(editingIngredientRecipe.ingredients, removedIdx)
    );

    setSavingIngredient(true);
    setIngredientEditError(null);
    try {
      const { id, ...rest } = editingIngredientRecipe;
      await onUpdateRecipe(id, {
        ...rest,
        ingredients: nextIngredients,
        updatedAt: new Date().toISOString().slice(0, 10),
      });
      triggerHaptic('success');
      setEditingIngredient(null);
    } catch (err) {
      setIngredientEditError(
        err instanceof Error ? err.message : 'Errore durante la rimozione dell’ingrediente.'
      );
    } finally {
      setSavingIngredient(false);
    }
  }

  function makeDesktopCardLongPressHandlers(recipe: RecipeRecord) {
    if (readOnly) return {};
    return {
      onPointerDown: (e: React.PointerEvent) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        if (
          (e.target as HTMLElement).closest(
            'button[data-no-longpress="true"], a[data-no-longpress="true"], [data-no-longpress="true"]'
          )
        ) {
          return;
        }
        clearDesktopLongPress();
        longPressFiredRef.current = false;
        longPressStartRef.current = { x: e.clientX, y: e.clientY };

        holdVisualTimerRef.current = window.setTimeout(() => {
          holdVisualTimerRef.current = null;
          setHoldingRecipeId(recipe.id);
        }, 120);

        longPressTimerRef.current = window.setTimeout(() => {
          longPressTimerRef.current = null;
          longPressFiredRef.current = true;
          longPressFiredAtRef.current = Date.now();
          setHoldingRecipeId(null);
          triggerHaptic('longPress');
          openEditRecipeForm(recipe);
        }, 420);
      },
      onPointerMove: (e: React.PointerEvent) => {
        if (!longPressStartRef.current || longPressTimerRef.current === null) return;
        const dx = e.clientX - longPressStartRef.current.x;
        const dy = e.clientY - longPressStartRef.current.y;
        if (dx * dx + dy * dy > 196) {
          clearDesktopLongPress();
        }
      },
      onPointerUp: () => clearDesktopLongPress(),
      onPointerCancel: () => clearDesktopLongPress(),
      onPointerLeave: () => clearDesktopLongPress(),
      onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    };
  }

  function makeDesktopIngredientLongPressHandlers(recipe: RecipeRecord, idx: number) {
    if (readOnly) return {};
    const ingKey = `${recipe.id}:${idx}`;
    return {
      onPointerDown: (e: React.PointerEvent) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        clearDesktopLongPress();
        longPressFiredRef.current = false;
        longPressStartRef.current = { x: e.clientX, y: e.clientY };

        holdVisualTimerRef.current = window.setTimeout(() => {
          holdVisualTimerRef.current = null;
          setHoldingIngredientKey(ingKey);
        }, 120);

        longPressTimerRef.current = window.setTimeout(() => {
          longPressTimerRef.current = null;
          longPressFiredRef.current = true;
          longPressFiredAtRef.current = Date.now();
          setHoldingIngredientKey(null);
          triggerHaptic('longPress');
          openEditIngredientDialog(recipe, idx);
        }, 420);
      },
      onPointerMove: (e: React.PointerEvent) => {
        if (!longPressStartRef.current || longPressTimerRef.current === null) return;
        const dx = e.clientX - longPressStartRef.current.x;
        const dy = e.clientY - longPressStartRef.current.y;
        if (dx * dx + dy * dy > 196) {
          clearDesktopLongPress();
        }
      },
      onPointerUp: () => clearDesktopLongPress(),
      onPointerCancel: () => clearDesktopLongPress(),
      onPointerLeave: () => clearDesktopLongPress(),
      onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    };
  }

  function consumeDesktopLongPressSuppressClick(): boolean {
    if (!longPressFiredRef.current) return false;
    const withinWindow = Date.now() - longPressFiredAtRef.current < 800;
    longPressFiredRef.current = false;
    return withinWindow;
  }

  const existingCustomFormUrl =
    !removeExistingPhoto && editingRecipe?.photoFileKey
      ? photoUrls[editingRecipe.photoFileKey]
      : undefined;

  const activeFormPhotoPreview = pendingPhotoPreviewUrl || existingCustomFormUrl || undefined;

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
        copiedIngredientsId={copiedIngredientsId}
        onCopyIngredients={handleCopyIngredients}
        onOpenNewForm={openNewRecipeForm}
        onOpenEditForm={openEditRecipeForm}
        onRequestDelete={setPendingDelete}
        changingPhotoRecipeId={changingPhotoRecipeId}
        quickPhotoError={quickPhotoError}
        onClearQuickPhotoError={() => setQuickPhotoError(null)}
        onQuickChangePhoto={handleQuickChangeRecipePhoto}
        onRequestEditIngredient={openEditIngredientDialog}
        isIngredientEditOpen={Boolean(editingIngredient)}
        onCloseIngredientEdit={() => {
          if (!savingIngredient) {
            setEditingIngredient(null);
            setIngredientEditError(null);
          }
        }}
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
            const totalMin = getRecipeTotalMinutes(recipe);
            const metaLine = [
              recipe.category,
              recipe.servings,
              totalMin ? formatMinutesLabel(totalMin) : '',
            ]
              .filter(Boolean)
              .join(' · ');

            const isHoldingCard = holdingRecipeId === recipe.id;

            return (
              <article
                key={recipe.id}
                {...makeDesktopCardLongPressHandlers(recipe)}
                onClick={() => {
                  if (consumeDesktopLongPressSuppressClick()) return;
                  triggerHaptic('selection');
                  setQuickPhotoError(null);
                  setSelectedRecipeId(recipe.id);
                }}
                className={`relative group cursor-pointer select-none rounded-2xl border border-stone-200/90 dark:border-white/[0.08] bg-white/95 hover:bg-white dark:bg-white/[0.04] dark:hover:bg-white/[0.07] overflow-hidden flex flex-col transition-all ${
                  isHoldingCard
                    ? 'scale-[0.98] ring-2 ring-amber-400/80 dark:ring-amber-400/70 shadow-md shadow-amber-500/15'
                    : ''
                }`}
              >
                {isHoldingCard && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-amber-500/20 dark:bg-amber-400/20 overflow-hidden z-20"
                  >
                    <span className="block h-full w-full bg-gradient-to-r from-amber-500 to-orange-500 dark:from-amber-400 dark:to-orange-400 animate-haptic-hold-fill" />
                  </span>
                )}

                {/* Photo Cover / Clean Fallback */}
                <div className="relative aspect-square bg-stone-100 dark:bg-white/[0.04] overflow-hidden shrink-0">
                  {coverUrl ? (
                    <img
                      src={coverUrl}
                      alt={recipe.title}
                      className="w-full h-full object-cover"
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
                      data-no-longpress="true"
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
                    {(() => {
                      const plainIngredients = recipe.ingredients.filter(
                        (line) => !isRecipeIngredientHeader(line)
                      );
                      if (plainIngredients.length > 0) {
                        return (
                          <p className="text-xs text-slate-600 dark:text-stone-300 line-clamp-2 pt-0.5">
                            <span className="font-semibold text-slate-700 dark:text-stone-200 tabular-nums">
                              {plainIngredients.length}{' '}
                              {plainIngredients.length === 1 ? 'ingrediente' : 'ingredienti'}:
                            </span>{' '}
                            {plainIngredients.slice(0, 4).join(', ')}
                            {plainIngredients.length > 4 ? '…' : ''}
                          </p>
                        );
                      }
                      if (recipe.preparation) {
                        return (
                          <p className="text-xs text-slate-600 dark:text-stone-300 line-clamp-2 pt-0.5">
                            {recipe.preparation}
                          </p>
                        );
                      }
                      return null;
                    })()}
                  </div>

                  {/* Card Footer */}
                  <div className="pt-2.5 border-t border-stone-100 dark:border-white/[0.06] flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 dark:text-brand-400">
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Apri ricetta</span>
                    </span>

                    <div
                      data-no-longpress="true"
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
          disabled={Boolean(editingIngredient)}
          onDismiss={() => {
            setQuickPhotoError(null);
            setSelectedRecipeId(null);
          }}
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
                onClick={() => {
                  setQuickPhotoError(null);
                  setSelectedRecipeId(null);
                }}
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
              const isPhotoLoading = Boolean(
                !customCoverUrl &&
                  selectedRecipe.photoFileKey &&
                  !missingPhotoKeys[selectedRecipe.photoFileKey]
              );
              const isChangingThisPhoto = changingPhotoRecipeId === selectedRecipe.id;

              const squareContent = customCoverUrl ? (
                <img
                  src={customCoverUrl}
                  alt={selectedRecipe.title}
                  className="w-full h-full object-cover"
                />
              ) : isPhotoLoading ? (
                <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-stone-400 dark:text-stone-500">
                  <Loader2 className="w-5 h-5 animate-spin opacity-70" />
                </div>
              ) : (
                <RecipeDishCoverArt
                  title={selectedRecipe.title}
                  category={selectedRecipe.category}
                  ingredients={selectedRecipe.ingredients}
                />
              );

              return (
                <div className="flex flex-col items-center gap-2">
                  {!readOnly && (
                    <input
                      ref={detailPhotoInputRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (file) void handleQuickChangeRecipePhoto(selectedRecipe, file);
                      }}
                      className="hidden"
                    />
                  )}
                  {readOnly ? (
                    <div className="w-36 sm:w-44 mx-auto aspect-square rounded-2xl overflow-hidden bg-stone-100 dark:bg-white/[0.04] border border-stone-200/80 dark:border-white/[0.08]">
                      {squareContent}
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isChangingThisPhoto}
                      onClick={() => detailPhotoInputRef.current?.click()}
                      aria-label="Cambia immagine ricetta"
                      title="Clicca per cambiare immagine"
                      className="group relative block w-36 sm:w-44 mx-auto aspect-square rounded-2xl overflow-hidden bg-stone-100 dark:bg-white/[0.04] border border-stone-200/80 dark:border-white/[0.08] focus:outline-none focus:ring-2 focus:ring-brand-500/50 cursor-pointer disabled:opacity-75"
                    >
                      {squareContent}
                      {isChangingThisPhoto ? (
                        <div className="absolute inset-0 bg-slate-950/45 flex items-center justify-center">
                          <Loader2 className="w-6 h-6 animate-spin text-white" />
                        </div>
                      ) : (
                        <span className="absolute bottom-2 right-2 w-8 h-8 rounded-full bg-white/92 dark:bg-slate-900/90 backdrop-blur-xs border border-stone-200/90 dark:border-white/[0.15] shadow-sm flex items-center justify-center text-slate-700 dark:text-stone-200 group-hover:scale-105 transition-transform">
                          <Camera className="w-4 h-4" />
                        </span>
                      )}
                    </button>
                  )}
                  {quickPhotoError && (
                    <p
                      role="alert"
                      className="text-[11px] font-medium text-rose-600 dark:text-rose-400 text-center"
                    >
                      {quickPhotoError}
                    </p>
                  )}
                </div>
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

            {/* Ingredienti */}
            {(() => {
              const totalIngCount = countRecipeIngredients(selectedRecipe.ingredients);
              const sections = groupRecipeIngredients(selectedRecipe.ingredients);
              const hasNamedGroups = sections.some((s) => s.groupName !== null);

              const renderDesktopIngCard = (
                item: string,
                idx: number,
                tone: 'neutral' | 'amber' | 'sky' = 'neutral'
              ) => {
                const ingKey = `${selectedRecipe.id}:${idx}`;
                const isHolding = holdingIngredientKey === ingKey;
                const parsed = parseRecipeIngredientParts(item);
                const tileBg =
                  tone === 'amber'
                    ? 'bg-amber-50/75 dark:bg-amber-500/[0.08] hover:bg-amber-100/70 dark:hover:bg-amber-500/[0.13]'
                    : tone === 'sky'
                      ? 'bg-sky-50/75 dark:bg-sky-500/[0.08] hover:bg-sky-100/70 dark:hover:bg-sky-500/[0.13]'
                      : 'bg-stone-100/75 dark:bg-white/[0.045] hover:bg-stone-200/65 dark:hover:bg-white/[0.08]';

                return (
                  <li key={`${selectedRecipe.id}-ing-${idx}`} className="min-w-0">
                    <div
                      {...makeDesktopIngredientLongPressHandlers(selectedRecipe, idx)}
                      title={!readOnly ? 'Tieni premuto per modificare' : undefined}
                      className={`relative overflow-hidden w-full h-full min-h-[50px] px-2.5 py-2 rounded-xl ${
                        !readOnly ? tileBg : 'bg-stone-100/70 dark:bg-white/[0.045]'
                      } text-slate-800 dark:text-stone-100 flex items-center gap-2.5 text-left select-none transition-colors ${
                        isHolding
                          ? 'scale-[0.97] ring-2 ring-amber-400/80 dark:ring-amber-400/70 shadow-md shadow-amber-500/15'
                          : ''
                      }`}
                    >
                      {isHolding && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-amber-400/80 dark:bg-amber-300/80 origin-left animate-haptic-hold-fill"
                        />
                      )}
                      <GroceryProductArt name={parsed.artName} className="w-7 h-7 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-semibold leading-snug text-slate-900 dark:text-stone-100 break-words line-clamp-2">
                          {parsed.title}
                        </div>
                        {parsed.quantity && (
                          <span className="mt-0.5 block text-[11px] font-mono tabular-nums font-bold text-amber-700 dark:text-amber-300">
                            {parsed.quantity}
                          </span>
                        )}
                      </div>
                    </div>
                  </li>
                );
              };

              return (
                <section className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-stone-100 tabular-nums">
                        Ingredienti ({totalIngCount})
                      </h3>
                      {!readOnly && totalIngCount > 0 && (
                        <p className="text-[11px] text-slate-400 dark:text-stone-500">
                          Tieni premuto un ingrediente per modificarlo o cambiarne il gruppo
                        </p>
                      )}
                    </div>
                    {totalIngCount > 0 && (
                      <button
                        type="button"
                        onClick={() => void handleCopyIngredients(selectedRecipe)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-stone-100/80 hover:bg-stone-200/70 dark:bg-white/[0.06] dark:hover:bg-white/[0.1] text-slate-600 dark:text-stone-300 transition-colors"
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

                  {totalIngCount === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-stone-400">
                      Nessun ingrediente elencato.
                    </p>
                  ) : !hasNamedGroups ? (
                    <ul className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {sections
                        .flatMap((s) => s.items)
                        .map(({ raw, index }) => renderDesktopIngCard(raw, index, 'neutral'))}
                    </ul>
                  ) : (
                    <div className="space-y-4 pt-0.5">
                      {sections.map((section, sIdx) => {
                        const isGeneral = section.groupName === null;
                        const namedIdx = sections
                          .slice(0, sIdx)
                          .filter((s) => s.groupName !== null).length;
                        const tone: 'neutral' | 'amber' | 'sky' = isGeneral
                          ? 'neutral'
                          : namedIdx % 2 === 0
                            ? 'amber'
                            : 'sky';
                        const titleColor = isGeneral
                          ? 'text-slate-600 dark:text-stone-300'
                          : namedIdx % 2 === 0
                            ? 'text-amber-800 dark:text-amber-300'
                            : 'text-sky-800 dark:text-sky-300';
                        const lineColor = isGeneral
                          ? 'bg-stone-200/85 dark:bg-white/[0.08]'
                          : namedIdx % 2 === 0
                            ? 'bg-amber-200/80 dark:bg-amber-500/25'
                            : 'bg-sky-200/80 dark:bg-sky-500/25';

                        return (
                          <div
                            key={`d-sec-${section.groupName || 'general'}-${sIdx}`}
                            className="space-y-2"
                          >
                            <div className="flex items-center gap-2">
                              <span
                                className={`inline-flex items-center gap-1.5 text-xs font-bold shrink-0 ${titleColor}`}
                              >
                                {isGeneral ? (
                                  <UtensilsCrossed className="w-3.5 h-3.5 shrink-0" />
                                ) : (
                                  <ChefHat className="w-3.5 h-3.5 shrink-0" />
                                )}
                                <span className="truncate max-w-[240px]">
                                  {section.groupName || 'Resto della ricetta'}
                                </span>
                              </span>
                              <span className={`h-px flex-1 ${lineColor}`} aria-hidden="true" />
                              <span className="text-[11px] font-medium text-slate-400 dark:text-stone-500 tabular-nums shrink-0">
                                {section.items.length}
                              </span>
                            </div>

                            <ul className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                              {section.items.map(({ raw, index }) =>
                                renderDesktopIngCard(raw, index, tone)
                              )}
                            </ul>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })()}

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
          disabled={saving || Boolean(editingIngredient)}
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
                              <RecipeDishCoverArt
                                title={s.title}
                                category={s.category}
                                compact
                              />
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
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-stone-300">
                Foto del piatto (opzionale)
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
                  <div className="p-3 sm:p-4 flex justify-center bg-stone-100/85 dark:bg-slate-950/50">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      aria-label="Cambia immagine ricetta"
                      title="Clicca per cambiare immagine"
                      className="group relative w-40 sm:w-44 aspect-square rounded-xl overflow-hidden border border-stone-200/80 dark:border-white/[0.1] shadow-xs bg-stone-100 dark:bg-slate-900 cursor-pointer"
                    >
                      <img
                        src={activeFormPhotoPreview}
                        alt="Anteprima ricetta"
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute bottom-2 right-2 w-7 h-7 rounded-full bg-white/92 dark:bg-slate-900/90 backdrop-blur-xs border border-stone-200/90 dark:border-white/[0.15] shadow-sm flex items-center justify-center text-slate-700 dark:text-stone-200 group-hover:scale-105 transition-transform">
                        <Camera className="w-3.5 h-3.5" />
                      </span>
                    </button>
                  </div>

                  <div className="px-2.5 py-2 flex flex-wrap items-center justify-between gap-2 bg-white/95 dark:bg-slate-900/90 border-t border-stone-200/80 dark:border-white/[0.08]">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-600 dark:text-brand-400 hover:underline shrink-0"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>Carica foto</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (pendingPhotoPreviewUrl) {
                          URL.revokeObjectURL(pendingPhotoPreviewUrl);
                        }
                        setPendingPhotoFile(null);
                        setPendingPhotoPreviewUrl(null);
                        setRemoveExistingPhoto(true);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:underline shrink-0"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Rimuovi</span>
                    </button>
                  </div>
                </div>
              ) : removeExistingPhoto && editingRecipe?.photoFileKey ? (
                <div className="rounded-xl border border-stone-200 dark:border-white/[0.1] overflow-hidden bg-stone-100 dark:bg-white/[0.04]">
                  <div className="p-3 sm:p-4 flex justify-center bg-stone-100/85 dark:bg-slate-950/50">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      aria-label="Carica nuova immagine ricetta"
                      title="Clicca per caricare una foto"
                      className="group relative w-40 sm:w-44 aspect-square rounded-xl overflow-hidden border border-stone-200/80 dark:border-white/[0.1] shadow-xs cursor-pointer"
                    >
                      <RecipeDishCoverArt
                        title={title || editingRecipe.title}
                        category={category}
                        ingredients={parsedIngredientsPreview}
                      />
                      <span className="absolute bottom-2 right-2 w-7 h-7 rounded-full bg-white/92 dark:bg-slate-900/90 backdrop-blur-xs border border-stone-200/90 dark:border-white/[0.15] shadow-sm flex items-center justify-center text-slate-700 dark:text-stone-200 group-hover:scale-105 transition-transform">
                        <Camera className="w-3.5 h-3.5" />
                      </span>
                    </button>
                  </div>
                  <div className="px-2.5 py-2 flex flex-wrap items-center justify-between gap-2 bg-white/95 dark:bg-slate-900/90 border-t border-stone-200/80 dark:border-white/[0.08]">
                    <span className="text-[11px] text-slate-500 dark:text-stone-400 truncate">
                      Foto rimossa
                    </span>
                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={() => setRemoveExistingPhoto(false)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline shrink-0"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Ripristina</span>
                      </button>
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
                      Carica una foto dal dispositivo (opzionale)
                    </span>
                  </button>
                </div>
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
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-stone-300">
                  Ingredienti
                </label>
                <span className="text-[11px] text-slate-400 dark:text-stone-500 tabular-nums">
                  {parsedIngredientsCount}{' '}
                  {parsedIngredientsCount === 1 ? 'ingrediente' : 'ingredienti'}
                  {formIngredientGroups.length > 0
                    ? ` · ${formIngredientGroups.length} ${
                        formIngredientGroups.length === 1 ? 'gruppo' : 'gruppi'
                      }`
                    : ''}
                </span>
              </div>

              {/* Group Picker & Creator */}
              <div className="space-y-2 pt-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-stone-400">
                    <Layers className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span>Aggiungi nel gruppo</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      setCreatingGroupOpen((prev) => !prev);
                    }}
                    className="min-h-[28px] px-2 py-0.5 rounded-lg text-[11px] font-semibold text-amber-700 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-500/10 inline-flex items-center gap-1 transition-colors"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Nuovo gruppo</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      setActiveIngredientGroup(null);
                    }}
                    className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                      activeIngredientGroup === null
                        ? 'bg-slate-900 text-white dark:bg-stone-100 dark:text-stone-950'
                        : 'bg-stone-100/80 dark:bg-white/[0.06] text-slate-600 dark:text-stone-300 hover:bg-stone-200/70 dark:hover:bg-white/[0.1]'
                    }`}
                  >
                    Resto della ricetta
                  </button>
                  {formIngredientGroups.map((gName) => {
                    const isSelected =
                      activeIngredientGroup?.toLowerCase() === gName.toLowerCase();
                    return (
                      <button
                        key={`form-grp-${gName}`}
                        type="button"
                        onClick={() => {
                          triggerHaptic('selection');
                          setActiveIngredientGroup(gName);
                        }}
                        className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                          isSelected
                            ? 'bg-amber-600 text-white dark:bg-amber-500 dark:text-stone-950'
                            : 'bg-amber-50/90 dark:bg-amber-500/15 text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-500/25'
                        }`}
                      >
                        {gName}
                      </button>
                    );
                  })}
                </div>

                {creatingGroupOpen && (
                  <div className="pt-2 border-t border-stone-200/70 dark:border-white/[0.08] space-y-2">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        maxLength={50}
                        value={newGroupDraft}
                        onChange={(e) => setNewGroupDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleCreateIngredientGroup();
                          }
                        }}
                        placeholder="Nome gruppo (es. Besciamella, Ragù, Crema)..."
                        className="flex-1 min-w-0 min-h-[36px] px-2.5 py-1 text-xs rounded-lg border border-stone-200 dark:border-white/[0.12] bg-white dark:bg-slate-950/70 text-slate-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                      />
                      <button
                        type="button"
                        disabled={!newGroupDraft.trim()}
                        onClick={() => handleCreateIngredientGroup()}
                        className="min-h-[36px] px-3 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-45 text-white dark:bg-amber-500 dark:text-stone-950 text-xs font-semibold shrink-0"
                      >
                        Crea
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-1">
                      {['Besciamella', 'Ragù', 'Crema', 'Ripieno', 'Impasto', 'Salsa'].map(
                        (preset) => (
                          <button
                            key={`preset-${preset}`}
                            type="button"
                            onClick={() => handleCreateIngredientGroup(preset)}
                            className="px-2 py-1 rounded-md bg-stone-100 dark:bg-white/[0.06] text-[10.5px] font-medium text-slate-600 dark:text-stone-300 hover:bg-amber-50 hover:text-amber-700 dark:hover:bg-amber-500/15 dark:hover:text-amber-300 transition-colors"
                          >
                            + {preset}
                          </button>
                        )
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1 min-w-0">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center pointer-events-none">
                      {ingredientDraft.trim() ? (
                        <GroceryProductArt
                          name={extractIngredientArtName(smartDraftPreview.raw || ingredientDraft)}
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
                      placeholder={
                        activeIngredientGroup
                          ? `Aggiungi a "${activeIngredientGroup}" (es. 1 latte)...`
                          : 'Aggiungi (es. 600 pasta, 1 latte, 200 g zucchero)...'
                      }
                      className="w-full min-h-[42px] sm:min-h-[38px] pl-10 pr-3 py-1.5 text-xs rounded-xl border border-stone-200 dark:border-white/[0.12] bg-white dark:bg-slate-950/70 text-slate-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-brand-500/40"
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
                {smartDraftPreview.smartApplied && (
                  <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300 pl-1">
                    Riconosciuto automaticamente come{' '}
                    <span className="font-bold">{smartDraftPreview.raw}</span>
                  </p>
                )}
              </div>

              <textarea
                rows={4}
                value={ingredientsText}
                onChange={(e) => setIngredientsText(e.target.value)}
                placeholder={
                  'Oppure scrivi o incolla più righe (usa [Besciamella] per raggruppare):\n[Besciamella]\n1 l di latte\n80 g di farina\n[Resto della ricetta]\n400 g di rigatoni'
                }
                className="w-full px-3 py-2 text-xs leading-relaxed rounded-xl border border-stone-200 dark:border-white/[0.12] bg-white dark:bg-slate-950/70 text-slate-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-brand-500/40 resize-y"
              />

              {parsedIngredientSections.length > 0 && (
                <div
                  aria-label="Anteprima ingredienti con icone"
                  className="space-y-3 pt-1"
                >
                  {parsedIngredientSections.map((section, sIdx) => {
                    const isNamed = section.groupName !== null;
                    const showSectionChrome = isNamed || formIngredientGroups.length > 0;
                    const rowSurface = isNamed
                      ? 'bg-amber-50/70 dark:bg-amber-500/[0.08]'
                      : 'bg-stone-100/75 dark:bg-white/[0.045]';

                    const itemsGrid =
                      section.items.length === 0 ? (
                        <p className="text-[11px] text-amber-800/80 dark:text-amber-300/80 px-1 py-0.5">
                          Nessun ingrediente ancora: seleziona &ldquo;{section.groupName}&rdquo; qui sopra e aggiungi gli ingredienti.
                        </p>
                      ) : (
                        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {section.items.map(({ raw, index }) => {
                            const parsed = parseRecipeIngredientParts(raw);
                            return (
                              <li
                                key={`preview-ing-${index}-${raw}`}
                                className={`min-h-[42px] px-2 py-1 rounded-xl ${rowSurface} flex items-center gap-1.5`}
                              >
                                <button
                                  type="button"
                                  onClick={() => openEditDraftIngredientDialog(index)}
                                  title="Tocca per modificare titolo o quantità"
                                  className="flex-1 min-w-0 flex items-center gap-2 text-left rounded-lg px-0.5 py-0.5 hover:bg-white/60 dark:hover:bg-white/[0.05] transition-colors"
                                >
                                  <GroceryProductArt
                                    name={parsed.artName}
                                    className="w-6.5 h-6.5 shrink-0"
                                  />
                                  <span className="flex-1 min-w-0 flex flex-wrap items-baseline gap-x-1.5">
                                    <span className="text-xs font-semibold text-slate-800 dark:text-stone-100 leading-snug break-words">
                                      {parsed.title}
                                    </span>
                                    {parsed.quantity && (
                                      <span className="text-[11px] font-mono tabular-nums font-bold text-amber-700 dark:text-amber-300">
                                        {parsed.quantity}
                                      </span>
                                    )}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Rimuovi ${raw}`}
                                  onClick={() => handleRemoveIngredientAt(index)}
                                  className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-rose-600 dark:text-stone-500 dark:hover:text-rose-400 shrink-0 transition-colors"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      );

                    if (!showSectionChrome) {
                      return <div key={`preview-sec-flat-${sIdx}`}>{itemsGrid}</div>;
                    }

                    return (
                      <div
                        key={`preview-sec-${section.groupName || 'general'}-${sIdx}`}
                        className="space-y-2"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 text-[11.5px] font-bold shrink-0 ${
                              isNamed
                                ? 'text-amber-800 dark:text-amber-300'
                                : 'text-slate-600 dark:text-stone-300'
                            }`}
                          >
                            {isNamed ? (
                              <ChefHat className="w-3.5 h-3.5 shrink-0" />
                            ) : (
                              <UtensilsCrossed className="w-3.5 h-3.5 shrink-0" />
                            )}
                            <span>{section.groupName || 'Resto della ricetta'}</span>
                          </span>
                          <span
                            className={`h-px flex-1 ${
                              isNamed
                                ? 'bg-amber-200/80 dark:bg-amber-500/25'
                                : 'bg-stone-200/85 dark:bg-white/[0.08]'
                            }`}
                            aria-hidden="true"
                          />
                          {isNamed && section.groupName && (
                            <button
                              type="button"
                              onClick={() => handleDissolveIngredientGroup(section.groupName!)}
                              className="text-[10.5px] font-medium text-slate-400 hover:text-rose-600 dark:text-stone-400 dark:hover:text-rose-400 shrink-0"
                            >
                              Rimuovi gruppo
                            </button>
                          )}
                        </div>
                        {itemsGrid}
                      </div>
                    );
                  })}
                </div>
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
      {/* Edit Single Ingredient Modal (Hold-to-Edit or Form Draft Tap-to-Edit) */}
      {editingIngredient &&
        editingIngredientResolution &&
        (editingIngredient.mode === 'draft' || editingIngredientRecipe) && (
          <SwipeableSheet
            portal
            asForm
            onSubmit={handleSaveEditedIngredient}
            disabled={savingIngredient}
            mobileBreakpoint="sm"
            onDismiss={() => {
              if (!savingIngredient) {
                setEditingIngredient(null);
                setIngredientEditError(null);
              }
            }}
            backdropClassName="fixed inset-0 z-[96] bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
            sheetClassName="w-full sm:max-w-md max-h-[min(92dvh,100%)] flex flex-col rounded-t-3xl sm:rounded-2xl border-t sm:border border-stone-200 dark:border-white/[0.12] bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
            ariaLabel="Modifica ingrediente"
          >
            <div className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0">
              <div className="w-10 h-1.5 rounded-full bg-stone-300 dark:bg-stone-700" />
            </div>

            <div className="px-4 sm:px-5 py-3 border-b border-stone-200 dark:border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-600 dark:bg-amber-400/18 dark:text-amber-300 flex items-center justify-center shrink-0">
                  <Pencil className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-stone-100 truncate">
                    Modifica ingrediente
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-stone-400 truncate">
                    {editingIngredientRecipe?.title ||
                      capitalizeRecipeTitle(title) ||
                      'Bozza ricetta'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={savingIngredient}
                aria-label="Chiudi modifica ingrediente"
                onClick={() => {
                  setEditingIngredient(null);
                  setIngredientEditError(null);
                }}
                className="min-w-[40px] min-h-[40px] sm:min-w-[34px] sm:min-h-[34px] -mr-1 inline-flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-white/[0.08]"
              >
                <X className="w-5 h-5 sm:w-4 sm:h-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4">
              {ingredientEditError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 dark:border-rose-500/35 bg-rose-50 dark:bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300"
                >
                  {ingredientEditError}
                </div>
              )}

              {/* Clean Live Preview (no nested boxes) */}
              {(() => {
                const previewTitle =
                  capitalizeRecipeTitle(editingIngredient.titleValue.trim()) ||
                  'Nome ingrediente';
                const previewArtName =
                  extractIngredientArtName(previewTitle) || previewTitle;
                const previewQty = editingIngredientResolution.quantity;
                const previewFriendly = editingIngredientResolution.friendlyLabel;

                return (
                  <div className="rounded-2xl bg-amber-50/65 dark:bg-amber-500/[0.07] px-3.5 py-2.5 flex items-center gap-3">
                    <GroceryProductArt name={previewArtName} className="w-10 h-10 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span
                          className={`text-sm font-bold leading-snug break-words ${
                            editingIngredient.titleValue.trim()
                              ? 'text-slate-900 dark:text-stone-100'
                              : 'text-slate-400 dark:text-stone-500 italic'
                          }`}
                        >
                          {previewTitle}
                        </span>
                        {previewQty && (
                          <span className="text-xs font-mono tabular-nums font-bold text-amber-700 dark:text-amber-300">
                            {previewQty}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-stone-400 mt-0.5 truncate">
                        {editingIngredientComposed ? (
                          <>
                            Risultato:{' '}
                            <span className="font-semibold text-slate-700 dark:text-stone-200">
                              {editingIngredientComposed}
                            </span>
                            {editingIngredientResolution.inferred &&
                              previewFriendly &&
                              previewFriendly !== previewQty && (
                                <span className="text-amber-700 dark:text-amber-300">
                                  {' '}
                                  ({previewFriendly})
                                </span>
                              )}
                          </>
                        ) : (
                          'Scrivi titolo e quantità qui sotto'
                        )}
                      </p>
                    </div>
                  </div>
                );
              })()}

              {/* Separated Title & Quantity Inputs */}
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-stone-300">
                    Ingrediente
                  </label>
                  <div className="relative">
                    <input
                      ref={ingredientEditTitleInputRef}
                      type="text"
                      maxLength={90}
                      disabled={savingIngredient}
                      value={editingIngredient.titleValue}
                      onChange={(e) => {
                        const nextTitle = e.target.value;
                        setIngredientEditError(null);
                        setEditingIngredient((prev) =>
                          prev ? { ...prev, titleValue: nextTitle } : prev
                        );
                      }}
                      placeholder="Es. Latte, Pasta, Burro, Sale fino..."
                      className="w-full min-h-[44px] sm:min-h-[40px] pl-3 pr-9 py-2 text-sm sm:text-xs font-medium rounded-xl border border-stone-200 dark:border-white/[0.12] bg-white dark:bg-slate-950/70 text-slate-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                    />
                    {editingIngredient.titleValue && !savingIngredient && (
                      <button
                        type="button"
                        aria-label="Pulisci nome ingrediente"
                        onClick={() => {
                          setIngredientEditError(null);
                          setEditingIngredient((prev) =>
                            prev ? { ...prev, titleValue: '' } : prev
                          );
                          ingredientEditTitleInputRef.current?.focus();
                        }}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-stone-200"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-stone-300">
                      Quantità
                    </label>
                    {editingIngredientResolution.inferred &&
                      editingIngredientResolution.friendlyLabel && (
                        <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                          Capito: {editingIngredientResolution.friendlyLabel}
                        </span>
                      )}
                  </div>

                  <div className="relative flex items-center">
                    <input
                      ref={ingredientEditQtyInputRef}
                      type="text"
                      inputMode="text"
                      maxLength={40}
                      disabled={savingIngredient}
                      value={editingIngredient.quantityValue}
                      onChange={(e) => {
                        const nextQty = e.target.value;
                        setIngredientEditError(null);
                        setEditingIngredient((prev) =>
                          prev ? { ...prev, quantityValue: nextQty } : prev
                        );
                      }}
                      placeholder="Es. 1, 500, 600, 2 cucchiai, q.b."
                      className={`w-full min-h-[44px] sm:min-h-[40px] pl-3 py-2 text-sm sm:text-xs font-mono tabular-nums rounded-xl border border-stone-200 dark:border-white/[0.12] bg-white dark:bg-slate-950/70 text-slate-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-brand-500/40 ${
                        editingIngredientResolution.inferred &&
                        editingIngredientResolution.quantity
                          ? 'pr-28'
                          : 'pr-10'
                      }`}
                    />
                    <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
                      {editingIngredientResolution.inferred &&
                        editingIngredientResolution.quantity && (
                          <span className="pointer-events-none px-2 py-0.5 rounded-lg bg-amber-500/15 dark:bg-amber-400/20 text-amber-800 dark:text-amber-200 text-[11px] font-mono font-bold">
                            → {editingIngredientResolution.quantity}
                          </span>
                        )}
                      {editingIngredient.quantityValue && !savingIngredient && (
                        <button
                          type="button"
                          aria-label="Pulisci quantità"
                          onClick={() => {
                            setIngredientEditError(null);
                            setEditingIngredient((prev) =>
                              prev ? { ...prev, quantityValue: '' } : prev
                            );
                            ingredientEditQtyInputRef.current?.focus();
                          }}
                          className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-stone-200"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Quick Tailored Unit Chips */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    {editingIngredientResolution.suggestedUnits.map((unitChip) => {
                      const activeUnit = editingIngredientResolution.activeUnit;
                      const isActive =
                        activeUnit === unitChip ||
                        (unitChip === 'cucchiai' && activeUnit === 'cucchiaio') ||
                        (unitChip === 'cucchiaini' && activeUnit === 'cucchiaino');

                      return (
                        <button
                          key={`unit-chip-${unitChip}`}
                          type="button"
                          disabled={savingIngredient}
                          onClick={() => {
                            triggerHaptic('selection');
                            setIngredientEditError(null);
                            setEditingIngredient((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    quantityValue: applyUnitToQuantityDraft(
                                      prev.quantityValue,
                                      unitChip
                                    ),
                                  }
                                : prev
                            );
                          }}
                          className={`min-h-[30px] px-2.5 py-0.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                            isActive
                              ? 'bg-amber-600 text-white border-amber-600 dark:bg-amber-500 dark:text-stone-950 dark:border-amber-500'
                              : 'bg-stone-50 dark:bg-slate-950/60 text-slate-600 dark:text-stone-300 border-stone-200 dark:border-white/[0.1] hover:border-amber-400/70'
                          }`}
                        >
                          {unitChip}
                        </button>
                      );
                    })}
                    {editingIngredient.quantityValue.trim() && (
                      <button
                        type="button"
                        disabled={savingIngredient}
                        onClick={() => {
                          triggerHaptic('light');
                          setEditingIngredient((prev) =>
                            prev ? { ...prev, quantityValue: '' } : prev
                          );
                        }}
                        className="min-h-[30px] px-2 py-0.5 rounded-lg text-[11px] font-medium text-slate-400 hover:text-slate-700 dark:text-stone-400 dark:hover:text-stone-200"
                      >
                        Senza quantità
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {(() => {
                const sourceIngredients =
                  editingIngredient.mode === 'draft'
                    ? parsedIngredientsPreview
                    : editingIngredientRecipe?.ingredients || [];
                const existingGroups = listRecipeIngredientGroups(sourceIngredients);
                const allGroups =
                  editingIngredient.groupName &&
                  !existingGroups.some(
                    (g) => g.toLowerCase() === editingIngredient.groupName!.toLowerCase()
                  )
                    ? [...existingGroups, editingIngredient.groupName]
                    : existingGroups;

                return (
                  <div className="space-y-1.5 pt-2 border-t border-stone-100 dark:border-white/[0.06]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-slate-500 dark:text-stone-400 inline-flex items-center gap-1">
                        <Layers className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                        <span>Gruppo ingrediente</span>
                      </span>
                      <button
                        type="button"
                        disabled={savingIngredient}
                        onClick={() => setCreatingEditGroup((prev) => !prev)}
                        className="text-[11px] font-semibold text-amber-700 dark:text-amber-300"
                      >
                        + Nuovo gruppo
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={savingIngredient}
                        onClick={() =>
                          setEditingIngredient((prev) =>
                            prev ? { ...prev, groupName: null } : prev
                          )
                        }
                        className={`min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-semibold border transition-colors ${
                          editingIngredient.groupName === null
                            ? 'bg-slate-900 text-white border-slate-900 dark:bg-stone-100 dark:text-stone-950 dark:border-stone-100'
                            : 'bg-stone-50 dark:bg-slate-950/60 text-slate-700 dark:text-stone-300 border-stone-200 dark:border-white/[0.1]'
                        }`}
                      >
                        Resto della ricetta
                      </button>
                      {allGroups.map((grp) => {
                        const active =
                          editingIngredient.groupName?.toLowerCase() === grp.toLowerCase();
                        return (
                          <button
                            key={`edit-ing-grp-${grp}`}
                            type="button"
                            disabled={savingIngredient}
                            onClick={() =>
                              setEditingIngredient((prev) =>
                                prev ? { ...prev, groupName: grp } : prev
                              )
                            }
                            className={`min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-semibold border transition-colors ${
                              active
                                ? 'bg-amber-600 text-white border-amber-600 dark:bg-amber-500 dark:text-stone-950 dark:border-amber-500'
                                : 'bg-amber-50/80 dark:bg-amber-500/10 text-amber-800 dark:text-amber-200 border-amber-200/80 dark:border-amber-500/30'
                            }`}
                          >
                            {grp}
                          </button>
                        );
                      })}
                    </div>

                    {creatingEditGroup && (
                      <div className="flex items-center gap-1.5 pt-1">
                        <input
                          type="text"
                          maxLength={50}
                          value={newEditGroupDraft}
                          onChange={(e) => setNewEditGroupDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              const clean = capitalizeRecipeTitle(
                                newEditGroupDraft.replace(/[\[\]]/g, '').trim()
                              ).slice(0, 50);
                              if (!clean) return;
                              setEditingIngredient((prev) =>
                                prev ? { ...prev, groupName: clean } : prev
                              );
                              setNewEditGroupDraft('');
                              setCreatingEditGroup(false);
                            }
                          }}
                          placeholder="Es. Besciamella"
                          className="flex-1 min-w-0 min-h-[38px] px-2.5 py-1 text-xs rounded-xl border border-stone-200 dark:border-white/[0.12] bg-white dark:bg-slate-950/70 text-slate-900 dark:text-stone-100"
                        />
                        <button
                          type="button"
                          disabled={!newEditGroupDraft.trim()}
                          onClick={() => {
                            const clean = capitalizeRecipeTitle(
                              newEditGroupDraft.replace(/[\[\]]/g, '').trim()
                            ).slice(0, 50);
                            if (!clean) return;
                            setEditingIngredient((prev) =>
                              prev ? { ...prev, groupName: clean } : prev
                            );
                            setNewEditGroupDraft('');
                            setCreatingEditGroup(false);
                          }}
                          className="min-h-[38px] px-3 rounded-xl bg-amber-600 text-white dark:bg-amber-500 dark:text-stone-950 text-xs font-semibold shrink-0 disabled:opacity-45"
                        >
                          Applica
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>

            <div className="px-4 sm:px-5 py-3.5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-3.5 border-t border-stone-200 dark:border-white/[0.08] bg-stone-50/80 dark:bg-slate-950/60 flex items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                disabled={savingIngredient}
                onClick={() => void handleRemoveEditedIngredient()}
                className="min-h-[42px] sm:min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/15 disabled:opacity-50 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Elimina</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={savingIngredient}
                  onClick={() => {
                    setEditingIngredient(null);
                    setIngredientEditError(null);
                  }}
                  className="min-h-[42px] sm:min-h-[34px] px-3.5 py-1.5 text-xs font-medium rounded-xl border border-stone-300 dark:border-white/[0.12] text-slate-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/[0.08] disabled:opacity-50"
                >
                  Annulla
                </button>
                <button
                  type="submit"
                  disabled={savingIngredient}
                  className="min-h-[42px] sm:min-h-[34px] inline-flex items-center justify-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-xl bg-brand-600 hover:bg-brand-700 text-white dark:bg-brand-400 dark:hover:bg-brand-300 dark:text-slate-950 disabled:opacity-60"
                >
                  {savingIngredient && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{savingIngredient ? 'Salvataggio...' : 'Salva'}</span>
                </button>
              </div>
            </div>
          </SwipeableSheet>
        )}
    </div>
  );
}
