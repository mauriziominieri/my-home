import {
  HomeArticleRecord,
  RecipeAuthor,
  RecipeCategory,
  RecipeRecord,
} from '../types/home';

export const SYSTEM_ROOM_RECIPES = '__ricette__';

export const RECIPE_CATEGORIES: readonly RecipeCategory[] = [
  'Primi',
  'Secondi',
  'Contorni',
  'Antipasti & Salse',
  'Pane & Lievitati',
  'Dolci',
  'Altro',
] as const;

export const RECIPE_AUTHORS: readonly RecipeAuthor[] = [
  'Maurizio',
  'Roberta',
  'Entrambi',
] as const;

const ROBERTA_EMAIL = 'dellangeloroberta@gmail.com';
const MAURIZIO_EMAIL = 'mauminieri@gmail.com';

export function resolveDefaultRecipeAuthor(email?: string | null): RecipeAuthor {
  const norm = (email || '').trim().toLowerCase();
  if (norm === ROBERTA_EMAIL) return 'Roberta';
  if (norm === MAURIZIO_EMAIL) return 'Maurizio';
  return 'Entrambi';
}

export function normalizeRecipeCategory(raw?: string | null): RecipeCategory {
  const val = (raw || '').trim();
  if ((RECIPE_CATEGORIES as readonly string[]).includes(val)) {
    return val as RecipeCategory;
  }
  return 'Altro';
}

export function normalizeRecipeAuthor(raw?: string | null): RecipeAuthor {
  const val = (raw || '').trim();
  if ((RECIPE_AUTHORS as readonly string[]).includes(val)) {
    return val as RecipeAuthor;
  }
  return 'Entrambi';
}

export function capitalizeRecipeTitle(raw: string): string {
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (!trimmed) return '';
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

export function sanitizeRecipeLinkUrl(raw?: string | null): string | undefined {
  const trimmed = (raw || '').trim();
  if (!trimmed) return undefined;
  const candidate =
    /^https?:\/\//i.test(trimmed)
      ? trimmed
      : /^[a-z0-9.-]+\.[a-z]{2,}(?:\/.*)?$/i.test(trimmed)
        ? `https://${trimmed}`
        : '';
  if (!candidate) return undefined;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return undefined;
    }
    return parsed.toString().slice(0, 600);
  } catch {
    return undefined;
  }
}

export function formatRecipeLinkHost(rawUrl?: string): string {
  if (!rawUrl) return '';
  try {
    const parsed = new URL(rawUrl);
    return parsed.hostname.replace(/^www\./i, '');
  } catch {
    return rawUrl;
  }
}

export function normalizeIngredientsList(input: string[] | string): string[] {
  const lines = Array.isArray(input) ? input : input.split(/\r?\n/);
  const cleaned: string[] = [];
  for (const line of lines) {
    const item = line.replace(/^[\s\-•*·]+/, '').trim();
    if (!item) continue;
    cleaned.push(item.slice(0, 140));
    if (cleaned.length >= 80) break;
  }
  return cleaned;
}

function sanitizeOptionalMinutes(raw: unknown): number | undefined {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return undefined;
  const rounded = Math.round(raw);
  if (rounded <= 0) return undefined;
  return Math.min(2880, rounded);
}

export function getRecipeTotalMinutes(
  recipe: Pick<RecipeRecord, 'prepMinutes' | 'cookMinutes'>
): number | undefined {
  const prep = recipe.prepMinutes || 0;
  const cook = recipe.cookMinutes || 0;
  const total = prep + cook;
  return total > 0 ? total : undefined;
}

