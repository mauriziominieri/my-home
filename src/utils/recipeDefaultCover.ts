import { useEffect, useMemo, useState } from 'react';
import { RecipeCategory, RecipePhotoFraming } from '../types/home';
import { resolveApiUrl } from './apiBase';

export const DEFAULT_RECIPE_PHOTO_FRAMING: RecipePhotoFraming = {
  x: 50,
  y: 50,
  zoom: 1,
};

export interface DishPhotoCandidate {
  url: string;
  title: string;
  provider?: string;
}

const STORAGE_CACHE_KEY = 'myhome_recipe_online_covers_v8';
const HIT_TTL_MS = 14 * 24 * 60 * 60 * 1000;
const MISS_TTL_MS = 20 * 1000;
const MAX_CACHE_ENTRIES = 120;
const MAX_CACHED_CANDIDATES = 24;

interface CachedCoverEntry {
  url: string | null;
  candidates?: DishPhotoCandidate[];
  ts: number;
}

const memoryCache = new Map<string, CachedCoverEntry>();
const inFlightRequests = new Map<string, Promise<DishPhotoCandidate[]>>();
let storageLoaded = false;

function normalizeCoverLookupKey(title?: string): string {
  return (title || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’`]/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isUsableOnlinePhotoUrl(url?: string | null): boolean {
  if (!url || !url.startsWith('https://')) return false;
  const lower = url.toLowerCase();
  return !(
    lower.includes('api.openverse.org/') ||
    lower.endsWith('.svg') ||
    lower.includes('.svg/') ||
    lower.endsWith('.tif') ||
    lower.endsWith('.tiff') ||
    lower.endsWith('.gif') ||
    lower.includes('flag_of_') ||
    lower.includes('locator_') ||
    lower.includes('commons-logo') ||
    lower.includes('foodlogo') ||
    lower.includes('ambox_') ||
    lower.includes('question_book') ||
    lower.includes('nuvola_') ||
    lower.includes('map_of_')
  );
}

const NON_FOOD_TEXT_REGEX =
  /\b(?:poster|locandina|film|movie|dvd|logo|stemma|banner|vettura|train|tram|menu|receipt|storefront|exterior|selfie|portrait|car|bus|masterchef|eglise|chiesa|church|chapelle|chapel|cappella|fresque|fresco|affresc\w*|monument|funeraire|cathedral|cattedrale|basilica|san\s+giovanni\s+a\s+carbonara|di\s+nola|di\s+po|bulacan|pampanga|jollibee|kare\s*-?\s*kare|surname|building|architecture|facade|statue|painting|museum|palazzo|castello|castle|cimitero|cemetery|comune|provincia|stazione|station|list\s+of|lista\s+di)\b/i;

const FUSION_MODIFIER_REGEX =
  /\b(?:mango|matcha|oreo|durian|cr[eê]pe|gelato|ice\s+cream|brownie|donut|cocktail|martini|smoothie|frappuccino|milkshake|baileys|ramen|udon|sushi)\b/i;

const WIKI_SKIP_PAGE_REGEX =
  /disambigua|disambiguation|\blist\s+of\b|\blista\s+di\b|\bcuisine\s+of\b|\bcucina\s+(?:italiana|regionale|bolognese|napoletana|siciliana|romana|toscana|veneta|piemontese|lombarda|ligure)\b|\((?:film|album|brano|singolo|gruppo|comune|citt[aà]|libro|romanzo|serie|personaggio|azienda|videogioco|telefilm|opera|edizion[ei]|programma|song|surname)\)|\b(?:vettura|treno|locomotiv\w*|ferrovi\w*|masterchef|reality|di\s+nola|di\s+po|san\s+giovanni\s+a\s+carbonara)\b/i;

const CULINARY_SYNONYMS: Record<string, string[]> = {
  pasta: ['pasta', 'spaghetti', 'spaghettoni', 'penne', 'fusilli', 'rigatoni', 'orecchiette', 'linguine', 'linguini', 'macaroni', 'trenette', 'paccheri', 'tagliatelle', 'bucatini', 'rotini', 'farfalle', 'mezzemaniche', 'tonnarelli'],
  piselli: ['piselli', 'pea', 'peas', 'bisi'],
  zucchine: ['zucchine', 'zucchina', 'zucchini', 'courgette', 'courgettes', 'nerano'],
  zucchina: ['zucchina', 'zucchine', 'zucchini', 'courgette', 'courgettes'],
  patate: ['patate', 'patata', 'potato', 'potatoes'],
  patata: ['patata', 'patate', 'potato', 'potatoes'],
  ceci: ['ceci', 'cecio', 'chickpea', 'chickpeas'],
  fagioli: ['fagioli', 'fagiolo', 'bean', 'beans'],
  lenticchie: ['lenticchie', 'lentil', 'lentils'],
  mele: ['mele', 'mela', 'apple', 'apples'],
  mela: ['mela', 'mele', 'apple', 'apples'],
  torta: ['torta', 'cake', 'pie', 'tart', 'crostata'],
  pollo: ['pollo', 'chicken'],
  funghi: ['funghi', 'fungo', 'mushroom', 'mushrooms'],
  melanzane: ['melanzane', 'melanzana', 'eggplant', 'aubergine'],
  pomodoro: ['pomodoro', 'pomodori', 'tomato', 'tomatoes'],
  pomodori: ['pomodori', 'pomodoro', 'tomato', 'tomatoes'],
  limone: ['limone', 'limoni', 'lemon', 'lemons'],
  cioccolato: ['cioccolato', 'chocolate'],
  fragole: ['fragole', 'fragola', 'strawberry', 'strawberries'],
  carciofi: ['carciofi', 'carciofo', 'artichoke', 'artichokes'],
  vongole: ['vongole', 'clam', 'clams'],
  cozze: ['cozze', 'mussel', 'mussels'],
  gamberi: ['gamberi', 'gamberetti', 'shrimp', 'prawns'],
  salmone: ['salmone', 'salmon'],
  risotto: ['risotto', 'rice', 'riso', 'risi'],
};

const GENERIC_DISH_TOKENS = new Set(['pasta', 'torta', 'risotto', 'riso', 'zuppa', 'minestra', 'insalata']);

function countClientTokenMatches(
  titleTokens: string[],
  normWords: string[],
  normFull: string
): { matched: number; specificMatched: number } {
  let matched = 0;
  let specificMatched = 0;
  for (const tok of titleTokens) {
    const syns = CULINARY_SYNONYMS[tok] || [tok];
    const hit = syns.some((s) => (s.length <= 4 ? normWords.includes(s) : normFull.includes(s)));
    if (hit) {
      matched += 1;
      if (!GENERIC_DISH_TOKENS.has(tok)) specificMatched += 1;
    }
  }
  return { matched, specificMatched };
}

function extractCoverDedupKey(url: string): string {
  try {
    const pathname = new URL(url).pathname;
    const parts = pathname.split('/').filter(Boolean);
    const last = parts[parts.length - 1] || '';
    const prev = parts.length >= 2 ? parts[parts.length - 2] : '';
    if (last === 'thumb' && prev) return prev.toLowerCase();
    if (/^\d+px-/.test(last) && prev) return prev.toLowerCase();
    return last.replace(/^\d+px-/, '').toLowerCase();
  } catch {
    return url.toLowerCase();
  }
}

function ensureStorageCacheLoaded(): void {
  if (storageLoaded || typeof window === 'undefined') return;
  storageLoaded = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, CachedCoverEntry>;
    const now = Date.now();
    for (const [key, entry] of Object.entries(parsed)) {
      if (!entry || typeof entry.ts !== 'number') continue;
      const cleanCandidates = Array.isArray(entry.candidates)
        ? entry.candidates.filter((c) => c && typeof c.url === 'string' && isUsableOnlinePhotoUrl(c.url))
        : [];
      if (cleanCandidates.length === 0) continue;
      if (now - entry.ts > HIT_TTL_MS) continue;
      const primaryUrl =
        entry.url && isUsableOnlinePhotoUrl(entry.url)
          ? entry.url
          : cleanCandidates[0]?.url || null;
      if (!primaryUrl) continue;
      memoryCache.set(key, {
        url: primaryUrl,
        candidates: cleanCandidates,
        ts: entry.ts,
      });
    }
  } catch {
    // Ignore corrupt localStorage cache
  }
}

function persistStorageCache(): void {
  if (typeof window === 'undefined') return;
  try {
    const entries = Array.from(memoryCache.entries())
      .filter(([, v]) => Array.isArray(v.candidates) && v.candidates.length > 0 && Boolean(v.url))
      .sort((a, b) => b[1].ts - a[1].ts)
      .slice(0, MAX_CACHE_ENTRIES);
    const out: Record<string, CachedCoverEntry> = {};
    for (const [k, v] of entries) {
      out[k] = v;
    }
    window.localStorage.setItem(STORAGE_CACHE_KEY, JSON.stringify(out));
  } catch {
    // Ignore storage quota errors
  }
}

function getFreshCachedEntry(normKey: string): CachedCoverEntry | null {
  ensureStorageCacheLoaded();
  const entry = memoryCache.get(normKey);
  if (!entry) return null;
  const hasGoodBatch = Array.isArray(entry.candidates) && entry.candidates.length >= 4;
  const ttl = hasGoodBatch ? HIT_TTL_MS : MISS_TTL_MS;
  if (Date.now() - entry.ts > ttl) {
    memoryCache.delete(normKey);
    return null;
  }
  return entry;
}

export function getDefaultRecipeCover(
  _category: RecipeCategory,
  title?: string,
  _ingredients?: string[]
): string | null {
  const normKey = normalizeCoverLookupKey(title);
  if (normKey.length < 2) return null;
  const cached = getFreshCachedEntry(normKey);
  return cached?.url && isUsableOnlinePhotoUrl(cached.url) ? cached.url : null;
}

interface ScoredCandidate extends DishPhotoCandidate {
  score: number;
}

function scoreDishPhotoAspectRatio(width?: number, height?: number): number {
  if (!width || !height || width <= 0 || height <= 0) return 0;
  const ratio = width / height;
  if (ratio >= 0.8 && ratio <= 1.35) return 24;
  if ((ratio > 1.35 && ratio <= 1.75) || (ratio >= 0.7 && ratio < 0.8)) return 16;
  if (ratio > 1.75 && ratio <= 2.2) return 4;
  return -16;
}

function scoreClientPurityBonus(normLabel: string, hits: number, queryMentionsFusion: boolean): number {
  if (!normLabel) return 0;
  const words = normLabel.split(' ').filter(Boolean).length;
  if (!queryMentionsFusion && FUSION_MODIFIER_REGEX.test(normLabel)) {
    return -18;
  }
  if (words > 0 && words <= 4 && hits >= 1) {
    return 10;
  }
  return 0;
}

function getClientExtraCulinaryQueries(normKey: string, cleanTitle: string): {
  commons: string[];
  openverse: string[];
  mealdb: string[];
} {
  const commons: string[] = [];
  const openverse: string[] = [];
  const mealdb: string[] = [];

  if (/\bzucchin[ei]\b/.test(normKey) && /\bpasta|spaghett\w*|penn\w*|fusill\w*|trofi\w*/.test(normKey)) {
    commons.push('Spaghetti alla Nerano', 'pasta zucchine');
    openverse.push('pasta zucchini', 'zucchini spaghetti');
  } else if (/\bpiselli\b/.test(normKey) && /\bpasta|riso|risi\b/.test(normKey)) {
    commons.push('risi e bisi', 'pasta piselli');
    openverse.push('pasta peas');
  } else if (/\bpatate\b/.test(normKey) && /\bpasta\b/.test(normKey)) {
    commons.push('Pasta patate e provola', 'pasta e patate');
    openverse.push('pasta potatoes');
  } else if (/\btorta\s+(?:di\s+|alle\s+)?mele\b/.test(normKey)) {
    commons.push('Torta di mele');
    openverse.push('apple cake', 'apple pie');
    mealdb.push('apple');
  } else if (/\bcarbonara\b/.test(normKey)) {
    openverse.push('pasta carbonara', 'spaghetti carbonara');
    mealdb.push('carbonara');
  } else if (/\bamatriciana\b/.test(normKey)) {
    commons.push("Pasta all'amatriciana");
    openverse.push('amatriciana', 'pasta amatriciana');
  } else if (/\bcacio\s+e\s+pepe\b/.test(normKey)) {
    openverse.push('cacio e pepe', 'cacio e pepe pasta');
  } else if (/\btiramisu\b/.test(normKey)) {
    openverse.push('tiramisu', 'tiramisu dessert');
  } else if (/\blasagn[ae]\b/.test(normKey)) {
    openverse.push('lasagna', 'lasagna pasta');
    mealdb.push('lasagne');
  } else if (/\bcannol[oi]\b/.test(normKey)) {
    openverse.push('cannoli', 'cannoli siciliani');
  } else if (/\bcheesecake\b/.test(normKey)) {
    openverse.push('cheesecake', 'cheesecake dessert');
    mealdb.push('cheesecake');
  }

  if (mealdb.length === 0 && normKey.length >= 3) {
    mealdb.push(cleanTitle);
  }
  return { commons, openverse, mealdb };
}

async function fetchWikipediaPhotoCandidate(
  query: string,
  lang: 'it' | 'en',
  titleTokens: string[],
  queryMentionsFusion: boolean
): Promise<ScoredCandidate[]> {
  try {
    const sRes = await fetch(
      `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
        query
      )}&srlimit=5&utf8=1&format=json&origin=*`,
      { signal: AbortSignal.timeout(4500) }
    );
    if (!sRes.ok) return [];
    const sJson = (await sRes.json()) as {
      query?: { search?: { title?: string }[] };
    };
    const candidateTitles = (sJson.query?.search || [])
      .map((item) => item.title?.trim() || '')
      .filter((t) => t && !WIKI_SKIP_PAGE_REGEX.test(t))
      .slice(0, 2);
    if (candidateTitles.length === 0) return [];

    const [pRes, gRes] = await Promise.all([
      fetch(
        `https://${lang}.wikipedia.org/w/api.php?action=query&prop=pageimages&pithumbsize=800&titles=${encodeURIComponent(
          candidateTitles.join('|')
        )}&format=json&origin=*`,
        { signal: AbortSignal.timeout(4500) }
      ).catch(() => null),
      fetch(
        `https://${lang}.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(
          candidateTitles[0]
        )}&generator=images&gimlimit=18&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=800&format=json&origin=*`,
        { signal: AbortSignal.timeout(4500) }
      ).catch(() => null),
    ]);

    const out: ScoredCandidate[] = [];
    if (pRes?.ok) {
      const pJson = (await pRes.json()) as {
        query?: {
          pages?: Record<
            string,
            { title?: string; thumbnail?: { source?: string; width?: number; height?: number } }
          >;
        };
      };
      for (const page of Object.values(pJson.query?.pages || {})) {
        const thumb = page?.thumbnail;
        const url = thumb?.source || '';
        if (!url || !isUsableOnlinePhotoUrl(url)) continue;
        const label = page.title || candidateTitles[0];
        const normTitle = normalizeCoverLookupKey(label);
        const hits = titleTokens.filter((tok) => normTitle.includes(tok)).length;
        const baseBoost = lang === 'it' ? 40 : 30;
        out.push({
          url,
          title: label,
          provider: `wikipedia-${lang}`,
          score:
            baseBoost +
            hits * 10 +
            scoreDishPhotoAspectRatio(thumb?.width, thumb?.height) +
            scoreClientPurityBonus(normTitle, hits, queryMentionsFusion),
        });
      }
    }

    if (gRes?.ok) {
      const gJson = (await gRes.json()) as {
        query?: {
          pages?: Record<
            string,
            {
              title?: string;
              imageinfo?: Array<{
                url?: string;
                thumburl?: string;
                mime?: string;
                width?: number;
                height?: number;
              }>;
            }
          >;
        };
      };
      const hasSpecificTokens = titleTokens.some((t) => !GENERIC_DISH_TOKENS.has(t));
      for (const page of Object.values(gJson.query?.pages || {})) {
        const info = page.imageinfo?.[0];
        if (!info) continue;
        const mime = (info.mime || '').toLowerCase();
        if (mime !== 'image/jpeg' && mime !== 'image/png' && mime !== 'image/webp') continue;
        if ((info.width || 0) < 300 || (info.height || 0) < 200) continue;
        const url = info.thumburl || info.url || '';
        if (!url || !isUsableOnlinePhotoUrl(url)) continue;
        const rawTitle = (page.title || '').replace(/^File:/i, '').replace(/\.[^.]+$/, '');
        if (NON_FOOD_TEXT_REGEX.test(rawTitle)) continue;
        const normLabel = normalizeCoverLookupKey(rawTitle);
        const matchInfo = countClientTokenMatches(
          titleTokens,
          normLabel.split(' ').filter(Boolean),
          normLabel
        );
        if (titleTokens.length > 0) {
          if (matchInfo.matched === 0) continue;
          if (hasSpecificTokens && matchInfo.specificMatched === 0) continue;
        }
        out.push({
          url,
          title: rawTitle || query,
          provider: `wikipedia-${lang}`,
          score:
            (lang === 'it' ? 36 : 32) +
            matchInfo.matched * 10 +
            scoreDishPhotoAspectRatio(info.width, info.height) +
            scoreClientPurityBonus(normLabel, matchInfo.matched, queryMentionsFusion),
        });
      }
    }

    return out;
  } catch {
    return [];
  }
}

async function fetchCommonsCategoryCandidates(
  queries: string[],
  titleTokens: string[],
  queryMentionsFusion: boolean
): Promise<ScoredCandidate[]> {
  try {
    const pickedCats = new Set<string>();
    await Promise.all(
      queries.slice(0, 2).map(async (q) => {
        try {
          const res = await fetch(
            `https://commons.wikimedia.org/w/api.php?action=query&list=search&srnamespace=14&srsearch=${encodeURIComponent(
              q
            )}&srlimit=6&format=json&origin=*`,
            { signal: AbortSignal.timeout(4500) }
          );
          if (!res.ok) return;
          const json = (await res.json()) as {
            query?: { search?: { title?: string }[] };
          };
          const ranked = (json.query?.search || [])
            .map((s) => s.title?.trim() || '')
            .filter((catTitle) => {
              if (!catTitle || NON_FOOD_TEXT_REGEX.test(catTitle)) return false;
              if (/\((?:surname|genus|species|municipality|comune)\)/i.test(catTitle)) return false;
              const norm = normalizeCoverLookupKey(catTitle);
              return titleTokens.length === 0 || titleTokens.some((tok) => norm.includes(tok));
            })
            .sort((a, b) => {
              const na = normalizeCoverLookupKey(a);
              const nb = normalizeCoverLookupKey(b);
              const ha = titleTokens.filter((t) => na.includes(t)).length;
              const hb = titleTokens.filter((t) => nb.includes(t)).length;
              return hb - ha || a.length - b.length;
            });
          for (const cat of ranked.slice(0, 2)) pickedCats.add(cat);
        } catch {
          // ignore
        }
      })
    );

    if (pickedCats.size === 0) return [];

    const out: ScoredCandidate[] = [];
    await Promise.all(
      Array.from(pickedCats)
        .slice(0, 2)
        .map(async (catTitle) => {
          try {
            const cRes = await fetch(
              `https://commons.wikimedia.org/w/api.php?action=query&generator=categorymembers&gcmtitle=${encodeURIComponent(
                catTitle
              )}&gcmtype=file&gcmlimit=24&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=760&format=json&origin=*`,
              { signal: AbortSignal.timeout(4500) }
            );
            if (!cRes.ok) return;
            const cJson = (await cRes.json()) as {
              query?: {
                pages?: Record<
                  string,
                  {
                    title?: string;
                    imageinfo?: Array<{
                      url?: string;
                      thumburl?: string;
                      mime?: string;
                      width?: number;
                      height?: number;
                    }>;
                  }
                >;
              };
            };
            for (const page of Object.values(cJson.query?.pages || {})) {
              const info = page.imageinfo?.[0];
              if (!info) continue;
              const mime = (info.mime || '').toLowerCase();
              if (mime !== 'image/jpeg' && mime !== 'image/png' && mime !== 'image/webp') continue;
              if ((info.width || 0) < 300 || (info.height || 0) < 200) continue;
              const url = info.thumburl || info.url || '';
              if (!url || !isUsableOnlinePhotoUrl(url)) continue;
              const rawTitle = (page.title || '').replace(/^File:/i, '').replace(/\.[^.]+$/, '');
              if (NON_FOOD_TEXT_REGEX.test(rawTitle)) continue;
              const label = normalizeCoverLookupKey(rawTitle);
              const hits = titleTokens.filter((tok) => label.includes(tok)).length;
              out.push({
                url,
                title: rawTitle || catTitle.replace(/^Category:/i, ''),
                provider: 'wikimedia',
                score:
                  38 +
                  hits * 10 +
                  scoreDishPhotoAspectRatio(info.width, info.height) +
                  scoreClientPurityBonus(label, hits, queryMentionsFusion),
              });
            }
          } catch {
            // ignore
          }
        })
    );
    return out;
  } catch {
    return [];
  }
}

async function fetchCommonsPhotoCandidates(
  query: string,
  titleTokens: string[],
  queryMentionsFusion: boolean
): Promise<ScoredCandidate[]> {
  try {
    const cRes = await fetch(
      `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
        `${query} filetype:bitmap`
      )}&gsrlimit=18&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=760&format=json&origin=*`,
      { signal: AbortSignal.timeout(4500) }
    );
    if (!cRes.ok) return [];
    const cJson = (await cRes.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            title?: string;
            imageinfo?: Array<{
              url?: string;
              thumburl?: string;
              mime?: string;
              width?: number;
              height?: number;
            }>;
          }
        >;
      };
    };

    const out: ScoredCandidate[] = [];
    for (const page of Object.values(cJson.query?.pages || {})) {
      const info = page.imageinfo?.[0];
      if (!info) continue;
      const mime = (info.mime || '').toLowerCase();
      if (mime !== 'image/jpeg' && mime !== 'image/png' && mime !== 'image/webp') continue;
      if ((info.width || 0) < 280 || (info.height || 0) < 180) continue;
      const url = info.thumburl || info.url || '';
      if (!url || !isUsableOnlinePhotoUrl(url)) continue;
      const rawTitle = (page.title || '').replace(/^File:/i, '').replace(/\.[^.]+$/, '');
      if (NON_FOOD_TEXT_REGEX.test(rawTitle)) continue;
      const label = normalizeCoverLookupKey(rawTitle);
      const hits = titleTokens.filter((tok) => label.includes(tok)).length;
      if (titleTokens.length > 0 && hits === 0) continue;
      out.push({
        url,
        title: rawTitle || query,
        provider: 'wikimedia',
        score:
          30 +
          hits * 10 +
          scoreDishPhotoAspectRatio(info.width, info.height) +
          scoreClientPurityBonus(label, hits, queryMentionsFusion),
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchTheMealDbCandidates(
  query: string,
  titleTokens: string[]
): Promise<ScoredCandidate[]> {
  try {
    const res = await fetch(
      `https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(query)}`,
      { signal: AbortSignal.timeout(4000) }
    );
    if (!res.ok) return [];
    const json = (await res.json()) as {
      meals?: Array<{ strMeal?: string; strMealThumb?: string }>;
    };
    const out: ScoredCandidate[] = [];
    for (const meal of json.meals || []) {
      const thumb = meal.strMealThumb || '';
      if (!thumb || !isUsableOnlinePhotoUrl(thumb)) continue;
      const label = meal.strMeal || query;
      const norm = normalizeCoverLookupKey(label);
      const hits = titleTokens.filter((tok) => norm.includes(tok)).length;
      out.push({
        url: thumb,
        title: label,
        provider: 'themealdb',
        score: 36 + hits * 10 + 24,
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchOpenversePhotoCandidates(
  query: string,
  titleTokens: string[],
  queryMentionsFusion: boolean
): Promise<ScoredCandidate[]> {
  try {
    const res = await fetch(
      `https://api.openverse.org/v1/images/?q=${encodeURIComponent(
        query
      )}&category=photograph&mature=false&page_size=20`,
      { signal: AbortSignal.timeout(4800) }
    );
    if (!res.ok) return [];
    const json = (await res.json()) as {
      results?: Array<{
        id?: string;
        title?: string;
        provider?: string;
        width?: number;
        height?: number;
        url?: string;
        tags?: Array<{ name?: string }>;
      }>;
    };

    const hasSpecificTokens = titleTokens.some((t) => !GENERIC_DISH_TOKENS.has(t));
    const out: ScoredCandidate[] = [];
    for (const item of json.results || []) {
      const directUrl = item.url || '';
      if (!directUrl || !isUsableOnlinePhotoUrl(directUrl)) continue;
      if ((item.width || 0) < 420 || (item.height || 0) < 300) continue;

      const rawLabel = item.title || '';
      const tagNames = (item.tags || []).map((t) => t.name || '').join(' ');
      const normLabel = normalizeCoverLookupKey(`${rawLabel} ${tagNames}`);
      if (NON_FOOD_TEXT_REGEX.test(normLabel)) continue;

      const normTitleOnly = normalizeCoverLookupKey(rawLabel);
      const titleMatch = countClientTokenMatches(
        titleTokens,
        normTitleOnly.split(' ').filter(Boolean),
        normTitleOnly
      );
      const combinedMatch = countClientTokenMatches(
        titleTokens,
        normLabel.split(' ').filter(Boolean),
        normLabel
      );
      if (titleTokens.length > 0) {
        if (combinedMatch.matched === 0) continue;
        if (hasSpecificTokens && combinedMatch.specificMatched === 0 && titleMatch.specificMatched === 0) {
          continue;
        }
      }

      const provider = (item.provider || '').toLowerCase();
      if (provider === 'wikimedia' || directUrl.includes('wikimedia.org')) continue;
      const providerBoost =
        provider === 'stocksnap' || provider === 'wordpress'
          ? 36
          : provider === 'flickr'
            ? 30
            : 22;
      out.push({
        url: directUrl,
        title: rawLabel || query,
        provider: provider || 'openverse',
        score:
          14 +
          providerBoost +
          titleMatch.matched * 10 +
          Math.max(0, combinedMatch.matched - titleMatch.matched) * 6 +
          scoreDishPhotoAspectRatio(item.width, item.height) +
          scoreClientPurityBonus(normTitleOnly, titleMatch.matched, queryMentionsFusion),
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchBackendPhotoCandidates(
  cleanTitle: string,
  forceRefresh = false
): Promise<DishPhotoCandidate[]> {
  const endpoint = resolveApiUrl('/api/recipes/find-photo');
  if (!endpoint) return [];
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: cleanTitle, listOnly: true, forceRefresh }),
      signal: AbortSignal.timeout(14000),
    });
    const data = (await res.json().catch(() => null)) as {
      ok?: boolean;
      candidates?: Array<{ url?: string; title?: string }>;
    } | null;
    if (!res.ok || !data?.ok || !Array.isArray(data.candidates)) return [];
    const deduped: DishPhotoCandidate[] = [];
    const seen = new Set<string>();
    for (const c of data.candidates) {
      const u = c.url || '';
      if (!u || !isUsableOnlinePhotoUrl(u)) continue;
      const k = extractCoverDedupKey(u);
      if (seen.has(k)) continue;
      seen.add(k);
      deduped.push({ url: u, title: c.title || cleanTitle });
      if (deduped.length >= MAX_CACHED_CANDIDATES) break;
    }
    return deduped;
  } catch {
    return [];
  }
}

export async function resolveOnlineDishPhotoCandidates(
  title?: string,
  _category?: RecipeCategory,
  options?: { forceRefresh?: boolean }
): Promise<DishPhotoCandidate[]> {
  const cleanTitle = (title || '').trim();
  const normKey = normalizeCoverLookupKey(cleanTitle);
  if (normKey.length < 2) return [];

  const forceRefresh = Boolean(options?.forceRefresh);
  if (forceRefresh) {
    memoryCache.delete(normKey);
  } else {
    const cached = getFreshCachedEntry(normKey);
    if (cached?.candidates && cached.candidates.length > 0) {
      return cached.candidates;
    }
    const existingFlight = inFlightRequests.get(normKey);
    if (existingFlight) return existingFlight;
  }

  const task = (async (): Promise<DishPhotoCandidate[]> => {
    try {
      const backendCandidates = await fetchBackendPhotoCandidates(cleanTitle, forceRefresh);
      if (backendCandidates.length > 0) {
        memoryCache.set(normKey, {
          url: backendCandidates[0]?.url || null,
          candidates: backendCandidates,
          ts: Date.now(),
        });
        persistStorageCache();
        return backendCandidates;
      }

      const stripped = cleanTitle
        .replace(
          /\b(?:fatt[oa]\s+in\s+casa|della\s+nonna|sicilian[oa]|napoletan[oa]|romagnola|toscana)\b/gi,
          ''
        )
        .replace(/\s+/g, ' ')
        .trim();
      const tokens = normKey
        .split(' ')
        .filter((t) => t.length >= 3 && !/^(?:con|del|della|delle|degli|alla|alle|allo|agli|per)$/.test(t));
      const queryMentionsFusion = FUSION_MODIFIER_REGEX.test(normKey);
      const extra = getClientExtraCulinaryQueries(normKey, cleanTitle);
      const commonsQueries = Array.from(
        new Set([cleanTitle, normKey, ...extra.commons].filter((q) => q && q.length >= 2))
      );
      const openverseQueries = Array.from(
        new Set([...extra.openverse, normKey || cleanTitle].filter((q) => q && q.length >= 2))
      );

      const fetchOpenverseSequential = async (): Promise<ScoredCandidate[]> => {
        const collected: ScoredCandidate[] = [];
        for (const oq of openverseQueries.slice(0, 2)) {
          const batch = await fetchOpenversePhotoCandidates(oq, tokens, queryMentionsFusion);
          collected.push(...batch);
          if (collected.length >= 12) break;
        }
        return collected;
      };

      const batches = await Promise.all([
        fetchCommonsCategoryCandidates(commonsQueries, tokens, queryMentionsFusion),
        fetchWikipediaPhotoCandidate(cleanTitle, 'it', tokens, queryMentionsFusion),
        stripped && stripped.toLowerCase() !== cleanTitle.toLowerCase()
          ? fetchWikipediaPhotoCandidate(stripped, 'it', tokens, queryMentionsFusion)
          : Promise.resolve([]),
        fetchWikipediaPhotoCandidate(cleanTitle, 'en', tokens, queryMentionsFusion),
        fetchCommonsPhotoCandidates(commonsQueries[0] || normKey, tokens, queryMentionsFusion),
        ...extra.mealdb.slice(0, 1).map((mq) => fetchTheMealDbCandidates(mq, tokens)),
        fetchOpenverseSequential(),
      ]);

      const sorted = batches.flat().sort((a, b) => b.score - a.score);
      const deduped: DishPhotoCandidate[] = [];
      const seen = new Set<string>();
      const titleCounts = new Map<string, number>();
      let wikimediaCount = 0;

      for (const c of sorted) {
        const k = extractCoverDedupKey(c.url);
        if (seen.has(k)) continue;
        const isWikimedia = c.url.includes('wikimedia.org');
        if (isWikimedia && wikimediaCount >= 5) continue;
        const normT = normalizeCoverLookupKey(c.title);
        const tCount = titleCounts.get(normT) || 0;
        if (normT && tCount >= 2) continue;

        seen.add(k);
        if (normT) titleCounts.set(normT, tCount + 1);
        if (isWikimedia) wikimediaCount += 1;
        deduped.push({ url: c.url, title: c.title, provider: c.provider });
        if (deduped.length >= MAX_CACHED_CANDIDATES) break;
      }

      memoryCache.set(normKey, {
        url: deduped[0]?.url || null,
        candidates: deduped,
        ts: Date.now(),
      });
      if (deduped.length >= 4) {
        persistStorageCache();
      }
      return deduped;
    } finally {
      inFlightRequests.delete(normKey);
    }
  })();

  inFlightRequests.set(normKey, task);
  return task;
}

export async function resolveOnlineDishPhotoUrl(
  title?: string,
  category?: RecipeCategory
): Promise<string | null> {
  const cleanTitle = (title || '').trim();
  const normKey = normalizeCoverLookupKey(cleanTitle);
  if (normKey.length < 2) return null;

  const cached = getFreshCachedEntry(normKey);
  if (cached?.url) return cached.url;

  const list = await resolveOnlineDishPhotoCandidates(cleanTitle, category);
  return list[0]?.url || null;
}

export function useOnlineDishPhotoCandidates(
  title?: string,
  category?: RecipeCategory,
  enabled = true,
  refreshNonce = 0
): { candidates: DishPhotoCandidate[]; loading: boolean } {
  const normKey = normalizeCoverLookupKey(title);
  const syncEntry =
    enabled && normKey.length >= 2 && refreshNonce === 0 ? getFreshCachedEntry(normKey) : null;
  const syncCandidates =
    syncEntry?.candidates && syncEntry.candidates.length > 0 ? syncEntry.candidates : [];
  const [candidates, setCandidates] = useState<DishPhotoCandidate[]>(syncCandidates);
  const [loading, setLoading] = useState<boolean>(
    () => Boolean(enabled && normKey.length >= 2 && syncCandidates.length === 0)
  );

  useEffect(() => {
    if (!enabled || normKey.length < 2) {
      setCandidates([]);
      setLoading(false);
      return;
    }

    const forceRefresh = refreshNonce > 0;
    const fresh = !forceRefresh ? getFreshCachedEntry(normKey) : null;
    if (fresh?.candidates && fresh.candidates.length > 0) {
      setCandidates(fresh.candidates);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    const timer = window.setTimeout(() => {
      void resolveOnlineDishPhotoCandidates(title, category, { forceRefresh }).then((list) => {
        if (!cancelled) {
          setCandidates(list);
          setLoading(false);
        }
      });
    }, forceRefresh ? 0 : 340);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [enabled, normKey, title, category, refreshNonce]);

  return { candidates, loading };
}

export function useOnlineDishPhotoUrl(
  title?: string,
  category?: RecipeCategory,
  enabled = true
): string | null {
  const normKey = normalizeCoverLookupKey(title);
  const syncCached = enabled && normKey.length >= 2 ? getFreshCachedEntry(normKey)?.url ?? null : null;
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(syncCached);

  useEffect(() => {
    if (!enabled || normKey.length < 2) {
      setResolvedUrl(null);
      return;
    }
    const fresh = getFreshCachedEntry(normKey);
    if (fresh?.url) {
      setResolvedUrl(fresh.url);
      return;
    }
    setResolvedUrl(null);
    let cancelled = false;
    void resolveOnlineDishPhotoUrl(title, category).then((url) => {
      if (!cancelled) {
        setResolvedUrl(url);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [enabled, normKey, title, category]);

  return resolvedUrl;
}

export interface DishCoverQueryItem {
  key: string;
  title: string;
  category: RecipeCategory;
}

export function useOnlineDishPhotosMap(
  items: ReadonlyArray<DishCoverQueryItem>,
  enabled = true
): Record<string, string> {
  const signature = useMemo(
    () => items.map((i) => `${i.key}:${normalizeCoverLookupKey(i.title)}`).join('|'),
    [items]
  );

  const [urlsByKey, setUrlsByKey] = useState<Record<string, string>>(() => {
    if (!enabled) return {};
    const initial: Record<string, string> = {};
    for (const item of items) {
      const nk = normalizeCoverLookupKey(item.title);
      if (nk.length < 2) continue;
      const hit = getFreshCachedEntry(nk);
      if (hit?.url) initial[item.key] = hit.url;
    }
    return initial;
  });

  useEffect(() => {
    if (!enabled || items.length === 0) return;

    let cancelled = false;
    const immediate: Record<string, string> = {};
    const missing: DishCoverQueryItem[] = [];

    for (const item of items) {
      const nk = normalizeCoverLookupKey(item.title);
      if (nk.length < 2) continue;
      const cached = getFreshCachedEntry(nk);
      if (cached?.url) {
        immediate[item.key] = cached.url;
      } else {
        missing.push(item);
      }
    }

    setUrlsByKey((prev) => {
      const prevKeys = Object.keys(prev);
      const nextKeys = Object.keys(immediate);
      if (
        prevKeys.length === nextKeys.length &&
        nextKeys.every((k) => prev[k] === immediate[k])
      ) {
        return prev;
      }
      return immediate;
    });

    if (missing.length === 0) return;

    const timer = window.setTimeout(() => {
      const CONCURRENCY = 3;
      let cursor = 0;

      async function worker() {
        while (!cancelled && cursor < missing.length) {
          const current = missing[cursor++];
          const url = await resolveOnlineDishPhotoUrl(current.title, current.category);
          if (!cancelled && url) {
            setUrlsByKey((prev) =>
              prev[current.key] === url ? prev : { ...prev, [current.key]: url }
            );
          }
        }
      }

      const workers = Array.from({ length: Math.min(CONCURRENCY, missing.length) }, () =>
        worker()
      );
      void Promise.all(workers);
    }, 160);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, signature]);

  return urlsByKey;
}
