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

const STORAGE_CACHE_KEY = 'myhome_recipe_online_covers_v5';
const HIT_TTL_MS = 14 * 24 * 60 * 60 * 1000;
const MISS_TTL_MS = 20 * 1000;
const MAX_CACHE_ENTRIES = 120;
const MAX_CACHED_CANDIDATES = 16;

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

function isUsableOnlinePhotoUrl(url: string): boolean {
  if (!url || !url.startsWith('https://')) return false;
  const lower = url.toLowerCase();
  return !(
    lower.endsWith('.svg') ||
    lower.includes('.svg/') ||
    lower.endsWith('.tif') ||
    lower.endsWith('.tiff') ||
    lower.includes('flag_of_') ||
    lower.includes('locator_') ||
    lower.includes('commons-logo') ||
    lower.includes('ambox_') ||
    lower.includes('question_book') ||
    lower.includes('nuvola_') ||
    lower.includes('map_of_')
  );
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
  const hasCandidates = Array.isArray(entry.candidates) && entry.candidates.length > 0;
  const ttl = hasCandidates ? HIT_TTL_MS : MISS_TTL_MS;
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
  return cached?.url || null;
}

interface ScoredCandidate extends DishPhotoCandidate {
  score: number;
}

function scoreDishPhotoAspectRatio(width?: number, height?: number): number {
  if (!width || !height || width <= 0 || height <= 0) return 0;
  const ratio = width / height;
  if (ratio >= 1.15 && ratio <= 1.85) return 24;
  if (ratio > 1.85 && ratio <= 2.35) return 10;
  if (ratio >= 0.9 && ratio < 1.15) return -4;
  return -20;
}

async function fetchWikipediaPhotoCandidate(
  query: string,
  lang: 'it' | 'en',
  titleTokens: string[]
): Promise<ScoredCandidate[]> {
  try {
    const sRes = await fetch(
      `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
        query
      )}&srlimit=3&utf8=1&format=json&origin=*`,
      { signal: AbortSignal.timeout(4000) }
    );
    if (!sRes.ok) return [];
    const sJson = (await sRes.json()) as {
      query?: { search?: { title?: string }[] };
    };
    const candidateTitle = (sJson.query?.search || [])
      .map((item) => item.title?.trim() || '')
      .find(
        (t) =>
          t &&
          !/disambigua|disambiguation|\((?:film|album|brano|singolo|gruppo|comune|citt[aà]|libro|romanzo|serie|personaggio|azienda|videogioco|telefilm|opera|edizion[ei]|programma)\)|\b(?:vettura|treno|locomotiv\w*|ferrovi\w*|masterchef|reality)\b/i.test(
            t
          )
      );
    if (!candidateTitle) return [];

    const pRes = await fetch(
      `https://${lang}.wikipedia.org/w/api.php?action=query&prop=pageimages&pithumbsize=640&titles=${encodeURIComponent(
        candidateTitle
      )}&format=json&origin=*`,
      { signal: AbortSignal.timeout(4000) }
    );
    if (!pRes.ok) return [];
    const pJson = (await pRes.json()) as {
      query?: {
        pages?: Record<
          string,
          { thumbnail?: { source?: string; width?: number; height?: number } }
        >;
      };
    };
    const pages = Object.values(pJson.query?.pages || {});
    const thumb = pages[0]?.thumbnail;
    const url = thumb?.source || '';
    if (!url || !isUsableOnlinePhotoUrl(url)) return [];

    const normTitle = normalizeCoverLookupKey(candidateTitle);
    let hits = 0;
    for (const tok of titleTokens) {
      if (normTitle.includes(tok)) hits += 1;
    }
    const baseBoost = lang === 'it' ? 34 : 24;
    return [
      {
        url,
        title: candidateTitle,
        provider: `wikipedia-${lang}`,
        score: baseBoost + hits * 8 + scoreDishPhotoAspectRatio(thumb?.width, thumb?.height),
      },
    ];
  } catch {
    return [];
  }
}

