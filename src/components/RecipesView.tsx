import React, { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  BookOpen,
  Camera,
  Check,
  ChefHat,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  Flame,
  Layers,
  Link2,
  Loader2,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  Scale,
  Search,
  ShoppingBasket,
  Star,
  Tag,
  Trash2,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { RecipeAuthor, RecipeCategory, RecipeRecord } from '../types/home';
import { auth } from '../firebase';
import { isStaticHostingOrigin, resolveApiUrl } from '../utils/apiBase';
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
import {
  getAppSettings,
  subscribeAppSettings,
  updateAppSettings,
} from '../utils/appSettings';
import { AccessUnlockBanner } from './AccessUnlockBanner';
import { GroceryProductArt } from './GroceryProductArt';
import { RecipeDishCoverArt } from './RecipeDishCoverArt';
import { RecipesMobileView, RecipeSortField } from './RecipesMobileView';
import { SplitSortControl, SplitSortDirection, SplitSortOption } from './SplitSortControl';
import { SwipeableSheet } from './SwipeableSheet';

interface WebRecipeImageResult {
  id: string;
  title: string;
  imageUrl: string;
  thumbnailUrl: string;
  sourceUrl: string;
  sourceDomain: string;
  width?: number;
  height?: number;
}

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

const INGREDIENT_GROUP_PRESETS = [
  'Besciamella',
  'Ragù',
  'Crema',
  'Ripieno',
  'Impasto',
  'Salsa',
] as const;

function stepIngredientQuantityDraft(
  currentQtyDraft: string,
  delta: 1 | -1,
  ingredientTitle: string
): string {
  const resolution = resolveSmartIngredientQuantity(currentQtyDraft, ingredientTitle);
  const trimmed = currentQtyDraft.replace(/\s+/g, ' ').trim();

  if (!trimmed) {
    if (delta < 0) return '';
    const leadUnit = resolution.suggestedUnits[0] || 'g';
    if (leadUnit === 'pz') return '×1';
    if (leadUnit === 'g' || leadUnit === 'ml') return `100 ${leadUnit}`;
    if (leadUnit === 'L') return '1 L';
    if (leadUnit === 'cucchiai') return '1 cucchiaio';
    if (leadUnit === 'cucchiaini') return '1 cucchiaino';
    return '1';
  }

  if (/^(?:q\.?\s*b\.?|quanto\s+basta|a\s+piacere)\.?$/i.test(trimmed)) {
    if (delta < 0) return '';
    const leadUnit = resolution.suggestedUnits.find((u) => u !== 'q.b.') || 'g';
    if (leadUnit === 'pz') return '×1';
    if (leadUnit === 'g' || leadUnit === 'ml') return `100 ${leadUnit}`;
    if (leadUnit === 'L') return '1 L';
    if (leadUnit === 'cucchiai') return '1 cucchiaio';
    if (leadUnit === 'cucchiaini') return '1 cucchiaino';
    return '1';
  }

  const baseText = resolution.inferred && resolution.quantity ? resolution.quantity : trimmed;
  const approx = /^~/.test(baseText) ? '~' : '';
  const withoutApprox = baseText.replace(/^~\s*/, '');

  const countMatch = withoutApprox.match(/^[×x]\s*(\d+(?:[.,]\d+)?)$/i);
  if (countMatch) {
    const cur = Number(countMatch[1].replace(',', '.'));
    if (!Number.isFinite(cur)) return currentQtyDraft;
    const next = Math.round((cur + delta) * 100) / 100;
    return next <= 0 ? '' : `${approx}×${next}`;
  }

  const unitMatch = withoutApprox.match(/^(\d+(?:[.,]\d+)?)\s*(.*)$/);
  if (!unitMatch) return currentQtyDraft;
  const cur = Number(unitMatch[1].replace(',', '.'));
  const rawUnit = unitMatch[2].trim();
  if (!Number.isFinite(cur)) return currentQtyDraft;

  const lowerUnit = rawUnit.toLowerCase();
  let step = 1;
  if (lowerUnit === 'g' || lowerUnit === 'gr' || lowerUnit === 'ml') {
    step = cur > 100 || (cur === 100 && delta > 0) ? 50 : cur > 20 || (cur === 20 && delta > 0) ? 10 : 5;
  } else if (lowerUnit === 'kg' || lowerUnit === 'l' || lowerUnit === 'lt' || lowerUnit === 'litro' || lowerUnit === 'litri') {
    step = cur > 1 || (cur === 1 && delta > 0) ? 0.5 : 0.25;
  }

  const next = Math.round((cur + delta * step) * 100) / 100;
  if (next <= 0) return '';

  let nextUnit = rawUnit;
  if (/^cucchiai[o]?$/i.test(rawUnit)) {
    nextUnit = next === 1 ? 'cucchiaio' : 'cucchiai';
  } else if (/^cucchiain[oi]$/i.test(rawUnit)) {
    nextUnit = next === 1 ? 'cucchiaino' : 'cucchiaini';
  }

  return `${approx}${next}${nextUnit ? ` ${nextUnit}` : ''}`;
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
  const [sortField, setSortField] = useState<RecipeSortField>(
    () => getAppSettings().recipesSortKey
  );
  const [sortDirection, setSortDirection] = useState<SplitSortDirection>(
    () => getAppSettings().recipesSortDir
  );
  const [groupByCategory, setGroupByCategory] = useState<boolean>(
    () => getAppSettings().recipesGroupByCategory
  );
  const sortFieldRef = useRef(sortField);
  sortFieldRef.current = sortField;
  const sortDirectionRef = useRef(sortDirection);
  sortDirectionRef.current = sortDirection;
  const groupByCategoryRef = useRef(groupByCategory);
  groupByCategoryRef.current = groupByCategory;

  useEffect(() => {
    return subscribeAppSettings((nextSettings) => {
      if (nextSettings.recipesSortKey !== sortFieldRef.current) {
        setSortField(nextSettings.recipesSortKey);
      }
      if (nextSettings.recipesSortDir !== sortDirectionRef.current) {
        setSortDirection(nextSettings.recipesSortDir);
      }
      if (nextSettings.recipesGroupByCategory !== groupByCategoryRef.current) {
        setGroupByCategory(nextSettings.recipesGroupByCategory);
      }
    });
  }, []);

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
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [titleFocused, setTitleFocused] = useState(false);
  const [titleHighlightIdx, setTitleHighlightIdx] = useState(-1);
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const [category, setCategory] = useState<RecipeCategory>('Primi');
  const [categoryManuallySet, setCategoryManuallySet] = useState(false);
  const [author, setAuthor] = useState<RecipeAuthor>(() => resolveDefaultRecipeAuthor(userEmail));
  const [servings, setServings] = useState('');
  const [prepMinutes, setPrepMinutes] = useState('');
  const [cookMinutes, setCookMinutes] = useState('');
  const [ingredientsText, setIngredientsText] = useState('');
  const [ingredientDraft, setIngredientDraft] = useState('');
  const [ingredientsBulkMode, setIngredientsBulkMode] = useState(false);
  const [activeIngredientGroup, setActiveIngredientGroup] = useState<string | null>(null);
  const [creatingGroupOpen, setCreatingGroupOpen] = useState(false);
  const [newGroupDraft, setNewGroupDraft] = useState('');
  const [preparationText, setPreparationText] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [notes, setNotes] = useState('');
  const notesInputRef = useRef<HTMLTextAreaElement | null>(null);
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

  // Web / Google Images search modal state
  const [imageSearchTarget, setImageSearchTarget] = useState<
    { mode: 'recipe'; recipe: RecipeRecord } | { mode: 'form'; initialQuery: string } | null
  >(null);
  const [imageSearchQuery, setImageSearchQuery] = useState('');
  const [imageSearchResults, setImageSearchResults] = useState<WebRecipeImageResult[]>([]);
  const [imageSearchGoogleUrl, setImageSearchGoogleUrl] = useState<string | null>(null);
  const [imageSearchLoading, setImageSearchLoading] = useState(false);
  const [imageSearchError, setImageSearchError] = useState<string | null>(null);
  const [importingImageId, setImportingImageId] = useState<string | null>(null);
  const [brokenImageIds, setBrokenImageIds] = useState<Record<string, boolean>>({});
  const [usedFallbackThumbIds, setUsedFallbackThumbIds] = useState<Record<string, boolean>>({});
  const imageSearchInputRef = useRef<HTMLInputElement | null>(null);
  const imageSearchRequestSeqRef = useRef(0);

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
  const ingredientDraftInputRef = useRef<HTMLInputElement | null>(null);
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
      if (sortField === 'time') {
        const ta = getRecipeTotalMinutes(a) ?? (dir === 1 ? 99999 : -1);
        const tb = getRecipeTotalMinutes(b) ?? (dir === 1 ? 99999 : -1);
        if (ta !== tb) return (ta - tb) * dir;
        return a.title.localeCompare(b.title, 'it', { sensitivity: 'base' });
      }
      return a.title.localeCompare(b.title, 'it', { sensitivity: 'base' }) * dir;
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

  function handleToggleGroupByCategory() {
    if (filterCat !== 'all') {
      setFilterCat('all');
      setGroupByCategory(true);
      updateAppSettings({ recipesGroupByCategory: true });
      return;
    }
    const next = !groupByCategoryRef.current;
    setGroupByCategory(next);
    updateAppSettings({ recipesGroupByCategory: next });
  }

  const isGroupedActive = groupByCategory && filterCat === 'all';

  const groupedDesktopRecipes = useMemo(() => {
    if (!isGroupedActive) return [];
    const byCat = new Map<RecipeCategory, RecipeRecord[]>();
    for (const cat of RECIPE_CATEGORIES) {
      byCat.set(cat, []);
    }
    for (const r of filteredRecipes) {
      const bucket = byCat.get(r.category);
      if (bucket) {
        bucket.push(r);
      } else {
        byCat.get('Primi')?.push(r);
      }
    }
    return RECIPE_CATEGORIES.map((cat) => ({
      category: cat,
      items: byCat.get(cat) || [],
    })).filter((g) => g.items.length > 0);
  }, [isGroupedActive, filteredRecipes]);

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

  useEffect(() => {
    if (!showForm) return;
    const el = notesInputRef.current;
    if (!el) return;
    el.style.height = '0px';
    el.style.height = `${Math.max(28, el.scrollHeight)}px`;
  }, [notes, showForm]);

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
    setIngredientsBulkMode(false);

    if (recipe) {
      setEditingRecipe(recipe);
      setTitle(recipe.title);
      setIsEditingTitle(false);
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
      setIsEditingTitle(true);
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
      if (editingRecipe?.id === target.id) {
        setShowForm(false);
        resetForm();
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

  async function postRecipeImageEndpoint(
    apiPath: '/api/recipes/search-images' | '/api/recipes/import-image',
    payload: Record<string, unknown>,
    idToken: string
  ): Promise<{ resp: Response; json: Record<string, unknown> | null }> {
    const cleanPath = apiPath.startsWith('/') ? apiPath : `/${apiPath}`;
    const resolved = resolveApiUrl(cleanPath);
    const candidates: string[] = [];
    if (!isStaticHostingOrigin()) {
      candidates.push(cleanPath);
    }
    if (resolved && !candidates.includes(resolved)) {
      candidates.push(resolved);
    }
    if (candidates.length === 0) {
      throw new Error('backend_unavailable');
    }

    let lastErr: unknown = null;
    for (let i = 0; i < candidates.length; i++) {
      const targetUrl = candidates[i];
      const isSameOrigin = targetUrl.startsWith('/');
      try {
        const resp = await fetch(targetUrl, {
          method: 'POST',
          credentials: isSameOrigin ? 'same-origin' : 'omit',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify(payload),
        });
        const contentType = (resp.headers.get('content-type') || '').toLowerCase();
        const canRetryNext =
          i < candidates.length - 1 &&
          (resp.status === 404 ||
            resp.status === 405 ||
            resp.status >= 502 ||
            (!contentType.includes('application/json') && resp.ok));
        if (canRetryNext) {
          continue;
        }
        const json = contentType.includes('application/json')
          ? ((await resp.json().catch(() => null)) as Record<string, unknown> | null)
          : null;
        return { resp, json };
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr instanceof Error ? lastErr : new Error('network_error');
  }

  async function runWebImageSearch(rawQuery: string) {
    const clean = rawQuery.replace(/\s+/g, ' ').trim().slice(0, 140);
    const reqSeq = ++imageSearchRequestSeqRef.current;
    const directUrl = clean
      ? `https://www.google.com/search?q=${encodeURIComponent(clean)}&udm=2&hl=it`
      : 'https://www.google.com/imghp?hl=it';
    setImageSearchGoogleUrl(directUrl);

    if (!clean) {
      setImageSearchResults([]);
      setImageSearchError(null);
      setImageSearchLoading(false);
      return;
    }

    if (isStaticHostingOrigin() && !resolveApiUrl('/api/recipes/search-images')) {
      setImageSearchLoading(false);
      setImageSearchError(
        'La ricerca immagini web richiede il server backend attivo. Puoi aprire Google Immagini qui sotto o caricare una foto dal dispositivo.'
      );
      return;
    }

    const idToken = await auth.currentUser?.getIdToken().catch(() => null);
    if (!idToken) {
      setImageSearchLoading(false);
      setImageSearchError('Accedi con il tuo account per cercare immagini dal web.');
      return;
    }

    setImageSearchLoading(true);
    setImageSearchError(null);
    setBrokenImageIds({});
    setUsedFallbackThumbIds({});
    try {
      const { resp, json } = await postRecipeImageEndpoint(
        '/api/recipes/search-images',
        { query: clean },
        idToken
      );

      if (reqSeq !== imageSearchRequestSeqRef.current) return;

      if (typeof json?.googleDirectUrl === 'string' && json.googleDirectUrl) {
        setImageSearchGoogleUrl(json.googleDirectUrl);
      }

      if (!resp.ok || !json?.ok) {
        setImageSearchResults([]);
        const serverMsg = typeof json?.message === 'string' ? json.message : '';
        setImageSearchError(
          serverMsg || 'Impossibile completare la ricerca immagini in questo momento.'
        );
        return;
      }

      const items = Array.isArray(json.results) ? (json.results as WebRecipeImageResult[]) : [];
      setImageSearchResults(items);
      if (items.length === 0) {
        setImageSearchError('Nessuna immagine trovata per questa ricerca. Prova un termine diverso.');
      }
    } catch (err) {
      if (reqSeq !== imageSearchRequestSeqRef.current) return;
      setImageSearchResults([]);
      const code = err instanceof Error ? err.message : '';
      setImageSearchError(
        code === 'backend_unavailable'
          ? 'La ricerca immagini web richiede il server backend attivo. Puoi aprire Google Immagini qui sotto o caricare una foto dal dispositivo.'
          : 'Errore di connessione durante la ricerca immagini. Verifica la connessione o usa Apri Google Immagini qui sotto.'
      );
    } finally {
      if (reqSeq === imageSearchRequestSeqRef.current) {
        setImageSearchLoading(false);
      }
    }
  }

  function openRecipeImageSearch(
    target: { mode: 'recipe'; recipe: RecipeRecord } | { mode: 'form'; initialQuery: string }
  ) {
    if (readOnly) return;
    triggerHaptic('selection');
    const initial =
      target.mode === 'recipe' ? target.recipe.title.trim() : target.initialQuery.trim();
    setImageSearchTarget(target);
    setImageSearchQuery(initial);
    setImageSearchResults([]);
    setImageSearchError(null);
    setImportingImageId(null);
    setBrokenImageIds({});
    setUsedFallbackThumbIds({});
    if (initial) {
      void runWebImageSearch(initial);
    } else {
      setImageSearchGoogleUrl('https://www.google.com/imghp?hl=it');
      setImageSearchLoading(false);
      window.setTimeout(() => imageSearchInputRef.current?.focus(), 80);
    }
  }

  async function handleSelectWebImage(item: WebRecipeImageResult) {
    if (!imageSearchTarget || importingImageId) return;
    if (isStaticHostingOrigin() && !resolveApiUrl('/api/recipes/import-image')) {
      setImageSearchError('Backend non disponibile per importare l’immagine.');
      return;
    }
    const idToken = await auth.currentUser?.getIdToken().catch(() => null);
    if (!idToken) {
      setImageSearchError('Sessione scaduta: accedi di nuovo per salvare l’immagine.');
      return;
    }

    setImportingImageId(item.id);
    setImageSearchError(null);
    try {
      const { resp, json } = await postRecipeImageEndpoint(
        '/api/recipes/import-image',
        {
          imageUrl: item.imageUrl,
          thumbnailUrl: item.thumbnailUrl,
        },
        idToken
      );

      const dataBase64 = typeof json?.dataBase64 === 'string' ? json.dataBase64 : '';
      const mimeType = typeof json?.mimeType === 'string' ? json.mimeType : '';
      const serverMsg = typeof json?.message === 'string' ? json.message : '';

      if (!resp.ok || !json?.ok || !dataBase64 || !mimeType) {
        setImageSearchError(
          serverMsg || 'Impossibile scaricare questa immagine. Scegline un’altra.'
        );
        return;
      }

      const bin = atob(dataBase64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) {
        bytes[i] = bin.charCodeAt(i);
      }
      const ext =
        mimeType === 'image/png'
          ? 'png'
          : mimeType === 'image/webp'
            ? 'webp'
            : mimeType === 'image/gif'
              ? 'gif'
              : 'jpg';
      const baseSlug = (imageSearchQuery || 'ricetta')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 40);
      const file = new File([bytes], `${baseSlug || 'ricetta'}.${ext}`, {
        type: mimeType,
      });

      const currentTarget = imageSearchTarget;
      if (currentTarget.mode === 'recipe') {
        await handleQuickChangeRecipePhoto(currentTarget.recipe, file);
        setImageSearchTarget(null);
      } else {
        if (pendingPhotoPreviewUrl) {
          URL.revokeObjectURL(pendingPhotoPreviewUrl);
        }
        const preview = URL.createObjectURL(file);
        setPendingPhotoFile(file);
        setPendingPhotoPreviewUrl(preview);
        setRemoveExistingPhoto(false);
        setFormError(null);
        triggerHaptic('success');
        setImageSearchTarget(null);
      }
    } catch {
      setImageSearchError('Errore durante l’importazione dell’immagine. Riprova.');
    } finally {
      setImportingImageId(null);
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
          updateAppSettings({ recipesSortKey: key, recipesSortDir: defaultDir });
        }}
        onToggleSortDirection={() => {
          const nextDir = sortDirectionRef.current === 'asc' ? 'desc' : 'asc';
          setSortDirection(nextDir);
          updateAppSettings({ recipesSortDir: nextDir });
        }}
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
        onOpenImageSearch={(recipe) => openRecipeImageSearch({ mode: 'recipe', recipe })}
        isImageSearchOpen={Boolean(imageSearchTarget)}
        groupByCategory={groupByCategory}
        onToggleGroupByCategory={handleToggleGroupByCategory}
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

            <button
              type="button"
              onClick={handleToggleGroupByCategory}
              aria-pressed={isGroupedActive}
              className={`min-h-[36px] sm:min-h-[30px] inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-xl border transition-colors whitespace-nowrap ${
                isGroupedActive
                  ? 'border-amber-400/70 bg-amber-50 text-amber-800 dark:border-amber-400/50 dark:bg-amber-500/15 dark:text-amber-200'
                  : 'border-stone-200 dark:border-white/[0.1] bg-white/80 dark:bg-white/[0.04] text-slate-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/[0.08]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Raggruppa</span>
            </button>

            <SplitSortControl
              size="sm"
              options={RECIPE_SORT_OPTIONS}
              value={sortField}
              direction={sortDirection}
              onChangeKey={(key, defaultDir) => {
                setSortField(key);
                setSortDirection(defaultDir);
                updateAppSettings({ recipesSortKey: key, recipesSortDir: defaultDir });
              }}
              onToggleDirection={() => {
                const nextDir = sortDirectionRef.current === 'asc' ? 'desc' : 'asc';
                setSortDirection(nextDir);
                updateAppSettings({ recipesSortDir: nextDir });
              }}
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
      ) : (() => {
        const renderDesktopRecipeCard = (recipe: RecipeRecord) => {
          const coverUrl = recipe.photoFileKey ? photoUrls[recipe.photoFileKey] : undefined;
          const totalMin = getRecipeTotalMinutes(recipe);
          const metaLine = [
            isGroupedActive ? '' : recipe.category,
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

              {/* Photo Cover / Initials Fallback */}
              <div className="relative aspect-square bg-stone-100 dark:bg-white/[0.04] overflow-hidden shrink-0">
                {coverUrl ? (
                  <img
                    src={coverUrl}
                    alt={recipe.title}
                    className="w-full h-full object-cover"
                  />
                ) : recipe.photoFileKey && !missingPhotoKeys[recipe.photoFileKey] ? (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-stone-400 dark:text-stone-500">
                    <Loader2 className="w-6 h-6 opacity-60 animate-spin" />
                    <span className="text-[11px] font-medium">Caricamento foto...</span>
                  </div>
                ) : (
                  <RecipeDishCoverArt
                    title={recipe.title}
                    category={recipe.category}
                    size="lg"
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
                  {metaLine && (
                    <p className="text-[11px] font-medium text-slate-500 dark:text-stone-400 truncate tabular-nums">
                      {metaLine}
                    </p>
                  )}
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
        };

        if (isGroupedActive) {
          return (
            <div className="space-y-6">
              {groupedDesktopRecipes.map((group) => (
                <section key={`d-grp-${group.category}`} className="space-y-3">
                  <div className="flex items-center gap-3 px-0.5">
                    <h2 className="text-sm font-bold tracking-tight text-slate-900 dark:text-stone-100 whitespace-nowrap">
                      {group.category}
                    </h2>
                    <span className="h-px flex-1 bg-stone-200/90 dark:bg-white/[0.08]" aria-hidden="true" />
                    <span className="text-xs font-semibold text-slate-400 dark:text-stone-500 tabular-nums shrink-0">
                      {group.items.length}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {group.items.map(renderDesktopRecipeCard)}
                  </div>
                </section>
              ))}
            </div>
          );
        }

        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {filteredRecipes.map(renderDesktopRecipeCard)}
          </div>
        );
      })()}
      </div>

      {/* Recipe Reader / Kitchen Mode Modal (Desktop) */}
      {selectedRecipe && (
        <SwipeableSheet
          portal
          mobileBreakpoint="sm"
          disabled={Boolean(editingIngredient) || Boolean(imageSearchTarget)}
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
                  {!readOnly && (
                    <button
                      type="button"
                      disabled={isChangingThisPhoto}
                      onClick={() =>
                        openRecipeImageSearch({ mode: 'recipe', recipe: selectedRecipe })
                      }
                      className="min-h-[34px] px-3 py-1.5 rounded-xl border border-stone-200 dark:border-white/[0.12] bg-stone-50/90 dark:bg-white/[0.04] hover:bg-amber-50 dark:hover:bg-amber-500/15 hover:border-amber-300 dark:hover:border-amber-500/40 text-xs font-semibold text-slate-700 dark:text-stone-200 inline-flex items-center justify-center gap-1.5 disabled:opacity-60 active:scale-[0.98] transition-all"
                    >
                      <Search className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                      <span>Cerca su Google Immagini</span>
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
            {(() => {
              const totalMin = getRecipeTotalMinutes(selectedRecipe);
              const metricCells: Array<{
                key: string;
                label: string;
                value: string;
                icon: 'users' | 'prep' | 'cook' | 'total';
              }> = [];
              if (selectedRecipe.servings) {
                metricCells.push({
                  key: 'servings',
                  label: 'Porzioni',
                  value: selectedRecipe.servings,
                  icon: 'users',
                });
              }
              if (selectedRecipe.prepMinutes) {
                metricCells.push({
                  key: 'prep',
                  label: 'Preparazione',
                  value: formatMinutesLabel(selectedRecipe.prepMinutes),
                  icon: 'prep',
                });
              }
              if (selectedRecipe.cookMinutes) {
                metricCells.push({
                  key: 'cook',
                  label: 'Cottura',
                  value: formatMinutesLabel(selectedRecipe.cookMinutes),
                  icon: 'cook',
                });
              }
              if (!selectedRecipe.prepMinutes && !selectedRecipe.cookMinutes && totalMin) {
                metricCells.push({
                  key: 'total',
                  label: 'Tempo',
                  value: formatMinutesLabel(totalMin),
                  icon: 'total',
                });
              }

              if (metricCells.length === 0 && !selectedRecipe.linkUrl) {
                return null;
              }

              const metricColsClass =
                metricCells.length === 1
                  ? 'grid-cols-1'
                  : metricCells.length === 2
                    ? 'grid-cols-2'
                    : 'grid-cols-3';

              return (
                <div className="rounded-2xl border border-stone-200/85 dark:border-white/[0.08] bg-stone-50/75 dark:bg-white/[0.03] divide-y divide-stone-200/80 dark:divide-white/[0.07] overflow-hidden">
                  {metricCells.length > 0 && (
                    <div
                      className={`grid ${metricColsClass} divide-x divide-stone-200/80 dark:divide-white/[0.07]`}
                    >
                      {metricCells.map((cell) => (
                        <div
                          key={cell.key}
                          className="px-3 py-2.5 flex flex-col items-center justify-center text-center gap-0.5 min-w-0"
                        >
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-stone-400 whitespace-nowrap">
                            {cell.icon === 'users' && (
                              <Users className="w-3.5 h-3.5 text-slate-400 dark:text-stone-400 shrink-0" />
                            )}
                            {cell.icon === 'prep' && (
                              <Clock className="w-3.5 h-3.5 text-slate-400 dark:text-stone-400 shrink-0" />
                            )}
                            {cell.icon === 'cook' && (
                              <Flame className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400 shrink-0" />
                            )}
                            {cell.icon === 'total' && (
                              <Clock className="w-3.5 h-3.5 text-slate-400 dark:text-stone-400 shrink-0" />
                            )}
                            <span>{cell.label}</span>
                          </span>
                          <span className="text-xs font-bold text-slate-900 dark:text-stone-100 tabular-nums truncate max-w-full">
                            {cell.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {selectedRecipe.linkUrl && (
                    <a
                      href={selectedRecipe.linkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[42px] px-3.5 py-2 flex items-center justify-between gap-2 text-xs font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-50/70 dark:hover:bg-sky-500/[0.08] transition-colors"
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <Link2 className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">
                          Apri ricetta · {formatRecipeLinkHost(selectedRecipe.linkUrl)}
                        </span>
                      </span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-75" />
                    </a>
                  )}
                </div>
              );
            })()}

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

      {/* Create / Edit Recipe Modal (Spesa Smartphone Aesthetic) */}
      {showForm && (
        <SwipeableSheet
          portal
          asForm
          onSubmit={handleSubmitRecipe}
          disabled={saving || Boolean(editingIngredient) || Boolean(imageSearchTarget)}
          mobileBreakpoint="sm"
          topZonePx={104}
          onDismiss={() => {
            if (!saving) {
              setShowForm(false);
              resetForm();
            }
          }}
          backdropClassName="fixed inset-0 z-[92] bg-slate-900/30 dark:bg-stone-950/45 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
          sheetClassName="w-full sm:max-w-2xl max-h-[min(92dvh,100%)] flex flex-col bg-white/95 dark:bg-spesa-card/95 backdrop-blur-xl border-x border-t border-b-0 sm:border border-slate-200 dark:border-spesa-border-strong rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden animate-sheet-slide-up"
          ariaLabel={editingRecipe ? 'Modifica ricetta' : 'Nuova ricetta'}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handlePickPhoto}
            className="hidden"
          />

          {/* Hero Sheet Header (Spesa Smartphone Style) */}
          <div data-sheet-drag-handle="true" className="relative select-none shrink-0">
            <div className="w-10 h-1 bg-slate-300 dark:bg-spesa-control rounded-full mx-auto sm:hidden pointer-events-none mt-2" />

            <button
              type="button"
              disabled={saving}
              aria-label="Chiudi modulo"
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
              className="absolute top-3.5 right-2.5 sm:top-3 sm:right-3 z-10 min-w-[40px] min-h-[40px] sm:min-w-[34px] sm:min-h-[34px] inline-flex items-center justify-center text-slate-400 dark:text-stone-400 hover:text-slate-800 dark:hover:text-stone-100 hover:bg-slate-100 dark:hover:bg-white/[0.06] rounded-xl transition-colors"
            >
              <X className="w-5 h-5 sm:w-4 sm:h-4" />
            </button>

            <div className="pl-4 pr-[54px] pt-2 pb-2.5 sm:px-5 sm:pt-4 sm:pb-3 flex flex-row items-center gap-3.5 sm:flex-col sm:gap-2.5">
              {/* Hero Dish Art / Photo Thumbnail */}
              <div className="relative w-14 h-14 sm:w-[76px] sm:h-[76px] shrink-0">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label={activeFormPhotoPreview ? 'Cambia foto piatto' : 'Carica foto piatto'}
                  title="Tocca per scegliere la foto del piatto"
                  className="group relative w-full h-full rounded-2xl border border-slate-200/90 dark:border-spesa-border-strong bg-white dark:bg-spesa-card shadow-[0_2px_10px_rgba(15,23,42,0.06)] dark:shadow-[0_2px_12px_rgba(0,0,0,0.35)] flex items-center justify-center overflow-hidden active:scale-[0.97] transition-transform cursor-pointer focus:outline-none"
                >
                  {activeFormPhotoPreview ? (
                    <img
                      src={activeFormPhotoPreview}
                      alt="Anteprima ricetta"
                      draggable={false}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <RecipeDishCoverArt
                      title={title.trim() || editingRecipe?.title || ''}
                      category={category}
                      size="sm"
                    />
                  )}
                </button>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-1 -right-1 w-6 h-6 sm:w-7 sm:h-7 rounded-full border border-slate-200/90 dark:border-spesa-border-strong bg-white/95 dark:bg-spesa-card shadow-xs flex items-center justify-center text-slate-600 dark:text-stone-200"
                >
                  <Camera className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                </span>
              </div>

              {/* Hero Tap-to-Edit Title + Quiet Subtitle */}
              <div className="flex-1 min-w-0 sm:w-full sm:max-w-md relative select-text">
                {(() => {
                  const displayTitle = capitalizeRecipeTitle(title.trim());
                  const showHeroButton = !isEditingTitle && Boolean(displayTitle);
                  const quickTotalMin =
                    (Number(prepMinutes) || 0) + (Number(cookMinutes) || 0);
                  const subtitleParts = [
                    category,
                    servings.trim(),
                    quickTotalMin > 0 ? formatMinutesLabel(quickTotalMin) : '',
                  ].filter(Boolean);

                  return (
                    <>
                      {showHeroButton ? (
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('selection');
                            flushSync(() => {
                              setIsEditingTitle(true);
                            });
                            const input = titleInputRef.current;
                            if (input) {
                              input.focus({ preventScroll: true });
                              try {
                                const len = input.value.length;
                                input.setSelectionRange(len, len);
                              } catch {
                                // ignore
                              }
                            }
                          }}
                          aria-label={`Modifica nome ricetta: ${displayTitle}`}
                          title="Tocca per modificare il nome"
                          className="w-full min-h-[38px] px-2 sm:px-3 py-0.5 font-bold tracking-tight text-slate-900 dark:text-stone-50 rounded-xl bg-transparent hover:bg-slate-100/60 dark:hover:bg-white/[0.04] transition-colors cursor-text flex items-center text-left sm:justify-center sm:text-center text-[17px] sm:text-xl min-w-0 focus:outline-none"
                        >
                          <span className="truncate">{displayTitle}</span>
                        </button>
                      ) : (
                        <input
                          ref={titleInputRef}
                          type="text"
                          required
                          autoComplete="off"
                          maxLength={140}
                          value={title}
                          onFocus={() => {
                            setIsEditingTitle(true);
                            setTitleFocused(true);
                          }}
                          onBlur={() => {
                            window.setTimeout(() => {
                              setTitleFocused(false);
                              if (title.trim()) {
                                setIsEditingTitle(false);
                              }
                            }, 130);
                          }}
                          onChange={(e) => {
                            setTitle(e.target.value);
                            setRemoveExistingPhoto(false);
                            setTitleFocused(true);
                          }}
                          onKeyDown={(e) => {
                            if (titleSuggestions.length > 0) {
                              if (e.key === 'ArrowDown') {
                                e.preventDefault();
                                setTitleHighlightIdx((prev) =>
                                  prev < titleSuggestions.length - 1 ? prev + 1 : 0
                                );
                                return;
                              }
                              if (e.key === 'ArrowUp') {
                                e.preventDefault();
                                setTitleHighlightIdx((prev) =>
                                  prev > 0 ? prev - 1 : titleSuggestions.length - 1
                                );
                                return;
                              }
                              if (e.key === 'Enter' && titleHighlightIdx >= 0) {
                                const picked = titleSuggestions[titleHighlightIdx];
                                if (picked) {
                                  e.preventDefault();
                                  handleSelectTitleSuggestion(picked);
                                  setIsEditingTitle(false);
                                  return;
                                }
                              }
                              if (e.key === 'Escape') {
                                setTitleFocused(false);
                                setTitleHighlightIdx(-1);
                                return;
                              }
                            }
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              e.currentTarget.blur();
                            }
                          }}
                          placeholder={editingRecipe ? 'Nome ricetta' : 'Nuova ricetta...'}
                          aria-label="Nome ricetta"
                          role="combobox"
                          aria-expanded={titleSuggestions.length > 0}
                          aria-autocomplete="list"
                          className={`w-full min-h-[40px] sm:min-h-[38px] px-2.5 sm:px-3 py-1 font-bold tracking-tight text-slate-900 dark:text-stone-50 border-0 rounded-xl focus:outline-none focus:ring-0 placeholder:font-semibold placeholder:text-slate-400 dark:placeholder:text-stone-500 transition-colors cursor-text text-left sm:text-center text-[17px] sm:text-xl ${
                            title.trim()
                              ? 'bg-slate-100/60 dark:bg-white/[0.05]'
                              : 'bg-slate-100/75 dark:bg-white/[0.06]'
                          }`}
                        />
                      )}

                      {subtitleParts.length > 0 && (
                        <p className="px-2 sm:px-3 text-[11px] font-medium text-slate-500 dark:text-stone-400 tabular-nums truncate text-left sm:text-center mt-0.5">
                          {subtitleParts.join(' · ')}
                        </p>
                      )}
                    </>
                  );
                })()}

                {titleSuggestions.length > 0 && (
                  <ul
                    role="listbox"
                    data-no-sheet-swipe="true"
                    aria-label="Suggerimenti nome ricetta"
                    className="absolute left-0 right-0 top-full mt-1 z-30 rounded-2xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card shadow-xl overflow-hidden divide-y divide-slate-100 dark:divide-white/[0.06] max-h-60 overflow-y-auto"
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
                              setIsEditingTitle(false);
                            }}
                            onClick={() => {
                              handleSelectTitleSuggestion(s);
                              setIsEditingTitle(false);
                            }}
                            className={`w-full px-3 py-2 flex items-center gap-2.5 text-left transition-colors ${
                              highlighted
                                ? 'bg-amber-50 dark:bg-amber-500/15'
                                : 'hover:bg-slate-50 dark:hover:bg-white/[0.05]'
                            }`}
                          >
                            <span className="w-8 h-8 rounded-lg overflow-hidden shrink-0 bg-slate-100 dark:bg-spesa-canvas">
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
            </div>
          </div>

          {/* Scrollable Body (Unified Spesa Inset Grouped Cards) */}
          <div className="flex-1 min-h-0 px-3 pt-1.5 sm:px-4 sm:pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5 overflow-y-auto overscroll-contain space-y-2.5 text-xs">
            {formError && (
              <div
                role="alert"
                className="px-3.5 py-2.5 rounded-xl border border-rose-200 dark:border-rose-500/35 bg-rose-50 dark:bg-rose-500/15 text-xs text-rose-800 dark:text-rose-200 font-medium"
              >
                {formError}
              </div>
            )}

            {/* Card 1: Dettagli Ricetta (stile iOS grouped di Spesa) */}
            <div className="rounded-2xl border border-slate-200/90 dark:border-spesa-border bg-slate-50/80 dark:bg-spesa-canvas/70 divide-y divide-slate-200/80 dark:divide-spesa-border overflow-hidden shadow-[0_1px_4px_rgba(15,23,42,0.04)]">
              {/* Row 1: Categoria + Foto */}
              <div className="grid grid-cols-2 divide-x divide-slate-200/80 dark:divide-spesa-border">
                <label
                  title={
                    !editingRecipe && !categoryManuallySet && autoInferredCategory
                      ? 'Categoria rilevata automaticamente'
                      : 'Categoria ricetta'
                  }
                  className="relative min-h-[44px] px-3 py-1.5 hover:bg-white/60 dark:hover:bg-white/[0.03] focus-within:bg-white/85 dark:focus-within:bg-spesa-card/50 flex items-center gap-2.5 min-w-0 transition-colors cursor-pointer"
                >
                  <Tag className="w-4 h-4 text-slate-400 dark:text-stone-400 shrink-0" />
                  <div className="relative flex-1 min-w-0 flex items-center">
                    <select
                      aria-label="Categoria ricetta"
                      value={category}
                      onChange={(e) => {
                        setCategory(e.target.value as RecipeCategory);
                        setCategoryManuallySet(true);
                      }}
                      className="w-full appearance-none bg-transparent pr-5 py-1 text-base sm:text-xs font-semibold text-slate-900 dark:text-stone-100 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none truncate cursor-pointer"
                    >
                      {RECIPE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="w-4 h-4 text-slate-600 dark:text-stone-200 pointer-events-none absolute right-0 shrink-0"
                      strokeWidth={2.25}
                    />
                  </div>
                </label>

                {activeFormPhotoPreview ? (
                  <div className="min-h-[44px] pl-3 pr-1.5 py-1.5 hover:bg-white/60 dark:hover:bg-white/[0.03] flex items-center justify-between gap-1.5 min-w-0 transition-colors">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      aria-label="Cambia foto"
                      className="flex-1 min-w-0 flex items-center gap-2 text-left active:scale-[0.98] transition-transform"
                    >
                      <Camera className="w-4 h-4 text-slate-400 dark:text-stone-400 shrink-0" />
                      <span className="text-xs font-semibold text-slate-900 dark:text-stone-100 truncate">
                        Cambia foto
                      </span>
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
                      aria-label="Rimuovi foto"
                      title="Rimuovi foto"
                      className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 shrink-0 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : removeExistingPhoto && editingRecipe?.photoFileKey ? (
                  <div className="min-h-[44px] pl-3 pr-1.5 py-1.5 hover:bg-white/60 dark:hover:bg-white/[0.03] flex items-center justify-between gap-1.5 min-w-0 transition-colors">
                    <button
                      type="button"
                      onClick={() => setRemoveExistingPhoto(false)}
                      aria-label="Ripristina foto"
                      className="flex-1 min-w-0 flex items-center gap-1.5 text-left text-emerald-600 dark:text-emerald-400 active:scale-[0.98] transition-transform"
                    >
                      <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                      <span className="text-xs font-semibold truncate">Ripristina</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      aria-label="Carica nuova foto"
                      title="Carica nuova foto"
                      className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-slate-500 dark:text-stone-300 hover:bg-slate-200/70 dark:hover:bg-white/[0.08] shrink-0 transition-colors"
                    >
                      <Camera className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    aria-label="Aggiungi foto"
                    className="min-h-[44px] px-3 py-1.5 hover:bg-white/60 dark:hover:bg-white/[0.03] flex items-center justify-between gap-2 min-w-0 active:scale-[0.985] transition-colors"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Camera className="w-4 h-4 text-slate-400 dark:text-stone-400 shrink-0" />
                      <span className="text-xs font-semibold text-slate-900 dark:text-stone-100 truncate">
                        Foto
                      </span>
                    </span>
                    <Plus className="w-3.5 h-3.5 text-slate-400 dark:text-stone-400 shrink-0" />
                  </button>
                )}
              </div>

              {/* Row 1b: Cerca su Google Immagini */}
              <button
                type="button"
                onClick={() =>
                  openRecipeImageSearch({
                    mode: 'form',
                    initialQuery: title.trim() || editingRecipe?.title || '',
                  })
                }
                className="w-full min-h-[42px] px-3 py-1.5 hover:bg-white/60 dark:hover:bg-white/[0.03] flex items-center justify-between gap-2 text-left active:scale-[0.99] transition-colors"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Search className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span className="text-xs font-semibold text-slate-900 dark:text-stone-100 truncate">
                    Cerca su Google Immagini
                  </span>
                </span>
                <ChevronRight className="w-4 h-4 text-slate-400 dark:text-stone-400 shrink-0" />
              </button>

              {/* Row 2: Porzioni */}
              <label className="w-full min-h-[44px] px-3 py-1.5 focus-within:bg-white/85 dark:focus-within:bg-spesa-card/50 flex items-center gap-2.5 min-w-0 transition-colors cursor-text">
                <Users className="w-4 h-4 text-slate-400 dark:text-stone-400 shrink-0" />
                <span className="text-xs font-semibold text-slate-900 dark:text-stone-100 shrink-0">
                  Porzioni
                </span>
                <span
                  className="h-4 w-px bg-slate-200 dark:bg-spesa-border shrink-0"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  maxLength={40}
                  value={servings}
                  onChange={(e) => setServings(e.target.value)}
                  placeholder="Es. 4 persone"
                  aria-label="Porzioni"
                  className="flex-1 min-w-0 bg-transparent text-base sm:text-xs font-medium text-slate-900 dark:text-stone-100 placeholder:text-slate-400/90 dark:placeholder:text-stone-500 focus:outline-none"
                />
              </label>

              {/* Row 3: Preparazione | Cottura */}
              <div className="grid grid-cols-2 divide-x divide-slate-200/80 dark:divide-spesa-border">
                <label className="min-h-[44px] px-2.5 sm:px-3 py-1.5 focus-within:bg-white/85 dark:focus-within:bg-spesa-card/50 flex items-center gap-1.5 sm:gap-2 min-w-0 transition-colors cursor-text">
                  <Clock className="w-4 h-4 text-slate-400 dark:text-stone-400 shrink-0" />
                  <span className="text-xs font-semibold text-slate-900 dark:text-stone-100 shrink-0">
                    <span className="sm:hidden">Prep</span>
                    <span className="hidden sm:inline">Preparazione</span>
                  </span>
                  <span
                    className="hidden sm:block h-4 w-px bg-slate-200 dark:bg-spesa-border shrink-0"
                    aria-hidden="true"
                  />
                  <div className="flex-1 min-w-0 flex items-center justify-end gap-1 sm:gap-1.5">
                    <input
                      type="number"
                      min={0}
                      max={1440}
                      inputMode="numeric"
                      value={prepMinutes}
                      onChange={(e) => setPrepMinutes(e.target.value)}
                      placeholder="0"
                      aria-label="Minuti preparazione"
                      className="w-12 sm:w-14 h-7 px-1.5 sm:px-2 rounded-lg border border-slate-200/90 dark:border-spesa-border bg-white dark:bg-spesa-card text-right text-base sm:text-xs font-mono tabular-nums font-bold text-slate-900 dark:text-stone-100 placeholder:text-slate-400/80 dark:placeholder:text-stone-500 focus:outline-none focus:border-brand-500 dark:focus:border-brand-400 transition-colors"
                    />
                    <span className="text-[11px] font-medium text-slate-400 dark:text-stone-400 shrink-0">
                      min
                    </span>
                  </div>
                </label>

                <label className="min-h-[44px] px-2.5 sm:px-3 py-1.5 focus-within:bg-white/85 dark:focus-within:bg-spesa-card/50 flex items-center gap-1.5 sm:gap-2 min-w-0 transition-colors cursor-text">
                  <Flame className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0" />
                  <span className="text-xs font-semibold text-slate-900 dark:text-stone-100 shrink-0">
                    Cottura
                  </span>
                  <span
                    className="hidden sm:block h-4 w-px bg-slate-200 dark:bg-spesa-border shrink-0"
                    aria-hidden="true"
                  />
                  <div className="flex-1 min-w-0 flex items-center justify-end gap-1 sm:gap-1.5">
                    <input
                      type="number"
                      min={0}
                      max={1440}
                      inputMode="numeric"
                      value={cookMinutes}
                      onChange={(e) => setCookMinutes(e.target.value)}
                      placeholder="0"
                      aria-label="Minuti cottura"
                      className="w-12 sm:w-14 h-7 px-1.5 sm:px-2 rounded-lg border border-slate-200/90 dark:border-spesa-border bg-white dark:bg-spesa-card text-right text-base sm:text-xs font-mono tabular-nums font-bold text-slate-900 dark:text-stone-100 placeholder:text-slate-400/80 dark:placeholder:text-stone-500 focus:outline-none focus:border-brand-500 dark:focus:border-brand-400 transition-colors"
                    />
                    <span className="text-[11px] font-medium text-slate-400 dark:text-stone-400 shrink-0">
                      min
                    </span>
                  </div>
                </label>
              </div>

              {/* Row 3: Link ricetta */}
              <label className="w-full flex items-center gap-2.5 min-h-[44px] px-3 py-1.5 focus-within:bg-white/85 dark:focus-within:bg-spesa-card/50 transition-colors cursor-text">
                <Link2 className="w-4 h-4 text-slate-400 dark:text-stone-400 shrink-0" />
                <span className="text-xs font-semibold text-slate-900 dark:text-stone-100 shrink-0">
                  Link
                </span>
                <span
                  className="h-4 w-px bg-slate-200 dark:bg-spesa-border shrink-0"
                  aria-hidden="true"
                />
                <input
                  type="url"
                  maxLength={600}
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://... (video, sito, Instagram)"
                  aria-label="Link ricetta"
                  className="flex-1 min-w-0 bg-transparent text-base sm:text-xs font-medium text-slate-900 dark:text-stone-100 placeholder:text-slate-400/90 dark:placeholder:text-stone-500 focus:outline-none"
                />
              </label>

              {/* Row 4: Note */}
              <label className="w-full flex items-start gap-2.5 min-h-[44px] px-3 py-2 focus-within:bg-white/85 dark:focus-within:bg-spesa-card/50 transition-colors cursor-text">
                <span className="h-7 flex items-center gap-2.5 shrink-0">
                  <FileText className="w-4 h-4 text-slate-400 dark:text-stone-400 shrink-0" />
                  <span className="text-xs font-semibold text-slate-900 dark:text-stone-100 shrink-0">
                    Note
                  </span>
                  <span
                    className="h-4 w-px bg-slate-200 dark:bg-spesa-border shrink-0"
                    aria-hidden="true"
                  />
                </span>
                <textarea
                  ref={notesInputRef}
                  rows={1}
                  maxLength={400}
                  placeholder="Aggiungi una nota (es. teglia da 24 cm)..."
                  aria-label="Note ricetta"
                  value={notes}
                  onChange={(e) => {
                    setNotes(e.target.value);
                    const el = e.currentTarget;
                    el.style.height = '0px';
                    el.style.height = `${Math.max(28, el.scrollHeight)}px`;
                  }}
                  className="flex-1 min-w-0 bg-transparent text-base sm:text-xs font-medium leading-[22px] sm:leading-[20px] py-[3px] sm:py-[4px] text-slate-900 dark:text-stone-100 placeholder:text-slate-400/90 dark:placeholder:text-stone-500 resize-none overflow-hidden focus:outline-none"
                />
              </label>

              {/* Row 5: Ricetta preferita (Switch stile Spesa) */}
              <button
                type="button"
                role="switch"
                aria-checked={favorite}
                onClick={() => {
                  triggerHaptic('selection');
                  setFavorite((prev) => !prev);
                }}
                className="w-full flex items-center justify-between gap-2.5 min-h-[44px] px-3 py-1.5 hover:bg-white/60 dark:hover:bg-white/[0.03] text-left transition-colors active:scale-[0.995]"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Star
                    className={`w-4 h-4 shrink-0 transition-colors ${
                      favorite
                        ? 'fill-amber-500 text-amber-500'
                        : 'text-slate-400 dark:text-stone-400'
                    }`}
                  />
                  <span className="text-xs font-semibold text-slate-900 dark:text-stone-100 truncate">
                    Ricetta preferita
                  </span>
                </div>
                <span
                  aria-hidden="true"
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border p-0.5 transition-colors ${
                    favorite
                      ? 'bg-amber-500 dark:bg-amber-400 border-amber-500 dark:border-amber-300 shadow-[0_1px_2px_rgba(245,158,11,0.18)]'
                      : 'bg-neutral-300/90 dark:bg-neutral-700/90 border-neutral-300 dark:border-neutral-600 shadow-xs'
                  }`}
                >
                  <span
                    className={`h-4 w-4 rounded-full shadow-xs transition-transform ${
                      favorite
                        ? 'translate-x-5 bg-white dark:bg-spesa-canvas'
                        : 'translate-x-0.5 bg-white dark:bg-neutral-200'
                    }`}
                  />
                </span>
              </button>
            </div>

            {/* Card 2: Ingredienti (stile Spesa pulito e lineare) */}
            <div className="rounded-2xl border border-slate-200/90 dark:border-spesa-border bg-slate-50/80 dark:bg-spesa-canvas/70 overflow-hidden shadow-[0_1px_4px_rgba(15,23,42,0.04)]">
              {/* Header Bar */}
              <div className="flex items-center justify-between gap-2 px-3 py-2 bg-white/80 dark:bg-spesa-card/75 border-b border-slate-200/80 dark:border-spesa-border">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-800 dark:text-stone-100 min-w-0">
                  <ShoppingBasket className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>Ingredienti</span>
                  {parsedIngredientsCount > 0 && (
                    <span className="font-medium text-slate-400 dark:text-stone-500 tabular-nums truncate">
                      · {parsedIngredientsCount}
                      {formIngredientGroups.length > 0 &&
                        ` · ${formIngredientGroups.length} ${
                          formIngredientGroups.length === 1 ? 'gruppo' : 'gruppi'
                        }`}
                    </span>
                  )}
                </span>

                <div className="flex items-center gap-1.5 shrink-0">
                  {!ingredientsBulkMode && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('selection');
                          setCreatingGroupOpen((prev) => {
                            if (prev) setNewGroupDraft('');
                            return !prev;
                          });
                        }}
                        aria-expanded={creatingGroupOpen}
                        className={`h-7 px-2 inline-flex items-center gap-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          creatingGroupOpen
                            ? 'bg-slate-200/80 dark:bg-white/[0.1] text-slate-900 dark:text-stone-100'
                            : 'text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-white/[0.06]'
                        }`}
                      >
                        {creatingGroupOpen ? (
                          <>
                            <X className="w-3 h-3 shrink-0" />
                            <span>Chiudi</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                            <span>Gruppo</span>
                          </>
                        )}
                      </button>
                      <span
                        className="h-3.5 w-px bg-slate-200 dark:bg-spesa-border shrink-0"
                        aria-hidden="true"
                      />
                    </>
                  )}

                  <div
                    role="group"
                    aria-label="Modalità modifica ingredienti"
                    className="inline-flex items-center rounded-lg bg-slate-200/70 dark:bg-black/30 p-0.5 shrink-0"
                  >
                    <button
                      type="button"
                      aria-pressed={!ingredientsBulkMode}
                      onClick={() => {
                        if (!ingredientsBulkMode) return;
                        triggerHaptic('selection');
                        setIngredientsBulkMode(false);
                      }}
                      className={`h-6 px-2 rounded-[6px] text-[11px] font-semibold transition-all whitespace-nowrap ${
                        !ingredientsBulkMode
                          ? 'bg-white dark:bg-spesa-card text-slate-900 dark:text-stone-100 shadow-2xs'
                          : 'text-slate-500 dark:text-stone-400 hover:text-slate-800 dark:hover:text-stone-200'
                      }`}
                    >
                      Lista
                    </button>
                    <button
                      type="button"
                      aria-pressed={ingredientsBulkMode}
                      onClick={() => {
                        if (ingredientsBulkMode) return;
                        triggerHaptic('selection');
                        setCreatingGroupOpen(false);
                        setIngredientsBulkMode(true);
                      }}
                      className={`h-6 px-2 rounded-[6px] text-[11px] font-semibold transition-all whitespace-nowrap ${
                        ingredientsBulkMode
                          ? 'bg-white dark:bg-spesa-card text-slate-900 dark:text-stone-100 shadow-2xs'
                          : 'text-slate-500 dark:text-stone-400 hover:text-slate-800 dark:hover:text-stone-200'
                      }`}
                    >
                      Testo
                    </button>
                  </div>
                </div>
              </div>

              {/* Group Creator Drawer */}
              {!ingredientsBulkMode && creatingGroupOpen && (
                <div className="px-3 py-2.5 border-b border-slate-200/80 dark:border-spesa-border bg-white/75 dark:bg-spesa-card/45 space-y-2">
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
                      placeholder="Nome nuovo gruppo (es. Besciamella, Ragù)..."
                      aria-label="Nome nuovo gruppo"
                      className="flex-1 min-w-0 min-h-[38px] sm:min-h-[34px] px-3 py-1 text-base sm:text-xs bg-slate-50/85 dark:bg-spesa-canvas/75 border border-slate-200 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 placeholder:text-slate-400 dark:placeholder:text-stone-500 focus:outline-none focus:bg-white dark:focus:bg-spesa-card focus:border-amber-500 transition-colors"
                    />
                    <button
                      type="button"
                      disabled={!newGroupDraft.trim()}
                      onClick={() => handleCreateIngredientGroup()}
                      className="min-h-[38px] sm:min-h-[34px] px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-stone-100 dark:hover:bg-white dark:text-stone-950 disabled:opacity-35 text-white text-xs font-semibold shrink-0 transition-colors whitespace-nowrap"
                    >
                      Crea
                    </button>
                  </div>

                  {(() => {
                    const availablePresets = INGREDIENT_GROUP_PRESETS.filter(
                      (preset) =>
                        !formIngredientGroups.some(
                          (g) => g.toLowerCase() === preset.toLowerCase()
                        )
                    );
                    if (availablePresets.length === 0) return null;
                    return (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-medium text-slate-400 dark:text-stone-500 mr-0.5">
                          Rapidi:
                        </span>
                        {availablePresets.map((preset) => (
                          <button
                            key={`preset-${preset}`}
                            type="button"
                            onClick={() => handleCreateIngredientGroup(preset)}
                            className="min-h-[28px] px-2.5 py-0.5 rounded-lg bg-slate-100/90 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/[0.08] text-[11px] font-semibold text-slate-700 dark:text-stone-200 hover:text-amber-700 dark:hover:text-amber-300 hover:border-amber-300 transition-colors whitespace-nowrap"
                          >
                            + {preset}
                          </button>
                        ))}
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* Quick-Add Composer + Clear Target Group Strip */}
              {!ingredientsBulkMode && (
                <div className="border-b border-slate-200/80 dark:border-spesa-border bg-white/60 dark:bg-spesa-card/35">
                  <div className="px-3 py-2 flex items-center gap-2">
                    <span className="w-7 h-7 flex items-center justify-center shrink-0">
                      {ingredientDraft.trim() ? (
                        <GroceryProductArt
                          name={extractIngredientArtName(smartDraftPreview.raw || ingredientDraft)}
                          className="w-6.5 h-6.5"
                        />
                      ) : (
                        <Plus className="w-4 h-4 text-slate-400 dark:text-stone-500" />
                      )}
                    </span>
                    <input
                      ref={ingredientDraftInputRef}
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
                          ? `Aggiungi a ${activeIngredientGroup}...`
                          : 'Es. 400 g pasta, 1 latte, sale q.b.'
                      }
                      aria-label="Nuovo ingrediente"
                      className="flex-1 min-w-0 min-h-[38px] sm:min-h-[34px] bg-transparent text-base sm:text-xs font-medium text-slate-900 dark:text-stone-100 placeholder:text-slate-400/90 dark:placeholder:text-stone-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddIngredientDraft}
                      disabled={!ingredientDraft.trim()}
                      className={`min-h-[34px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1 shrink-0 whitespace-nowrap transition-all ${
                        ingredientDraft.trim()
                          ? 'bg-slate-900 hover:bg-slate-800 text-white dark:bg-stone-100 dark:hover:bg-white dark:text-stone-950 active:scale-95'
                          : 'bg-slate-200/75 dark:bg-white/[0.06] text-slate-400 dark:text-stone-500 cursor-not-allowed'
                      }`}
                    >
                      <Plus className="w-3.5 h-3.5 shrink-0" />
                      <span>Aggiungi</span>
                    </button>
                  </div>

                  {smartDraftPreview.smartApplied && (
                    <p className="px-3 pb-2 pl-12 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                      Verrà aggiunto come{' '}
                      <span className="font-bold">{smartDraftPreview.raw}</span>
                    </p>
                  )}

                  {formIngredientGroups.length > 0 && (
                    <div className="px-3 py-2 border-t border-slate-200/65 dark:border-white/[0.06] bg-slate-50/75 dark:bg-black/15 flex items-center gap-2">
                      <span className="text-[11px] font-semibold text-slate-500 dark:text-stone-400 shrink-0 whitespace-nowrap">
                        Aggiungi in
                      </span>
                      <div
                        role="tablist"
                        aria-label="Gruppo di destinazione"
                        className="flex-1 min-w-0 flex flex-wrap items-center gap-1 rounded-xl bg-slate-200/70 dark:bg-black/30 p-1"
                      >
                        <button
                          type="button"
                          role="tab"
                          aria-selected={activeIngredientGroup === null}
                          onClick={() => {
                            triggerHaptic('selection');
                            setActiveIngredientGroup(null);
                          }}
                          className={`min-h-[30px] px-2.5 py-1 rounded-[9px] text-[11px] whitespace-nowrap transition-all ${
                            activeIngredientGroup === null
                              ? 'bg-white dark:bg-spesa-card text-slate-950 dark:text-white font-semibold shadow-2xs'
                              : 'text-slate-600 dark:text-stone-400 font-medium hover:text-slate-900 dark:hover:text-stone-100'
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
                              role="tab"
                              aria-selected={isSelected}
                              onClick={() => {
                                triggerHaptic('selection');
                                setActiveIngredientGroup(gName);
                              }}
                              className={`min-h-[30px] px-2.5 py-1 rounded-[9px] text-[11px] inline-flex items-center gap-1 whitespace-nowrap transition-all ${
                                isSelected
                                  ? 'bg-white dark:bg-spesa-card text-amber-800 dark:text-amber-200 font-semibold shadow-2xs'
                                  : 'text-slate-600 dark:text-stone-400 font-medium hover:text-slate-900 dark:hover:text-stone-100'
                              }`}
                            >
                              <ChefHat className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                              <span>{gName}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Ingredients List or Bulk Textarea */}
              {ingredientsBulkMode ? (
                <div className="bg-white/40 dark:bg-transparent">
                  <textarea
                    rows={6}
                    value={ingredientsText}
                    onChange={(e) => setIngredientsText(e.target.value)}
                    placeholder={
                      'Scrivi o incolla più righe (usa [Besciamella] per raggruppare):\n[Besciamella]\n1 l di latte\n80 g di farina\n[Resto della ricetta]\n400 g di rigatoni'
                    }
                    aria-label="Testo completo ingredienti"
                    className="w-full px-3 py-2.5 text-base sm:text-xs leading-relaxed bg-transparent text-slate-900 dark:text-stone-100 placeholder:text-slate-400/90 dark:placeholder:text-stone-500 focus:outline-none focus:bg-white/80 dark:focus:bg-spesa-card/45 resize-y"
                  />
                </div>
              ) : parsedIngredientSections.length === 0 ? (
                <div className="px-3 py-5 text-center text-xs text-slate-400 dark:text-stone-500">
                  Nessun ingrediente ancora — aggiungine uno qui sopra o passa a{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setCreatingGroupOpen(false);
                      setIngredientsBulkMode(true);
                    }}
                    className="font-semibold text-amber-700 dark:text-amber-300 hover:underline"
                  >
                    Testo
                  </button>{' '}
                  per incollare una lista.
                </div>
              ) : (
                <div className="divide-y divide-slate-200/75 dark:divide-spesa-border bg-white/40 dark:bg-transparent">
                  {parsedIngredientSections.map((section, sIdx) => {
                    const isNamed = section.groupName !== null;
                    const showSectionChrome = isNamed || formIngredientGroups.length > 0;
                    const isTargeted =
                      section.groupName === null
                        ? activeIngredientGroup === null
                        : activeIngredientGroup?.toLowerCase() === section.groupName.toLowerCase();

                    return (
                      <div key={`form-sec-${section.groupName || 'general'}-${sIdx}`}>
                        {showSectionChrome && (
                          <div
                            className={`px-3 py-1.5 border-b border-slate-200/65 dark:border-white/[0.06] flex items-center justify-between gap-2 ${
                              isNamed
                                ? 'bg-amber-50/55 dark:bg-amber-500/[0.06]'
                                : 'bg-slate-100/65 dark:bg-white/[0.03]'
                            }`}
                          >
                            <span
                              className={`inline-flex items-center gap-1.5 text-[11px] font-bold min-w-0 ${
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
                              <span className="truncate">
                                {section.groupName || 'Resto della ricetta'}
                              </span>
                              <span className="font-medium text-slate-400 dark:text-stone-500 tabular-nums shrink-0">
                                · {section.items.length}
                              </span>
                            </span>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  triggerHaptic('selection');
                                  setActiveIngredientGroup(section.groupName);
                                  ingredientDraftInputRef.current?.focus({ preventScroll: true });
                                }}
                                aria-label={`Aggiungi ingrediente a ${section.groupName || 'Resto della ricetta'}`}
                                title={`Aggiungi a ${section.groupName || 'Resto della ricetta'}`}
                                className={`h-6 px-2 rounded-md inline-flex items-center gap-1 text-[10.5px] font-semibold transition-colors whitespace-nowrap ${
                                  isTargeted
                                    ? 'bg-white/90 dark:bg-spesa-card text-amber-700 dark:text-amber-300 shadow-2xs'
                                    : 'text-slate-500 dark:text-stone-400 hover:text-slate-900 dark:hover:text-stone-100 hover:bg-white/60 dark:hover:bg-white/[0.06]'
                                }`}
                              >
                                <Plus className="w-3 h-3 shrink-0" />
                                <span>Aggiungi</span>
                              </button>
                              {isNamed && section.groupName && (
                                <button
                                  type="button"
                                  onClick={() => handleDissolveIngredientGroup(section.groupName!)}
                                  aria-label={`Sciogli gruppo ${section.groupName}`}
                                  title="Sciogli gruppo (sposta gli ingredienti nel resto)"
                                  className="w-6 h-6 rounded-md inline-flex items-center justify-center text-slate-400 dark:text-stone-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition-colors"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </div>
                        )}

                        {section.items.length === 0 ? (
                          <p className="px-3 py-2.5 text-[11px] text-slate-500 dark:text-stone-400">
                            Nessun ingrediente in &ldquo;{section.groupName}&rdquo; — premi{' '}
                            <button
                              type="button"
                              onClick={() => {
                                setActiveIngredientGroup(section.groupName);
                                ingredientDraftInputRef.current?.focus({ preventScroll: true });
                              }}
                              className="font-semibold text-amber-700 dark:text-amber-300 hover:underline"
                            >
                              Aggiungi
                            </button>{' '}
                            per inserirne uno.
                          </p>
                        ) : (
                          <ul className="divide-y divide-slate-200/65 dark:divide-white/[0.06]">
                            {section.items.map(({ raw, index }) => {
                              const parsed = parseRecipeIngredientParts(raw);
                              return (
                                <li
                                  key={`preview-ing-${index}-${raw}`}
                                  className="min-h-[44px] pl-3 pr-1.5 py-1 flex items-center gap-1 hover:bg-white/75 dark:hover:bg-white/[0.04] transition-colors"
                                >
                                  <button
                                    type="button"
                                    onClick={() => openEditDraftIngredientDialog(index)}
                                    title="Tocca per modificare titolo, quantità o gruppo"
                                    className="flex-1 min-w-0 min-h-[38px] flex items-center gap-2.5 text-left active:scale-[0.995] transition-transform"
                                  >
                                    <GroceryProductArt
                                      name={parsed.artName}
                                      className="w-7 h-7 shrink-0"
                                    />
                                    <span className="flex-1 min-w-0 text-xs font-semibold text-slate-900 dark:text-stone-100 leading-snug break-words">
                                      {parsed.title}
                                    </span>
                                    {parsed.quantity && (
                                      <span className="text-xs font-mono tabular-nums font-bold text-amber-700 dark:text-amber-300 shrink-0 pl-1">
                                        {parsed.quantity}
                                      </span>
                                    )}
                                    <ChevronRight className="w-3.5 h-3.5 text-slate-300 dark:text-stone-600 shrink-0" />
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={`Rimuovi ${raw}`}
                                    onClick={() => handleRemoveIngredientAt(index)}
                                    className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-rose-600 dark:text-stone-500 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 shrink-0 transition-colors"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Card 3: Preparazione */}
            <div className="rounded-2xl border border-slate-200/90 dark:border-spesa-border bg-slate-50/80 dark:bg-spesa-canvas/70 overflow-hidden shadow-[0_1px_4px_rgba(15,23,42,0.04)]">
              <div className="flex items-center justify-between gap-2 px-3 py-2 bg-white/80 dark:bg-spesa-card/75 border-b border-slate-200/80 dark:border-spesa-border">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-800 dark:text-stone-100">
                  <BookOpen className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                  <span>Preparazione</span>
                </span>
                <span className="text-[11px] font-medium text-slate-400 dark:text-stone-500 tabular-nums">
                  {(() => {
                    const stepCount = parsePreparationSteps(preparationText).length;
                    if (stepCount > 0) {
                      return `${stepCount} ${stepCount === 1 ? 'passaggio' : 'passaggi'}`;
                    }
                    return 'Un passaggio per riga';
                  })()}
                </span>
              </div>
              <textarea
                rows={5}
                value={preparationText}
                onChange={(e) => setPreparationText(e.target.value)}
                placeholder={'Metti a bollire l’acqua salata.\nTaglia il guanciale a listarelle e fallo rosolare a fuoco dolce.\nScola la pasta al dente e manteca lontano dal fuoco.'}
                aria-label="Preparazione"
                className="w-full px-3 py-2.5 text-base sm:text-xs leading-relaxed bg-white/40 dark:bg-transparent text-slate-900 dark:text-stone-100 placeholder:text-slate-400/90 dark:placeholder:text-stone-500 focus:outline-none focus:bg-white/85 dark:focus:bg-spesa-card/45 resize-y transition-colors"
              />
            </div>

            {/* Tactile Action Row (Spesa Smartphone Style) */}
            <div className="pt-1.5 flex items-center gap-2">
              {editingRecipe ? (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    triggerHaptic('warning');
                    setPendingDelete(editingRecipe);
                  }}
                  aria-label="Elimina ricetta"
                  className="min-h-[44px] sm:min-h-[40px] px-4 py-2 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200/90 dark:border-spesa-border bg-slate-50/70 hover:bg-rose-50/80 hover:border-rose-200/80 dark:bg-white/[0.04] dark:hover:bg-rose-500/10 dark:hover:border-rose-500/30 text-xs font-semibold text-rose-600 dark:text-rose-400 whitespace-nowrap shrink-0 disabled:opacity-50 active:scale-[0.98] transition-all"
                >
                  <Trash2 className="w-4 h-4 shrink-0" />
                  <span>Elimina</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    setShowForm(false);
                    resetForm();
                  }}
                  className="min-h-[44px] sm:min-h-[40px] px-4 py-2 inline-flex items-center justify-center rounded-xl border border-slate-200/90 dark:border-spesa-border bg-slate-50/70 hover:bg-slate-100 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] text-xs font-semibold text-slate-700 dark:text-stone-200 whitespace-nowrap shrink-0 disabled:opacity-50 active:scale-[0.98] transition-all"
                >
                  Annulla
                </button>
              )}

              <button
                type="submit"
                disabled={saving || !title.trim()}
                className={`flex-1 min-h-[44px] sm:min-h-[40px] px-4 py-2 inline-flex items-center justify-center gap-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                  saving || !title.trim()
                    ? 'bg-slate-200/75 dark:bg-white/[0.06] text-slate-400 dark:text-stone-500 border border-slate-200/75 dark:border-white/[0.07] cursor-not-allowed'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white dark:bg-emerald-400 dark:hover:bg-emerald-300 dark:text-stone-950 border border-transparent shadow-sm shadow-emerald-600/20 active:scale-[0.98]'
                }`}
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                ) : (
                  <Check className="w-4 h-4 shrink-0" />
                )}
                <span>
                  {saving
                    ? 'Salvataggio...'
                    : editingRecipe
                      ? 'Salva modifiche'
                      : 'Salva ricetta'}
                </span>
              </button>
            </div>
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
          className="fixed inset-0 z-[95] bg-slate-900/35 dark:bg-stone-950/55 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 safe-sheet-backdrop"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border-t sm:border border-slate-200 dark:border-spesa-border-strong bg-white/95 dark:bg-spesa-card/95 backdrop-blur-xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5 space-y-4 shadow-2xl"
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
                className="w-full sm:w-auto min-h-[44px] sm:min-h-[36px] px-4 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 dark:border-spesa-border-strong text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/[0.08]"
              >
                Annulla
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="w-full sm:w-auto min-h-[44px] sm:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-xl bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-60"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{deleting ? 'Eliminazione...' : 'Elimina ricetta'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Single Ingredient Modal (Unified Spesa Hero + Grouped Cards Aesthetic) */}
      {editingIngredient &&
        editingIngredientResolution &&
        (editingIngredient.mode === 'draft' || editingIngredientRecipe) && (
          <SwipeableSheet
            portal
            asForm
            onSubmit={handleSaveEditedIngredient}
            disabled={savingIngredient}
            mobileBreakpoint="sm"
            topZonePx={96}
            onDismiss={() => {
              if (!savingIngredient) {
                setEditingIngredient(null);
                setIngredientEditError(null);
              }
            }}
            backdropClassName="fixed inset-0 z-[96] bg-slate-900/30 dark:bg-stone-950/45 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
            sheetClassName="w-full sm:max-w-lg max-h-[min(92dvh,100%)] flex flex-col bg-white/95 dark:bg-spesa-card/95 backdrop-blur-xl border-x border-t border-b-0 sm:border border-slate-200 dark:border-spesa-border-strong rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden animate-sheet-slide-up"
            ariaLabel="Modifica ingrediente"
          >
            {/* Hero Sheet Header (identical structure to Spesa & Modifica ricetta) */}
            <div data-sheet-drag-handle="true" className="relative select-none shrink-0">
              <div className="w-10 h-1 bg-slate-300 dark:bg-spesa-control rounded-full mx-auto sm:hidden pointer-events-none mt-2" />

              <button
                type="button"
                disabled={savingIngredient}
                aria-label="Chiudi modifica ingrediente"
                onClick={() => {
                  setEditingIngredient(null);
                  setIngredientEditError(null);
                }}
                className="absolute top-3.5 right-2.5 sm:top-3 sm:right-3 z-10 min-w-[40px] min-h-[40px] sm:min-w-[34px] sm:min-h-[34px] inline-flex items-center justify-center text-slate-400 dark:text-stone-400 hover:text-slate-800 dark:hover:text-stone-100 hover:bg-slate-100 dark:hover:bg-white/[0.06] rounded-xl transition-colors"
              >
                <X className="w-5 h-5 sm:w-4 sm:h-4" />
              </button>

              {(() => {
                const rawTrimmed = editingIngredient.titleValue.trim();
                const previewTitle = capitalizeRecipeTitle(rawTrimmed) || 'Nuovo ingrediente';
                const previewArtName = extractIngredientArtName(previewTitle) || previewTitle;
                const previewQtyDisplay =
                  editingIngredientResolution.friendlyLabel || editingIngredientResolution.quantity;
                const parentRecipeName =
                  editingIngredientRecipe?.title || capitalizeRecipeTitle(title.trim());
                const subtitleParts = [
                  previewQtyDisplay || 'Senza quantità',
                  editingIngredient.groupName || null,
                  parentRecipeName || null,
                ].filter(Boolean);

                return (
                  <div className="pl-4 pr-[54px] pt-2 pb-2.5 sm:px-5 sm:pt-4 sm:pb-3 flex flex-row items-center gap-3.5 sm:flex-col sm:gap-2.5">
                    <div className="w-14 h-14 sm:w-[76px] sm:h-[76px] rounded-2xl border border-slate-200/90 dark:border-spesa-border-strong bg-white dark:bg-spesa-card shadow-[0_2px_10px_rgba(15,23,42,0.06)] dark:shadow-[0_2px_12px_rgba(0,0,0,0.35)] flex items-center justify-center shrink-0">
                      <GroceryProductArt
                        name={previewArtName}
                        className="w-10 h-10 sm:w-[56px] sm:h-[56px]"
                      />
                    </div>

                    <div className="flex-1 min-w-0 sm:w-full sm:max-w-md select-text">
                      <h3
                        className={`px-1 sm:px-3 font-bold tracking-tight text-left sm:text-center text-[17px] sm:text-xl truncate ${
                          rawTrimmed
                            ? 'text-slate-900 dark:text-stone-50'
                            : 'text-slate-400 dark:text-stone-500 italic'
                        }`}
                      >
                        {editingIngredientComposed || previewTitle}
                      </h3>
                      <p className="px-1 sm:px-3 text-[11px] font-medium text-slate-500 dark:text-stone-400 tabular-nums truncate text-left sm:text-center mt-0.5">
                        {subtitleParts.join(' · ')}
                      </p>
                    </div>
                  </div>
                );
              })()}
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 pt-1.5 sm:px-4 sm:pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5 space-y-2.5 text-xs">
              {ingredientEditError && (
                <div
                  role="alert"
                  className="px-3.5 py-2.5 rounded-xl border border-rose-200 dark:border-rose-500/35 bg-rose-50 dark:bg-rose-500/15 text-xs text-rose-800 dark:text-rose-200 font-medium"
                >
                  {ingredientEditError}
                </div>
              )}

              {/* Card 1: Dettagli Ingrediente (iOS / Spesa Grouped Card) */}
              <div className="rounded-2xl border border-slate-200/90 dark:border-spesa-border bg-slate-50/80 dark:bg-spesa-canvas/70 divide-y divide-slate-200/80 dark:divide-spesa-border overflow-hidden shadow-[0_1px_4px_rgba(15,23,42,0.04)]">
                {/* Row 1: Nome Ingrediente */}
                <label className="min-h-[44px] px-3 py-1.5 focus-within:bg-white/85 dark:focus-within:bg-spesa-card/50 flex items-center gap-2.5 transition-colors cursor-text">
                  <ShoppingBasket className="w-4 h-4 text-slate-400 dark:text-stone-400 shrink-0" />
                  <span className="text-xs font-semibold text-slate-900 dark:text-stone-100 shrink-0">
                    Ingrediente
                  </span>
                  <span
                    className="h-4 w-px bg-slate-200 dark:bg-spesa-border shrink-0"
                    aria-hidden="true"
                  />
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
                    placeholder="Es. Latte, Pasta, Burro..."
                    aria-label="Ingrediente"
                    className="flex-1 min-w-0 bg-transparent text-base sm:text-xs font-semibold text-slate-900 dark:text-stone-100 placeholder:text-slate-400/90 dark:placeholder:text-stone-500 focus:outline-none"
                  />
                  {editingIngredient.titleValue && !savingIngredient && (
                    <button
                      type="button"
                      aria-label="Pulisci nome ingrediente"
                      onClick={(e) => {
                        e.preventDefault();
                        setIngredientEditError(null);
                        setEditingIngredient((prev) =>
                          prev ? { ...prev, titleValue: '' } : prev
                        );
                        ingredientEditTitleInputRef.current?.focus();
                      }}
                      className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-stone-200 shrink-0 transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </label>

                {/* Row 2: Quantità con Stepper tattile stile Spesa */}
                <div className="min-h-[44px] px-3 py-1.5 focus-within:bg-white/85 dark:focus-within:bg-spesa-card/50 flex items-center justify-between gap-2 transition-colors">
                  <div className="flex items-center gap-2.5 flex-1 min-w-0">
                    <Scale className="w-4 h-4 text-slate-400 dark:text-stone-400 shrink-0" />
                    <span className="text-xs font-semibold text-slate-900 dark:text-stone-100 shrink-0">
                      Quantità
                    </span>
                    <span
                      className="h-4 w-px bg-slate-200 dark:bg-spesa-border shrink-0"
                      aria-hidden="true"
                    />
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
                      placeholder="Nessuna (es. 250 g, q.b.)"
                      aria-label="Quantità"
                      className="flex-1 min-w-0 bg-transparent text-base sm:text-xs font-mono tabular-nums font-bold text-slate-900 dark:text-stone-100 placeholder:font-sans placeholder:font-medium placeholder:text-slate-400/90 dark:placeholder:text-stone-500 focus:outline-none"
                    />
                  </div>

                  <div className="inline-flex items-center rounded-xl border border-slate-200/95 dark:border-spesa-border-strong bg-white dark:bg-spesa-card shadow-2xs p-0.5 shrink-0">
                    <button
                      type="button"
                      disabled={savingIngredient || !editingIngredient.quantityValue.trim()}
                      onClick={() => {
                        triggerHaptic('selection');
                        setIngredientEditError(null);
                        setEditingIngredient((prev) =>
                          prev
                            ? {
                                ...prev,
                                quantityValue: stepIngredientQuantityDraft(
                                  prev.quantityValue,
                                  -1,
                                  prev.titleValue
                                ),
                              }
                            : prev
                        );
                      }}
                      aria-label="Diminuisci quantità"
                      className="w-8 h-8 sm:w-7 sm:h-7 inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-stone-300 hover:bg-slate-100 dark:hover:bg-white/[0.08] hover:text-slate-950 dark:hover:text-white disabled:opacity-30 active:scale-95 transition-all"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={savingIngredient}
                      onClick={() => {
                        triggerHaptic('selection');
                        setIngredientEditError(null);
                        setEditingIngredient((prev) =>
                          prev
                            ? {
                                ...prev,
                                quantityValue: stepIngredientQuantityDraft(
                                  prev.quantityValue,
                                  1,
                                  prev.titleValue
                                ),
                              }
                            : prev
                        );
                      }}
                      aria-label="Aumenta quantità"
                      className="w-8 h-8 sm:w-7 sm:h-7 inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-stone-300 hover:bg-slate-100 dark:hover:bg-white/[0.08] hover:text-slate-950 dark:hover:text-white active:scale-95 transition-all"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Row 3: Unità di misura (Segmented Track stile Spesa) */}
                <div className="p-2 bg-white/45 dark:bg-transparent space-y-1.5">
                  <div
                    role="group"
                    aria-label="Unità di misura"
                    className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-200/65 dark:bg-black/25 p-1"
                  >
                    {editingIngredientResolution.suggestedUnits.map((unitOption) => {
                      const activeUnit = editingIngredientResolution.activeUnit;
                      const isActive =
                        activeUnit === unitOption ||
                        (unitOption === 'cucchiai' && activeUnit === 'cucchiaio') ||
                        (unitOption === 'cucchiaini' && activeUnit === 'cucchiaino');

                      return (
                        <button
                          key={`unit-seg-${unitOption}`}
                          type="button"
                          disabled={savingIngredient}
                          aria-pressed={isActive}
                          onClick={() => {
                            triggerHaptic('selection');
                            setIngredientEditError(null);
                            setEditingIngredient((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    quantityValue: applyUnitToQuantityDraft(
                                      prev.quantityValue,
                                      unitOption
                                    ),
                                  }
                                : prev
                            );
                          }}
                          className={`flex-1 min-h-[34px] sm:min-h-[30px] px-2 rounded-[9px] text-[11px] whitespace-nowrap transition-all ${
                            isActive
                              ? 'bg-white dark:bg-spesa-card text-amber-800 dark:text-amber-200 font-bold shadow-2xs'
                              : 'text-slate-600 dark:text-stone-400 font-medium hover:text-slate-900 dark:hover:text-stone-100'
                          }`}
                        >
                          {unitOption}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      disabled={savingIngredient}
                      aria-pressed={!editingIngredient.quantityValue.trim()}
                      onClick={() => {
                        triggerHaptic('light');
                        setIngredientEditError(null);
                        setEditingIngredient((prev) =>
                          prev ? { ...prev, quantityValue: '' } : prev
                        );
                      }}
                      className={`flex-1 min-h-[34px] sm:min-h-[30px] px-2 rounded-[9px] text-[11px] whitespace-nowrap transition-all ${
                        !editingIngredient.quantityValue.trim()
                          ? 'bg-white dark:bg-spesa-card text-slate-950 dark:text-white font-bold shadow-2xs'
                          : 'text-slate-500 dark:text-stone-400 font-medium hover:text-slate-900 dark:hover:text-stone-100'
                      }`}
                    >
                      Nessuna
                    </button>
                  </div>
                </div>
              </div>

              {/* Card 2: Gruppo nella ricetta (Spesa Varianti style) */}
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
                  <div className="rounded-2xl border border-slate-200/90 dark:border-spesa-border bg-slate-50/80 dark:bg-spesa-canvas/70 overflow-hidden shadow-[0_1px_4px_rgba(15,23,42,0.04)]">
                    <div className="flex items-center justify-between gap-2 px-3 py-2 bg-white/80 dark:bg-spesa-card/75 border-b border-slate-200/80 dark:border-spesa-border">
                      <span className="text-[11px] font-semibold text-slate-800 dark:text-stone-100 inline-flex items-center gap-1.5 min-w-0">
                        <Layers className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                        <span>Gruppo nella ricetta</span>
                        {allGroups.length > 0 && (
                          <span className="font-medium text-slate-400 dark:text-stone-500 tabular-nums">
                            · {allGroups.length}
                          </span>
                        )}
                      </span>
                      <button
                        type="button"
                        disabled={savingIngredient}
                        onClick={() => {
                          triggerHaptic('selection');
                          setCreatingEditGroup((prev) => {
                            if (prev) setNewEditGroupDraft('');
                            return !prev;
                          });
                        }}
                        className="h-6 px-1.5 inline-flex items-center gap-1 rounded-lg text-[11px] font-semibold text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-white/[0.06] transition-colors shrink-0"
                      >
                        {creatingEditGroup ? (
                          <>
                            <X className="w-3.5 h-3.5" />
                            <span>Chiudi</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                            <span>Nuovo</span>
                          </>
                        )}
                      </button>
                    </div>

                    {allGroups.length > 0 ? (
                      <div className="p-2">
                        <div
                          role="tablist"
                          aria-label="Scegli gruppo ingrediente"
                          className="flex flex-wrap gap-1 rounded-xl bg-slate-200/65 dark:bg-black/25 p-1"
                        >
                          <button
                            type="button"
                            role="tab"
                            aria-selected={editingIngredient.groupName === null}
                            disabled={savingIngredient}
                            onClick={() => {
                              triggerHaptic('selection');
                              setEditingIngredient((prev) =>
                                prev ? { ...prev, groupName: null } : prev
                              );
                            }}
                            className={`min-h-[34px] px-2.5 py-1 rounded-[10px] text-[11.5px] whitespace-nowrap transition-all ${
                              editingIngredient.groupName === null
                                ? 'bg-white dark:bg-spesa-card text-slate-950 dark:text-white font-semibold shadow-2xs'
                                : 'text-slate-600 dark:text-stone-400 font-medium hover:text-slate-900 dark:hover:text-stone-100'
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
                                role="tab"
                                aria-selected={active}
                                disabled={savingIngredient}
                                onClick={() => {
                                  triggerHaptic('selection');
                                  setEditingIngredient((prev) =>
                                    prev ? { ...prev, groupName: grp } : prev
                                  );
                                }}
                                className={`min-h-[34px] px-2.5 py-1 rounded-[10px] text-[11.5px] inline-flex items-center gap-1 whitespace-nowrap transition-all ${
                                  active
                                    ? 'bg-white dark:bg-spesa-card text-amber-800 dark:text-amber-200 font-semibold shadow-2xs'
                                    : 'text-slate-600 dark:text-stone-400 font-medium hover:text-slate-900 dark:hover:text-stone-100'
                                }`}
                              >
                                <ChefHat className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                                <span>{grp}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      !creatingEditGroup && (
                        <button
                          type="button"
                          disabled={savingIngredient}
                          onClick={() => {
                            triggerHaptic('selection');
                            setCreatingEditGroup(true);
                          }}
                          className="w-full min-h-[42px] px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-white/60 dark:hover:bg-white/[0.03] transition-colors"
                        >
                          <span className="text-xs text-slate-500 dark:text-stone-400">
                            Nessun gruppo attivo · sta in{' '}
                            <span className="font-semibold text-slate-700 dark:text-stone-200">
                              Resto della ricetta
                            </span>
                          </span>
                          <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 shrink-0">
                            Crea gruppo
                          </span>
                        </button>
                      )
                    )}

                    {creatingEditGroup && (
                      <div className="p-2.5 space-y-2 border-t border-slate-200/80 dark:border-spesa-border bg-white/65 dark:bg-spesa-card/45">
                        <div className="flex items-center gap-1.5">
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
                            placeholder="Nome gruppo (es. Besciamella, Ragù)..."
                            aria-label="Nuovo gruppo ingrediente"
                            className="flex-1 min-w-0 min-h-[38px] sm:min-h-[34px] px-3 py-1 text-base sm:text-xs bg-slate-50/85 dark:bg-spesa-canvas/75 border border-slate-200 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 placeholder:text-slate-400 dark:placeholder:text-stone-500 focus:outline-none focus:bg-white dark:focus:bg-spesa-card focus:border-amber-500 transition-colors"
                          />
                          <button
                            type="button"
                            disabled={!newEditGroupDraft.trim()}
                            onClick={() => {
                              const clean = capitalizeRecipeTitle(
                                newEditGroupDraft.replace(/[\[\]]/g, '').trim()
                              ).slice(0, 50);
                              if (!clean) return;
                              triggerHaptic('selection');
                              setEditingIngredient((prev) =>
                                prev ? { ...prev, groupName: clean } : prev
                              );
                              setNewEditGroupDraft('');
                              setCreatingEditGroup(false);
                            }}
                            className="min-h-[38px] sm:min-h-[34px] px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-stone-100 dark:hover:bg-white dark:text-stone-950 text-white text-xs font-semibold shrink-0 disabled:opacity-35 transition-colors whitespace-nowrap"
                          >
                            Crea
                          </button>
                        </div>

                        {(() => {
                          const availablePresets = INGREDIENT_GROUP_PRESETS.filter(
                            (preset) =>
                              !allGroups.some(
                                (g) => g.toLowerCase() === preset.toLowerCase()
                              )
                          );
                          if (availablePresets.length === 0) return null;
                          return (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[11px] font-medium text-slate-400 dark:text-stone-500 mr-0.5">
                                Rapidi:
                              </span>
                              {availablePresets.map((preset) => (
                                <button
                                  key={`edit-preset-${preset}`}
                                  type="button"
                                  onClick={() => {
                                    triggerHaptic('selection');
                                    setEditingIngredient((prev) =>
                                      prev ? { ...prev, groupName: preset } : prev
                                    );
                                    setNewEditGroupDraft('');
                                    setCreatingEditGroup(false);
                                  }}
                                  className="min-h-[28px] px-2.5 py-0.5 rounded-lg bg-slate-100/90 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/[0.08] text-[11px] font-semibold text-slate-700 dark:text-stone-200 hover:text-amber-700 dark:hover:text-amber-300 hover:border-amber-300 transition-colors whitespace-nowrap"
                                >
                                  + {preset}
                                </button>
                              ))}
                            </div>
                          );
                        })()}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Tactile Action Row (identical to Spesa & Modifica ricetta) */}
              <div className="pt-1.5 flex items-center gap-2">
                <button
                  type="button"
                  disabled={savingIngredient}
                  onClick={() => void handleRemoveEditedIngredient()}
                  className="min-h-[44px] sm:min-h-[40px] px-4 py-2 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200/90 dark:border-spesa-border bg-slate-50/70 hover:bg-rose-50/80 hover:border-rose-200/80 dark:bg-white/[0.04] dark:hover:bg-rose-500/10 dark:hover:border-rose-500/30 text-xs font-semibold text-rose-600 dark:text-rose-400 whitespace-nowrap shrink-0 disabled:opacity-50 active:scale-[0.98] transition-all"
                >
                  <Trash2 className="w-4 h-4 shrink-0" />
                  <span>Elimina</span>
                </button>

                <button
                  type="submit"
                  disabled={savingIngredient || !editingIngredient.titleValue.trim()}
                  className={`flex-1 min-h-[44px] sm:min-h-[40px] px-4 py-2 inline-flex items-center justify-center gap-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                    savingIngredient || !editingIngredient.titleValue.trim()
                      ? 'bg-slate-200/75 dark:bg-white/[0.06] text-slate-400 dark:text-stone-500 border border-slate-200/75 dark:border-white/[0.07] cursor-not-allowed'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white dark:bg-emerald-400 dark:hover:bg-emerald-300 dark:text-stone-950 border border-transparent shadow-sm shadow-emerald-600/20 active:scale-[0.98]'
                  }`}
                >
                  {savingIngredient ? (
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  ) : (
                    <Check className="w-4 h-4 shrink-0" />
                  )}
                  <span>{savingIngredient ? 'Salvataggio...' : 'Salva modifiche'}</span>
                </button>
              </div>
            </div>
          </SwipeableSheet>
        )}

      {/* Web / Google Images Search Sheet (z-[98]) */}
      {imageSearchTarget && (
        <SwipeableSheet
          portal
          mobileBreakpoint="sm"
          disabled={Boolean(importingImageId)}
          onDismiss={() => {
            if (!importingImageId) {
              setImageSearchTarget(null);
            }
          }}
          backdropClassName="fixed inset-0 z-[98] bg-slate-950/55 dark:bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          sheetClassName="w-full sm:max-w-2xl max-h-[min(90dvh,100%)] flex flex-col bg-white/95 dark:bg-spesa-card/95 backdrop-blur-xl border-x border-t border-b-0 sm:border border-slate-200 dark:border-spesa-border-strong rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden animate-sheet-slide-up"
          ariaLabel="Cerca immagine su Google Immagini"
        >
          <div data-sheet-drag-handle="true" className="shrink-0 select-none">
            <div className="w-10 h-1 bg-slate-300 dark:bg-spesa-control rounded-full mx-auto sm:hidden pointer-events-none mt-2" />
            <div className="px-4 sm:px-5 pt-3 pb-2.5 border-b border-slate-200/80 dark:border-spesa-border flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-base font-bold text-slate-900 dark:text-stone-50 truncate">
                  Cerca su Google Immagini
                </h2>
                <p className="text-[11px] font-medium text-slate-500 dark:text-stone-400 truncate">
                  Tocca una foto per applicarla alla ricetta
                </p>
              </div>
              <button
                type="button"
                disabled={Boolean(importingImageId)}
                aria-label="Chiudi ricerca immagini"
                onClick={() => setImageSearchTarget(null)}
                className="min-w-[40px] min-h-[40px] sm:min-w-[34px] sm:min-h-[34px] -mr-1 inline-flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-stone-100 hover:bg-slate-100 dark:hover:bg-white/[0.06] disabled:opacity-40 transition-colors"
              >
                <X className="w-5 h-5 sm:w-4 sm:h-4" />
              </button>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runWebImageSearch(imageSearchQuery);
            }}
            className="px-4 sm:px-5 py-2.5 border-b border-slate-200/70 dark:border-spesa-border bg-slate-50/75 dark:bg-spesa-canvas/60 flex items-center gap-2 shrink-0"
          >
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 dark:text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={imageSearchInputRef}
                type="search"
                enterKeyHint="search"
                maxLength={140}
                value={imageSearchQuery}
                onChange={(e) => setImageSearchQuery(e.target.value)}
                placeholder="Es. crostata, lasagna, tiramisù..."
                aria-label="Cerca immagine ricetta"
                className="w-full min-h-[42px] sm:min-h-[38px] pl-9 pr-8 py-1.5 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-base sm:text-xs font-medium text-slate-900 dark:text-stone-100 placeholder:text-slate-400 dark:placeholder:text-stone-500 focus:outline-none focus:border-amber-500 transition-colors"
              />
              {imageSearchQuery && (
                <button
                  type="button"
                  aria-label="Svuota ricerca"
                  onClick={() => {
                    setImageSearchQuery('');
                    imageSearchInputRef.current?.focus();
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full inline-flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-stone-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={imageSearchLoading || !imageSearchQuery.trim()}
              className="min-h-[42px] sm:min-h-[38px] px-4 rounded-xl bg-amber-600 hover:bg-amber-700 dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-stone-950 text-xs font-semibold shrink-0 disabled:opacity-45 inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              {imageSearchLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Search className="w-3.5 h-3.5" />
              )}
              <span>Cerca</span>
            </button>
          </form>

          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-3">
            {imageSearchError && (
              <div
                role="alert"
                className="px-3.5 py-2.5 rounded-xl border border-rose-200 dark:border-rose-500/35 bg-rose-50 dark:bg-rose-500/15 text-xs text-rose-800 dark:text-rose-200 flex items-center justify-between gap-2"
              >
                <span className="font-medium">{imageSearchError}</span>
                {imageSearchQuery.trim() && !imageSearchLoading && (
                  <button
                    type="button"
                    onClick={() => void runWebImageSearch(imageSearchQuery)}
                    className="px-2.5 py-1 rounded-lg bg-white/80 dark:bg-black/25 text-xs font-semibold shrink-0 hover:bg-white transition-colors"
                  >
                    Riprova
                  </button>
                )}
              </div>
            )}

            {imageSearchLoading ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {Array.from({ length: 9 }).map((_, idx) => (
                  <div
                    key={`img-skel-${idx}`}
                    className="aspect-[4/3] rounded-2xl bg-slate-100 dark:bg-white/[0.06] animate-pulse"
                  />
                ))}
              </div>
            ) : (
              (() => {
                const visibleItems = imageSearchResults.filter((it) => !brokenImageIds[it.id]);
                if (visibleItems.length === 0 && !imageSearchError) {
                  return (
                    <div className="py-10 text-center space-y-2 text-xs text-slate-500 dark:text-stone-400">
                      <p>Scrivi il nome del piatto e premi Cerca per vedere le immagini.</p>
                    </div>
                  );
                }
                return (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {visibleItems.map((item) => {
                      const isImportingThis = importingImageId === item.id;
                      const displaySrc = usedFallbackThumbIds[item.id]
                        ? item.imageUrl
                        : item.thumbnailUrl || item.imageUrl;

                      return (
                        <button
                          key={item.id}
                          type="button"
                          disabled={Boolean(importingImageId)}
                          onClick={() => void handleSelectWebImage(item)}
                          aria-label={`Seleziona immagine: ${item.title}`}
                          className="group relative aspect-[4/3] rounded-2xl overflow-hidden bg-slate-100 dark:bg-spesa-canvas border border-slate-200/90 dark:border-spesa-border hover:border-amber-400 dark:hover:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-500/50 active:scale-[0.98] transition-all disabled:opacity-75"
                        >
                          <img
                            src={displaySrc}
                            alt={item.title}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            onError={() => {
                              if (!usedFallbackThumbIds[item.id] && item.imageUrl !== displaySrc) {
                                setUsedFallbackThumbIds((prev) => ({ ...prev, [item.id]: true }));
                              } else {
                                setBrokenImageIds((prev) => ({ ...prev, [item.id]: true }));
                              }
                            }}
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                          />
                          {item.sourceDomain && (
                            <span className="absolute inset-x-0 bottom-0 px-2 py-1 bg-gradient-to-t from-black/75 via-black/40 to-transparent text-left text-[10px] font-medium text-white/95 truncate">
                              {item.sourceDomain}
                            </span>
                          )}
                          {isImportingThis && (
                            <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-[1px] flex flex-col items-center justify-center gap-1.5 text-white">
                              <Loader2 className="w-5 h-5 animate-spin" />
                              <span className="text-[11px] font-semibold">Importazione...</span>
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                );
              })()
            )}
          </div>

          {imageSearchGoogleUrl && (
            <div className="px-4 sm:px-5 py-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-2.5 border-t border-slate-200/80 dark:border-spesa-border bg-slate-50/85 dark:bg-spesa-canvas/75 flex items-center justify-between gap-2 shrink-0 text-[11px]">
              <span className="text-slate-500 dark:text-stone-400 truncate">
                Vuoi sfogliare direttamente su Google?
              </span>
              <a
                href={imageSearchGoogleUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-300 hover:underline shrink-0"
              >
                <span>Apri Google Immagini</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}
        </SwipeableSheet>
      )}
    </div>
  );
}