export function formatMinutesLabel(minutes?: number): string {
  if (!minutes || minutes <= 0) return '';
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h} h ${m} min` : `${h} h`;
}

export function buildRecipePhotoFileKey(recipeIdOrSeed?: string): string {
  const safeSeed = (recipeIdOrSeed || '')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 28);
  const rand = Math.random().toString(36).slice(2, 7);
  const ts = Date.now().toString(36);
  return `recipe_photo_${safeSeed || 'item'}_${ts}_${rand}`.slice(0, 76);
}

export function articleToRecipe(article: HomeArticleRecord): RecipeRecord {
  if (article.manualExtractText) {
    try {
      const parsed = JSON.parse(article.manualExtractText) as Partial<RecipeRecord>;
      const title =
        capitalizeRecipeTitle(parsed.title || article.name || 'Ricetta') || 'Ricetta';
      const ingredients = Array.isArray(parsed.ingredients)
        ? normalizeIngredientsList(parsed.ingredients.map((v) => String(v ?? '')))
        : [];
      const preparation = typeof parsed.preparation === 'string' ? parsed.preparation.trim() : '';
      return {
        id: article.id,
        title,
        category: normalizeRecipeCategory(parsed.category || article.model),
        author: normalizeRecipeAuthor(parsed.author || article.brand),
        servings:
          typeof parsed.servings === 'string' && parsed.servings.trim()
            ? parsed.servings.trim().slice(0, 40)
            : undefined,
        prepMinutes: sanitizeOptionalMinutes(parsed.prepMinutes),
        cookMinutes: sanitizeOptionalMinutes(parsed.cookMinutes),
        ingredients,
        preparation,
        linkUrl: sanitizeRecipeLinkUrl(parsed.linkUrl),
        photoFileKey:
          typeof parsed.photoFileKey === 'string' && /^[a-zA-Z0-9_-]+$/.test(parsed.photoFileKey)
            ? parsed.photoFileKey
            : undefined,
        photoFileName:
          typeof parsed.photoFileName === 'string' && parsed.photoFileName.trim()
            ? parsed.photoFileName.trim().slice(0, 120)
            : undefined,
        photoFileMime:
          typeof parsed.photoFileMime === 'string' && parsed.photoFileMime.trim()
            ? parsed.photoFileMime.trim().slice(0, 60)
            : undefined,
        favorite: typeof parsed.favorite === 'boolean' ? parsed.favorite : Boolean(article.familyWarranty),
        notes:
          typeof parsed.notes === 'string' && parsed.notes.trim()
            ? parsed.notes.trim().slice(0, 400)
            : article.notes?.trim() || undefined,
        updatedAt:
          typeof parsed.updatedAt === 'string' && parsed.updatedAt.trim()
            ? parsed.updatedAt.trim().slice(0, 20)
            : article.purchaseDate?.trim() || undefined,
      };
    } catch {
      // fall through to article metadata fallback
    }
  }

  return {
    id: article.id,
    title: capitalizeRecipeTitle(article.name || 'Ricetta') || 'Ricetta',
    category: normalizeRecipeCategory(article.model),
    author: normalizeRecipeAuthor(article.brand),
    ingredients: [],
    preparation: '',
    favorite: Boolean(article.familyWarranty),
    notes: article.notes?.trim() || undefined,
    updatedAt: article.purchaseDate?.trim() || undefined,
  };
}

export function recipeToArticlePayload(
  recipe: Omit<RecipeRecord, 'id'>
): Omit<HomeArticleRecord, 'id'> {
  const cleanTitle = capitalizeRecipeTitle(recipe.title || 'Ricetta').slice(0, 140) || 'Ricetta';
  const cleanCategory = normalizeRecipeCategory(recipe.category);
  const cleanAuthor = normalizeRecipeAuthor(recipe.author);
  const cleanServings = recipe.servings?.trim().slice(0, 40) || undefined;
  const prepMinutes = sanitizeOptionalMinutes(recipe.prepMinutes);
  const cookMinutes = sanitizeOptionalMinutes(recipe.cookMinutes);
  const ingredients = normalizeIngredientsList(recipe.ingredients);
  let preparation = (recipe.preparation || '').trim().slice(0, 9_500);
  const linkUrl = sanitizeRecipeLinkUrl(recipe.linkUrl);
  const cleanNotes = recipe.notes?.trim().slice(0, 400) || undefined;
  const updatedAt =
    recipe.updatedAt?.trim().slice(0, 20) || new Date().toISOString().slice(0, 10);
  const photoFileKey =
    recipe.photoFileKey && /^[a-zA-Z0-9_-]+$/.test(recipe.photoFileKey)
      ? recipe.photoFileKey.slice(0, 80)
      : undefined;
  const photoFileName = photoFileKey
    ? recipe.photoFileName?.trim().slice(0, 120) || undefined
    : undefined;
  const photoFileMime = photoFileKey
    ? recipe.photoFileMime?.trim().slice(0, 60) || undefined
    : undefined;

  const buildEnvelope = (prepText: string, ingList: string[], notesText?: string) => ({
    title: cleanTitle,
    category: cleanCategory,
    author: cleanAuthor,
    ...(cleanServings ? { servings: cleanServings } : {}),
    ...(prepMinutes ? { prepMinutes } : {}),
    ...(cookMinutes ? { cookMinutes } : {}),
    ingredients: ingList,
    preparation: prepText,
    ...(linkUrl ? { linkUrl } : {}),
    ...(photoFileKey ? { photoFileKey } : {}),
    ...(photoFileName ? { photoFileName } : {}),
    ...(photoFileMime ? { photoFileMime } : {}),
    favorite: Boolean(recipe.favorite),
    ...(notesText ? { notes: notesText } : {}),
    updatedAt,
  });

  let serialized = JSON.stringify(buildEnvelope(preparation, ingredients, cleanNotes));
  if (serialized.length > 11_800) {
    const excess = serialized.length - 11_600;
    preparation = preparation.slice(0, Math.max(0, preparation.length - excess)).trim();
    serialized = JSON.stringify(buildEnvelope(preparation, ingredients, cleanNotes));
  }
  if (serialized.length > 11_950) {
    const trimmedIng = ingredients.slice(0, 40).map((s) => s.slice(0, 80));
    preparation = preparation.slice(0, 4_000).trim();
    serialized = JSON.stringify(buildEnvelope(preparation, trimmedIng, cleanNotes?.slice(0, 180)));
  }

  const totalMinutes = (prepMinutes || 0) + (cookMinutes || 0);
  const specsParts = [
    `ING:${ingredients.length}`,
    totalMinutes > 0 ? `MIN:${totalMinutes}` : '',
    cleanServings ? `POR:${cleanServings}` : '',
    photoFileKey ? 'IMG:1' : '',
    linkUrl ? 'LNK:1' : '',
  ].filter(Boolean);

  return {
    name: cleanTitle.slice(0, 80) || 'Ricetta',
    brand: cleanAuthor.slice(0, 60),
    model: cleanCategory.slice(0, 80),
    category: 'altro',
    room: SYSTEM_ROOM_RECIPES,
    familyWarranty: Boolean(recipe.favorite),
    purchaseDate: updatedAt,
    serialNumber: cleanServings?.slice(0, 80) || undefined,
    specs: specsParts.join('|').slice(0, 240) || undefined,
    notes: cleanNotes?.slice(0, 240) || undefined,
    manualExtractText: serialized,
  };
}