async function fetchCommonsPhotoCandidates(
  query: string,
  titleTokens: string[]
): Promise<ScoredCandidate[]> {
  try {
    const cRes = await fetch(
      `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
        query
      )}&gsrlimit=12&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=640&format=json&origin=*`,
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
      const label = normalizeCoverLookupKey(rawTitle);
      if (/\b(?:poster|locandina|film|movie|dvd|logo|stemma|banner|vettura|train|tram|masterchef)\b/.test(label)) {
        continue;
      }
      let hits = 0;
      for (const tok of titleTokens) {
        if (label.includes(tok)) hits += 1;
      }
      if (titleTokens.length > 0 && hits === 0) continue;
      out.push({
        url,
        title: rawTitle || query,
        provider: 'wikimedia',
        score: 26 + hits * 8 + scoreDishPhotoAspectRatio(info.width, info.height),
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchOpenversePhotoCandidates(
  query: string,
  titleTokens: string[]
): Promise<ScoredCandidate[]> {
  try {
    const res = await fetch(
      `https://api.openverse.org/v1/images/?q=${encodeURIComponent(
        query
      )}&category=photograph&aspect_ratio=wide&mature=false&page_size=16`,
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
        thumbnail?: string;
        tags?: Array<{ name?: string }>;
      }>;
    };

    const out: ScoredCandidate[] = [];
    for (const item of json.results || []) {
      const thumb = item.thumbnail || '';
      if (!thumb || !isUsableOnlinePhotoUrl(thumb)) continue;
      if ((item.width || 0) < 480 || (item.height || 0) < 300) continue;

      const rawLabel = item.title || '';
      const tagNames = (item.tags || []).map((t) => t.name || '').join(' ');
      const normLabel = normalizeCoverLookupKey(`${rawLabel} ${tagNames}`);
      if (
        /\b(?:poster|locandina|film|movie|dvd|logo|stemma|banner|vettura|train|tram|menu|receipt|storefront|exterior|selfie|portrait|street|car|bus|masterchef)\b/.test(
          normLabel
        )
      ) {
        continue;
      }

      const normTitleOnly = normalizeCoverLookupKey(rawLabel);
      let titleHits = 0;
      let tagHits = 0;
      for (const tok of titleTokens) {
        if (normTitleOnly.includes(tok)) titleHits += 1;
        else if (normLabel.includes(tok)) tagHits += 1;
      }
      if (titleTokens.length > 0 && titleHits === 0 && tagHits === 0) continue;

      const provider = (item.provider || '').toLowerCase();
      const providerBoost =
        provider === 'stocksnap' || provider === 'wordpress'
          ? 22
          : provider === 'flickr'
            ? 16
            : provider === 'wikimedia'
              ? 4
              : 10;
      const wordCount = normTitleOnly ? normTitleOnly.split(' ').length : 0;
      const cleanTitleBonus = wordCount > 0 && wordCount <= 4 ? 8 : wordCount > 8 ? -6 : 0;
      out.push({
        url: thumb,
        title: rawLabel || query,
        provider: provider || 'openverse',
        score:
          24 +
          providerBoost +
          cleanTitleBonus +
          titleHits * 10 +
          tagHits * 5 +
          scoreDishPhotoAspectRatio(item.width, item.height),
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
      signal: AbortSignal.timeout(8000),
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
      // Server endpoint avoids browser CORS/403/429 blocks on Openverse & Wikipedia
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
      const tokens = normKey.split(' ').filter((t) => t.length >= 3);

      const batches = await Promise.all([
        fetchOpenversePhotoCandidates(normKey, tokens),
        fetchWikipediaPhotoCandidate(cleanTitle, 'it', tokens),
        stripped && stripped.toLowerCase() !== cleanTitle.toLowerCase()
          ? fetchWikipediaPhotoCandidate(stripped, 'it', tokens)
          : Promise.resolve([]),
        fetchCommonsPhotoCandidates(normKey, tokens),
        fetchWikipediaPhotoCandidate(cleanTitle, 'en', tokens),
      ]);

      const sorted = batches.flat().sort((a, b) => b.score - a.score);
      const deduped: DishPhotoCandidate[] = [];
      const seen = new Set<string>();
      for (const c of sorted) {
        const k = extractCoverDedupKey(c.url);
        if (seen.has(k)) continue;
        seen.add(k);
        deduped.push({ url: c.url, title: c.title, provider: c.provider });
        if (deduped.length >= MAX_CACHED_CANDIDATES) break;
      }

      memoryCache.set(normKey, {
        url: deduped[0]?.url || null,
        candidates: deduped,
        ts: Date.now(),
      });
      if (deduped.length > 0) {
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
    }, forceRefresh ? 0 : 180);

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
